import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import * as Mod from '../clawd/reader.mjs'
import { A_DAY, answer, FIRST, MOST_BYTES, MOST_KEPT, MOST_WAITING, nameFrom, Share, streetOf, TRIES } from '../share/share.mjs'

const SITE = 'https://boss.github.io', KEY = 'a-key-that-only-we-have-1', PAGE = `${SITE}/market/`
const at = name => fileURLToPath(new URL(`../examples/${name}`, import.meta.url)), example = name => readFileSync(at(name), 'utf8')
const shark = example('costumes-desktop/shark.json'), kite = example('animations-desktop/kite.json'), wizard = example('costumes-cli/wizard.json')
/** Sharks that are all a little different. */
const sharkNo = i => JSON.stringify({ ...JSON.parse(shark), colors: { ...JSON.parse(shark).colors, 9: `#${(0x100000 + i).toString(16)}` } })
const sqlOf = db => ({ exec: (text, ...values) => { const all = db.prepare(text); return /^SELECT/.test(text) ? { toArray: () => all.all(...values) } : (all.run(...values), { toArray: () => [] }) } })
const begin = (posts = []) => {
  const on = { now: 1_800_000_000_000, posts, asked: 0 }, db = new DatabaseSync(':memory:')
  const share = new Share(sqlOf(db), Mod, { site: PAGE, postsNow: async () => { on.asked += 1; if (on.posts === 'gone') throw new Error('no'); return on.posts } }, () => on.now)
  const ask = async (method, body, { origin, address = '1.2.3.4', path = '/', key, type } = {}) => {
    const got = await answer(new Request(`https://x.dev${path}`, { method, headers: { ...(origin && { origin }), ...(key && { authorization: `Bearer ${key}` }), ...(type && { 'content-type': type }) }, ...(body !== undefined && { body, duplex: 'half' }) }), share, { sites: [SITE], key: KEY }, address)
    const text = await got.text()
    return { status: got.status, allows: got.headers.get('access-control-allow-origin'), text, ...(text.startsWith('[') ? { all: JSON.parse(text) } : JSON.parse(text)) }
  }
  /** As curl and the page send it. */
  const formOf = ({ files = [], ...fields }) => { const form = new FormData(); Object.entries(fields).forEach(([name, value]) => form.append(name, value)); files.forEach(([place, name, text]) => form.append(place, new Blob([text], { type: 'application/octet-stream' }), name)); return form }
  const send = (what, how) => ask('POST', formOf(what), how)
  return { on, db, share, ask, send, one: (text = shark, by = 'Kim', how) => send({ by, files: [['desktop', 'one.json', text]] }, how), waiting: async () => (await ask('GET', undefined, { path: '/waiting', key: KEY })).all, decide: (n, ok, key = KEY) => ask('POST', JSON.stringify({ n, ok }), { path: '/decide', key }) }
}

