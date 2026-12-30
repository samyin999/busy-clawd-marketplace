import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { A_DAY, answer, Count } from '../hearts/count.mjs'
import { build } from '../site/build.mjs'

const SITE = 'https://boss.github.io', WHO = 'a-browser-somewhere-1'
/** As Cloudflare’s own database is spoken to. */
const sqlOf = db => ({ exec: (text, ...values) => { const all = db.prepare(text); return /^SELECT/.test(text) ? { toArray: () => all.all(...values) } : (all.run(...values), { toArray: () => [] }) } })
const begin = (posts = [1, 2, 3]) => {
  const at = { now: 1_800_000_000_000, posts, asked: 0 }, db = new DatabaseSync(':memory:')
  const count = new Count(sqlOf(db), async () => { at.asked += 1; if (at.posts === 'gone') throw new Error('no'); return at.posts }, () => at.now)
  const ask = async (method, body, { origin = SITE, address = '1.2.3.4', path = '/' } = {}) => { const got = await answer(new Request(`https://x.dev${path}`, { method, headers: origin ? { origin } : {}, ...(body !== undefined && { body: typeof body === 'string' ? body : JSON.stringify(body) }) }), count, [SITE], address); return { status: got.status, says: await got.json(), allows: got.headers.get('access-control-allow-origin') } }
  return { at, db, count, ask, give: (post, who = WHO, on = true, more) => ask('POST', { post, who, on }, more) }
}
test('a browser gives one heart for a post, and can take it back', async () => {
  const { ask, give } = begin()
  assert.deepEqual((await ask('GET')).says, {})
  assert.deepEqual(await give(2), { status: 200, says: { n: 1 }, allows: SITE })
  assert.deepEqual((await give(2)).says, { n: 1 }, 'once more changes nothing')
  assert.deepEqual((await give(2, 'another-browser-altogether')).says, { n: 2 })
  await give(3)
  assert.deepEqual((await ask('GET')).says, { 2: 2, 3: 1 })
  assert.deepEqual((await give(2, WHO, false)).says, { n: 1 }); assert.deepEqual((await give(2, WHO, false)).says, { n: 1 })
  assert.deepEqual((await ask('GET')).says, { 2: 1, 3: 1 })
})
test('only for what is on the page, and a new post is found', async () => {
  const { at, give } = begin()
  assert.equal((await give(9)).status, 404); at.posts = [1, 2, 3, 9]
  assert.equal((await give(9)).status, 404); assert.equal(at.asked, 1, 'it doesn’t look again at once')
  at.now += 21_000; assert.equal((await give(9)).status, 200)
  at.now += 400_000; at.posts = 'gone'; assert.equal((await give(1)).status, 503)
})
test('only from the page itself, and nothing but what is meant', async () => {
  const { ask, give } = begin()
  for (const origin of ['https://elsewhere.example', 'null', undefined]) { const got = await give(1, WHO, true, { origin: origin ?? '' }); assert.deepEqual([got.status, got.allows], [403, null]) }
  for (const bad of ['', '{', 'null', '[]', '7', { post: '1', who: WHO, on: true }, { post: 1.5, who: WHO, on: true }, { post: -1, who: WHO, on: true }, { post: 1, who: 'short', on: true }, { post: 1, who: `${WHO}'; DROP TABLE hearts`, on: true }, { post: 1, who: WHO, on: 1 }, `{"post":1,"who":"${WHO}","on":true}${' '.repeat(200)}`]) assert.equal((await ask('POST', bad)).status, 400, JSON.stringify(bad))
  assert.equal((await ask('DELETE')).status, 405); assert.equal((await ask('GET', undefined, { path: '/else' })).status, 404)
  assert.deepEqual((await ask('GET')).says, {})
})
test('one address can’t give a thousand, and nothing of it is kept', async () => {
  const { at, db, give } = begin()
  for (let i = 0; i < A_DAY; i++) assert.equal((await give(1, `browser-number-${1000 + i}`)).status, 200)
  assert.equal((await give(1, 'one-browser-too-many')).status, 429)
  assert.equal((await give(1, 'browser-number-1000', false)).status, 200, 'but takes one back')
  assert.equal((await give(1, 'somebody-elsewhere-1', true, { address: '5.6.7.8' })).status, 200)
  const kept = () => JSON.stringify(['hearts', 'given', 'salt'].map(one => db.prepare(`SELECT * FROM ${one}`).all()))
  assert.doesNotMatch(kept(), /1\.2\.3\.4|5\.6\.7\.8/)
  const before = db.prepare('SELECT whence FROM given').all().length
  at.now += 86_400_000; assert.equal((await give(1, 'one-browser-too-many')).status, 200)
  assert.deepEqual([before, db.prepare('SELECT whence FROM given').all().length], [2, 1], 'yesterday’s is gone')
})
test('the page can start: its code reads as one piece, with nothing named twice, and may ask the counter', () => {
  const work = mkdtempSync(join(tmpdir(), 'hearts-')), out = join(work, 'site')
  try {
    build({ posts: [], out, repo: 'boss/market', site: 'https://boss.github.io/market/', hearts: 'https://hearts.example.dev/', share: '' })
    const html = readFileSync(join(out, 'index.html'), 'utf8'), scripts = [...html.matchAll(/<script type="module">([^]*?)<\/script>|<script>([^]*?)<\/script>/g)].map(([, one, other]) => one ?? other)
    assert.equal(scripts.length, 2)
    scripts.forEach((text, i) => { const at = join(work, `${i}.mjs`); writeFileSync(at, text); execFileSync(process.execPath, ['--check', at], { stdio: 'pipe' }) })
    assert.match(html, /connect-src 'self' https:\/\/hearts\.example\.dev;/)
    build({ posts: [], out, repo: 'boss/market', site: 'https://boss.github.io/market/', hearts: 'https://hearts.example.dev/', share: 'https://share.example.dev/' })
    assert.match(readFileSync(join(out, 'index.html'), 'utf8'), /connect-src 'self' https:\/\/hearts\.example\.dev https:\/\/share\.example\.dev;/, 'and where things are shared, and nobody else')
    build({ posts: [], out, repo: 'boss/market', site: 'https://boss.github.io/market/', hearts: '', share: '' })
    assert.match(readFileSync(join(out, 'index.html'), 'utf8'), /connect-src 'self';/)
  } finally { rmSync(work, { recursive: true }) }
})