test('a costume is taken in, waits, and goes up once somebody says so', async () => {
  const { one, waiting, decide, ask, on } = begin(), got = await one()
  assert.equal(got.status, 200); assert.equal(got.ok, true)
  assert.match(got.says, /^Thank you! “Shark” by Kim is in\. .*#1000001\. .*code: [a-z2-9]{5}(-[a-z2-9]{5}){3}$/)
  assert.ok(got.says.endsWith(got.code)); assert.equal(got.link, `${PAGE}#${FIRST + 1}`)
  const [it] = await waiting(); assert.deepEqual([it.n, it.by, it.name, it.at, Object.keys(it.files.desktop)], [FIRST + 1, 'Kim', 'Shark', new Date(on.now).toISOString(), ['shark']])
  assert.deepEqual(it.files.desktop.shark, JSON.parse(shark))
  assert.equal((await decide(it.n, true)).ok, true); assert.deepEqual(await waiting(), [])
  assert.deepEqual((await ask('GET', undefined, { path: '/gone' })).all, [])
})
test('so are an animation, a hat for a terminal, a whole team, and one for both places', async () => {
  const { send, waiting } = begin(), team = readdirSync(at('costumes-desktop/Muffins')).map(name => ['desktop', name, example(`costumes-desktop/Muffins/${name}`)])
  for (const what of [{ files: [['desktop', 'k.json', kite]] }, { files: [['cli', 'w.json', wizard]] }, { by: 'Ana', theme: 'food', files: team }, { files: [['desktop', 'w.json', example('costumes-desktop/wizard.json')], ['cli', 'w.json', wizard]] }]) assert.equal((await send(what)).ok, true)
  assert.deepEqual((await waiting()).map(({ by, name, theme, files }) => [by, name, theme, Object.keys(files).join(), Object.values(files).flatMap(Object.keys).length]), [['someone', 'Flies a kite', undefined, 'desktop', 1], ['someone', 'Wizard’s hat', undefined, 'cli', 1], ['Ana', 'Bakery', 'food', 'desktop', 3], ['someone', 'Wizard’s hat', undefined, 'desktop,cli', 2]])
})
test('a collection says what it is called, and only so much of them waits', async () => {
  const { send, waiting, db, one } = begin(), files = [['desktop', 'a.json', shark], ['desktop', 'b.json', kite]]
  assert.match((await send({ files })).says, /together they are a collection\. Send what it is called/)
  assert.equal((await send({ name: 'Sea and sky', files })).name, 'Sea and sky')
  assert.deepEqual((await waiting()).map(({ name, files: its }) => [name, Object.keys(its.desktop)]), [['Sea and sky', ['a', 'flies-a-kite']]])
  db.prepare('UPDATE shared SET post = ?').run('x'.repeat(MOST_KEPT)); assert.equal((await one(sharkNo(7))).status, 503)
})
test('text will do instead of a file', async () => { const { ask } = begin(); const form = new FormData(); form.append('desktop', shark); assert.equal((await ask('POST', form)).ok, true) })
test('what isn’t a costume or an animation is refused with a reason, and nothing of it is kept', async () => {
  const { one, send, ask, db, waiting } = begin()
  for (const [text, says] of [['hello', /./], ['{}', /./], ['{"name":"x"}', /./], ['[1,2]', /./], ['null', /./], [shark.replace('"hat"', '"onclick"'), /there is no “onclick”/], ['{"name":"x","__proto__":{"a":1},"hat":{"picture":["rr"]}}', /nothing can have this name/], ['{'.repeat(50_000), /./], [`{"name":"${'x'.repeat(50_000)}"}`, /./], ['-----BEGIN PRIVATE KEY-----\nMIIE', /./], ['AWS_SECRET=abc', /./], ['\u0000\uFFFD', /./]]) { const got = await one(text, 'Kim', { address: `a${Math.random()}` }); assert.equal(got.status, 422, text.slice(0, 40)); assert.equal(got.ok, false); assert.match(got.says, says); assert.ok(got.says.length < 400, 'and briefly') }
  assert.match((await send({ by: 'Kim' })).says, /no file in it/); assert.match((await send({ by: 'Kim', files: [['mobile', 'x.json', shark]] })).says, /no file in it/)
  assert.equal((await send({ files: Array.from({ length: 101 }, (_, i) => ['desktop', `s${i}.json`, sharkNo(i)]) })).status, 422)
  assert.equal((await send({ files: [['cli', 'shark.json', shark]] })).status, 422, 'drawn for the app, and sent for a terminal')
  for (const [body, type] of [['x', 'text/plain'], [shark, 'application/json'], ['--a\r\n', 'multipart/form-data; boundary=b'], ['', 'multipart/form-data'], ['%%%', undefined]]) assert.ok([400, 422].includes((await ask('POST', body, { type })).status), type)
  assert.deepEqual(await waiting(), []); assert.equal(db.prepare('SELECT COUNT(*) AS n FROM shared').get().n, 0)
  assert.ok(!JSON.stringify(['shared', 'given', 'salt'].map(name => db.prepare(`SELECT * FROM ${name}`).all())).includes('PRIVATE'))
})
test('nothing too large is read to its end', async () => {
  const { ask } = begin(); assert.equal((await ask('POST', 'x'.repeat(MOST_BYTES + 1), { type: 'multipart/form-data; boundary=x' })).status, 413)
  // One that says nothing about its size, and never ends.
  let given = 0, isOver = false
  const endless = new ReadableStream({ async pull(to) { await undefined; if (isOver) return; given += 1; to.enqueue(new Uint8Array(10_000)) }, cancel() { isOver = true } })
  assert.equal((await ask('POST', endless, { type: 'multipart/form-data; boundary=x' })).status, 413); assert.ok(given < MOST_BYTES / 10_000 + 8, `${given} pieces`)
})
test('names say no more than that somebody typed them', () => {
  for (const [text, by] of [[undefined, 'someone'], ['  ', 'someone'], [' Kim  Lee ', 'Kim Lee'], ['José', 'José'], ['李雷', '李雷'], ['x', 'x'], ['cool_cat-99', 'cool_cat-99'], ['Samantha', 'Samantha'], ['Claudette', 'Claudette']]) assert.deepEqual(nameFrom(text), { by })
  for (const bad of ['samyin999', 'SamYin', 'sam_yin-999', 'samy1n999', '5amyin', 'sаmyin' /* a Cyrillic а */, 'Sam', 'Claude', 'claude code', 'C1aude', 'Anthropic', 'anthr0pic team', 'busy-clawd', 'GitHub', 'Official', 'admin', '@kim', 'evil.com', 'https://x', '<b>kim</b>', 'a\nb: c'.replace(' ', '\u200b'), 'x'.repeat(31), '-kim', 'kim\u202E', '"; DROP TABLE shared; --', '![x](y)']) assert.ok(nameFrom(bad).wrong, bad)
  assert.ok(nameFrom('Paridagourav Sys', ['paridagourav-sys']).wrong, 'somebody who posts under it on GitHub'); assert.equal(nameFrom('Kim', ['paridagourav-sys']).by, 'Kim')
})
test('a name that didn’t arrive whole says so', async () => { const { ask } = begin(); const got = await ask('POST', Buffer.concat([Buffer.from('--a-long-enough-line-between-parts\r\nContent-Disposition: form-data; name="by"\r\n\r\nJos'), Buffer.from([0xe9]), Buffer.from(`\r\n--a-long-enough-line-between-parts\r\nContent-Disposition: form-data; name="desktop"; filename="a.json"\r\n\r\n${shark}\r\n--a-long-enough-line-between-parts--\r\n`)]), { type: 'multipart/form-data; boundary=a-long-enough-line-between-parts' }); assert.match(got.says, /didn’t arrive whole/) })
test('a street of addresses is one', () => {
  for (const [one, street] of [['1.2.3.4', '1.2.3.4'], ['', ''], ['2001:0db8:0:1::5', '2001:db8:0:1::'], ['2001:DB8:0:1:9:8:7:6', '2001:db8:0:1::'], ['2001:db8::1', '2001:db8:0:0::'], ['::1', '0:0:0:0::'], ['::ffff:1.2.3.4', '::ffff:1.2.3.4']]) assert.equal(streetOf(one), street)
})
test('names on the page from GitHub are taken, and those that were only typed aren’t', async () => {
  const { one } = begin([{ by: 'real-person', files: { desktop: { k: JSON.parse(kite) } } }, { by: 'Kim', isShared: true, files: { desktop: { w: { name: 'w' } } } }])
  assert.match((await one(shark, 'Real Person')).says, /somebody’s already/); assert.equal((await one(shark, 'Kim')).ok, true)
})
test('the same thing is taken once, whatever it is called and wherever it is', async () => {
  const { one, decide, waiting, send } = begin([{ by: 'boss', files: { desktop: { 'flies-a-kite': JSON.parse(kite) } } }])
  assert.match((await one(kite)).says, /on the marketplace already/)
  const first = await one(); assert.match((await one(shark, 'Thief', { address: '9.9.9.9' })).says, /is here already, and is waiting/)
  await decide(FIRST + 1, false); assert.match((await one()).says, /isn’t going up/); assert.deepEqual(await waiting(), [])
  await send({ remove: first.code }); assert.match((await one()).says, /isn’t going up/, 'also after it was taken back')
})
test('one address has only so many in a day, and so many tries', async () => {
  const { one, on, waiting, db } = begin()
  for (let i = 0; i < A_DAY; i++) assert.equal((await one(sharkNo(i))).status, 200)
  const more = await one(sharkNo(50)); assert.equal(more.status, 429); assert.match(more.says, /10 in a day/)
  assert.equal((await one(sharkNo(51), 'Kim', { address: '5.6.7.8' })).status, 200, 'somebody else still can')
  for (let i = 0; i < TRIES; i++) await one('junk'); assert.match((await one('junk')).says, /a lot for one day/)
  assert.ok(!JSON.stringify(['given', 'salt', 'shared'].map(name => db.prepare(`SELECT * FROM ${name}`).all())).includes('1.2.3.4'), 'no address is kept')
  on.now += 86_400_000; assert.equal((await one(sharkNo(52))).status, 200); assert.equal((await waiting()).length, A_DAY + 2); assert.equal(db.prepare('SELECT COUNT(*) AS n FROM given').get().n, 1, 'and yesterday is forgotten')
})
test('only so many wait at once, whoever sends them, and all at the same moment', async () => {
  const { one, waiting, decide } = begin()
  const all = await Promise.all(Array.from({ length: MOST_WAITING + 25 }, (_, i) => one(sharkNo(i), 'Kim', { address: `10.0.${i >> 8}.${i & 255}` })))
  assert.equal(all.filter(({ ok }) => ok).length, MOST_WAITING); assert.ok(all.filter(({ ok }) => !ok).every(({ status, says }) => status === 503 && /a lot waiting/.test(says)))
  assert.equal((await waiting()).length, MOST_WAITING); assert.equal(new Set(all.map(({ link }) => link).filter(Boolean)).size, MOST_WAITING, 'each with a number of its own')
  await decide(FIRST + 1, false); assert.equal((await one(sharkNo(900), 'Kim', { address: '7.7.7.7' })).ok, true)
  // The same one, a hundred times at once.
  const again = begin(), same = await Promise.all(Array.from({ length: 100 }, (_, i) => again.one(shark, 'Kim', { address: `11.0.0.${i}` }))); assert.equal(same.filter(({ ok }) => ok).length, 1)
  const mine = begin(), many = await Promise.all(Array.from({ length: 20 }, (_, i) => mine.one(sharkNo(i)))); assert.equal(many.filter(({ ok }) => ok).length, A_DAY)
})
test('whoever has the code can take it down, and nobody else', async () => {
  const { one, send, decide, ask, waiting, db } = begin(), gone = async () => (await ask('GET', undefined, { path: '/gone' })).all
  const a = await one(sharkNo(1)), b = await one(sharkNo(2))
  assert.ok(!JSON.stringify(db.prepare('SELECT * FROM shared').all()).includes(a.code), 'the code itself isn’t kept')
  for (const bad of ['', 'x', '%', "' OR 1=1 --", a.code.slice(0, -1)]) assert.equal((await send({ remove: bad })).status, 404)
  await decide(FIRST + 2, true)
  assert.match((await send({ remove: ` ${a.code.toUpperCase()} ` })).says, /taken back, and nothing of it is kept/); assert.deepEqual([await waiting(), await gone()], [[], []])
  assert.match((await send({ remove: b.code })).says, /taken down/); assert.match((await send({ remove: b.code })).says, /taken down/); assert.deepEqual(await gone(), [FIRST + 2])
  assert.equal((await one(sharkNo(2))).ok, true, 'and it can be shared again')
  assert.equal((await decide(FIRST + 1, true)).ok, false, 'one that was taken back in the meantime isn’t up')
})
test('what waits is only for who has the key', async () => {
  const { one, ask, decide, waiting } = begin(); await one()
  for (const how of [{}, { key: 'wrong-key-wrong-key-wrong' }, { key: KEY, origin: SITE }, { key: `${KEY}x` }, { origin: 'https://evil.example' }]) { const got = await ask('GET', undefined, { path: '/waiting', ...how }); assert.equal(got.status, 403); assert.ok(!got.text.includes('Shark')) }
  assert.equal((await decide(FIRST + 1, true, 'wrong-key-wrong-key-wrong')).status, 403); assert.equal((await waiting()).length, 1)
  const { share } = begin(); assert.equal((await answer(new Request('https://x.dev/waiting', { headers: { authorization: 'Bearer undefined' } }), share, { sites: [SITE], key: undefined }, '')).status, 403, 'and without a key nobody can')
  for (const body of ['', 'null', '7', '{"n":"1","ok":true}', '{"n":1000001}', '{"n":1.5,"ok":true}']) assert.equal((await ask('POST', body, { path: '/decide', key: KEY })).status, 400, body)
})
test('no other page can share something in somebody’s name', async () => {
  const { one } = begin(); for (const origin of ['https://evil.example', 'null', 'https://boss.github.io.evil.example', 'http://boss.github.io']) { const got = await one(shark, 'Kim', { origin }); assert.deepEqual([got.status, got.allows], [403, null]) }
  const ours = await one(shark, 'Kim', { origin: SITE }); assert.deepEqual([ours.status, ours.allows], [200, SITE])
})
test('anything else gets a plain answer', async () => {
  const { ask } = begin(); assert.match((await ask('GET')).says, /Post yours/)
  for (const [method, path, status] of [['GET', '/shared', 404], ['PUT', '/', 405], ['DELETE', '/gone', 404], ['POST', '/waiting', 404], ['OPTIONS', '/', 405]]) assert.equal((await ask(method, undefined, { path })).status, status, `${method} ${path}`)
})
test('if the page can’t be reached it still takes things in, and doesn’t ask all the time', async () => {
  const { one, on } = begin('gone'); assert.equal((await one(sharkNo(1))).ok, true); assert.equal((await one(sharkNo(2))).ok, true); assert.equal(on.asked, 1); on.now += 400_000; on.posts = []; await one(sharkNo(3)); assert.equal(on.asked, 2)
})

// ---- On to the page, and through the review ----
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { sharedIn } from '../bot/shared.mjs'
import { sweep } from '../bot/sweep.mjs'
import { build } from '../site/build.mjs'

const made = (n, name, text, by = 'Kim') => ({ n: FIRST + n, by, at: '2027-01-01T00:00:00.000Z', name, files: { desktop: { [name.toLowerCase()]: JSON.parse(text) } } })
test('what may go up is on the page, with a name that leads nowhere', () => {
  const shared = [made(1, 'Shark', sharkNo(1)), made(2, 'Shark', sharkNo(2)), made(3, 'Broken', '{"name":"x"}'), made(4, 'Shark', sharkNo(1))]
  const report = (n, by) => ({ n, by, at: '2027-01-01', body: `### Which one\n\n${FIRST + 2}\n\n### What is wrong with it\n\nrude`, labels: [], isOpen: true, isPull: false, likes: 0 })
  const { posts, waiting, tell } = sweep(Mod, [], { owner: 'boss', shared }); assert.deepEqual([posts.map(({ n, by, isShared }) => [n, by, isShared]), waiting, tell], [[[FIRST + 1, 'Kim', true], [FIRST + 2, 'Kim', true]], [], []])
  assert.deepEqual(sweep(Mod, [], { owner: 'boss', shared, gone: [FIRST + 1] }).posts.map(({ n }) => n), [FIRST + 2, FIRST + 4], 'one that was taken down makes room for the same')
  assert.deepEqual(sweep(Mod, [report(1, 'a'), report(2, 'b'), report(3, 'c')], { owner: 'boss', shared }).posts.map(({ n }) => n), [FIRST + 1], 'three reports hide it')
})
/** All of it together: the page’s builder and the review tool on one side, and what takes things in on the other. */
const world = async run => {
  const it = begin(), work = mkdtempSync(join(tmpdir(), 'share-')), state = { isThere: true, last: [] }
  const server = createServer(async (asked, answered) => {
    const parts = []; for await (const some of asked) parts.push(some)
    const give = (status, text) => { answered.writeHead(status, { 'content-type': 'application/json' }); answered.end(text) }
    if (asked.url.startsWith('/repos/')) return give(200, '[]')
    if (asked.url === '/site/gone.json') return give(200, JSON.stringify(state.last))
    if (!state.isThere) return give(503, '{}')
    const got = await answer(new Request(`http://x${asked.url.replace('/share', '')}`, { method: asked.method, headers: asked.headers, ...(parts.length > 0 && { body: Buffer.concat(parts) }) }), it.share, { sites: [SITE], key: KEY }, '1.1.1.1')
    give(got.status, await got.text())
  })
  await new Promise(go => server.listen(0, '127.0.0.1', go))
  const root = `http://127.0.0.1:${server.address().port}`, file = path => fileURLToPath(new URL(path, import.meta.url))
  writeFileSync(join(work, 'key'), `${KEY}\n`); writeFileSync(join(work, 'reviewed.json'), '{}')
  const env = { ...process.env, GITHUB_TOKEN: 'x', GITHUB_REPOSITORY: 'boss/market', GITHUB_API_URL: root, SHARE: `${root}/share/`, SITE: `${root}/site/`, SHARE_KEY_FILE: join(work, 'key'), POSTS: join(work, 'posts'), REVIEWED: join(work, 'reviewed.json'), NO_PICTURES: '1' }
  const go = (tool, ...what) => promisify(execFile)(process.execPath, [file(`../${tool}`), ...what], { cwd: work, env })
  try { await run({ ...it, state, work, env, review: (...what) => go('tools/review.mjs', ...what).then(({ stdout }) => stdout), look: async () => { await go('bot/run.mjs', 'look'); const read = name => JSON.parse(readFileSync(join(work, 'work/site', name), 'utf8')); return { posts: read('posts.json'), gone: read('gone.json') } } }) } finally { server.close(); rmSync(work, { recursive: true, force: true }) }
}
test('from being shared to being on the page, and off it again', async () => {
  await world(async ({ one, send, waiting, review, look, work, state }) => {
    const [a, , c] = [await one(sharkNo(1)), await one(sharkNo(2), 'Rude'), await one(kite, 'Ana')]
    const list = await review('list'); assert.match(list, /3 waiting/); assert.match(list, /#1000001 by Kim \(a name that was only typed\): "Shark", costume/)
    assert.match(await review('ok', String(FIRST + 1), String(FIRST + 3)), /Push bot\/reviewed\.json and posts/); await review('no', String(FIRST + 2), 'rude')
    assert.deepEqual(readdirSync(join(work, 'posts')), ['1000001.json', '1000003.json']); assert.deepEqual(await waiting(), []); assert.equal(readFileSync(join(work, 'reviewed.json'), 'utf8').trim(), '{}')
    assert.deepEqual((await look()).posts.map(({ n, by, isShared }) => [n, by, isShared]), [[FIRST + 1, 'Kim', true], [FIRST + 3, 'Ana', true]])
    await send({ remove: a.code }); const now = await look(); assert.deepEqual([now.posts.map(({ n }) => n), now.gone], [[FIRST + 3], [FIRST + 1]])
    // Nobody answers there, and what was taken down stays down.
    state.last = now.gone; state.isThere = false; assert.deepEqual((await look()).posts.map(({ n }) => n), [FIRST + 3]); assert.ok(c.ok)
  })
})
test('one that was taken back while somebody looked at it doesn’t go up', async () => {
  await world(async ({ one, send, review, work }) => { const { code } = await one(); await review('list'); await send({ remove: code }); assert.match(await review('ok', String(FIRST + 1)), /no longer waiting/); assert.deepEqual(sharedIn(join(work, 'posts')), []) })
})
test('a pile of rubbish is turned down at once', async () => {
  await world(async ({ share, one, review, waiting, work }) => { for (let i = 0; i < 12; i++) await one(sharkNo(i), 'Kim', { address: `8.8.8.${i}` }); await review('list'); await review('no', `${FIRST + 2}-${FIRST + 11}`, String(FIRST + 12)); assert.deepEqual((await waiting()).map(({ n }) => n), [FIRST + 1]); assert.ok(!existsSync(join(work, 'posts'))); assert.equal(share.rows('SELECT COUNT(*) AS n FROM shared WHERE post IS NOT NULL')[0].n, 1, 'and their files are forgotten') })
})
test('without the key the list says that something is missing', async () => {
  await world(async ({ one, env, review }) => { await one(); env.SHARE_KEY_FILE = `${env.SHARE_KEY_FILE}-gone`; const says = await review('list'); assert.match(says, /isn’t in this list/); assert.match(says, /0 waiting/) })
})
