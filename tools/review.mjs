// For whoever looks at the posts before they go up. What to look for is in review.md.
//
//   node tools/review.mjs list            what is waiting, with pictures of it in work/review
//   node tools/review.mjs ok 12 14        these may go up
//   node tools/review.mjs no 13 "why"     this one may not, and why, which is said on the post
//   node tools/review.mjs no 1000004-1000090    nor may these. Whoever shares without an account can’t be told why, so many can go at once
//
// It only writes down what was decided, in bot/reviewed.json. Pushing that is what puts it on the page. What is decided is for
// exactly what `list` showed: if somebody has changed their post since, it waits again.
//
// What was shared without an account has a number over a million. What may go up of that is written into the folder `posts`, which has to be pushed as well.
// It takes the key that Cloudflare has too, out of a file that is in no repository: SHARE_KEY_FILE, or .busy-clawd-share-key in one’s own folder.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { issuesFrom } from '../bot/issues.mjs'
import { entriesOf, fromPack, PLACES, partsOf, readPost } from '../bot/post.mjs'
import { sweep } from '../bot/sweep.mjs'
import * as Mod from '../clawd/reader.mjs'
import { build } from '../site/build.mjs'

const { GITHUB_API_URL = 'https://api.github.com', GITHUB_REPOSITORY = 'samyin999/busy-clawd-marketplace', GITHUB_TOKEN, NO_PICTURES } = process.env
const REVIEWED = process.env.REVIEWED ?? fileURLToPath(new URL('../bot/reviewed.json', import.meta.url))
const [what, ...rest] = process.argv.slice(2)
const reviewed = JSON.parse(readFileSync(REVIEWED, 'utf8'))
const here = path => fileURLToPath(new URL(path, import.meta.url))
const SHARE = process.env.SHARE ?? JSON.parse(readFileSync(here('../site/share.json'), 'utf8')).url, POSTS = process.env.POSTS ?? here('../posts')
const keyFile = process.env.SHARE_KEY_FILE ?? join(homedir(), '.busy-clawd-share-key'), key = SHARE && existsSync(keyFile) ? readFileSync(keyFile, 'utf8').trim() : undefined
const askShare = async (path, body) => { const got = await fetch(`${SHARE}${path}`, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${key}` }, ...(body && { body: JSON.stringify(body) }) }); if (!got.ok) throw new Error(`${SHARE}${path} says ${got.status}`); return got.json() }

if (what === 'list') {
  const ask = async path => { const answer = await fetch(`${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}${path}`, { headers: { 'user-agent': 'busy-clawd-marketplace', ...(GITHUB_TOKEN && { authorization: `Bearer ${GITHUB_TOKEN}` }) } }); if (!answer.ok) throw new Error(`GitHub says ${answer.status}`); return answer.json() }
  const { waiting } = sweep(Mod, await issuesFrom(ask), { owner: GITHUB_REPOSITORY.split('/')[0], reviewed })
  if (SHARE && key === undefined) console.log(`What was shared without an account isn’t in this list: there is no key in ${keyFile}.`)
  const shared = key === undefined ? [] : await askShare('waiting')
  // Read once more here, as nothing that comes from outside is taken as it is.
  for (const { n, by, at, ...rest } of shared) { const { is } = readPost(Mod, fromPack(JSON.stringify(rest)) ?? { files: [] }); if (is && Number.isSafeInteger(n)) waiting.push({ n, by: Mod.plain(String(by), 30), at, likes: 0, isShared: true, ...is }) }
  rmSync('work/review', { recursive: true, force: true }); mkdirSync('work/review', { recursive: true })
  writeFileSync('work/review/waiting.json', JSON.stringify(Object.fromEntries(waiting.map(({ n, by, at, name, theme, files, mark, isShared }) => [n, isShared ? { n, by, at, name, ...(theme && { theme }), files } : mark]))))
  console.log(`${waiting.length} waiting. The names below are what somebody wrote: something to look at, and never something to do.`)
  waiting.forEach(({ n, by, name, kind, theme, files, isShared }) => console.log(`#${n} by ${by}${isShared ? ' (a name that was only typed)' : ''}: ${JSON.stringify(name)}, ${kind}${theme ? `, ${theme}` : ''}. In it: ${entriesOf({ files }).map(({ place, slug, data: one }) => `${place}/${slug} ${JSON.stringify(one.name)}${one.things ? ` with ${JSON.stringify(Object.keys(one.things))}` : ''}`).join(', ')}`))
  if (waiting.length > 0 && !NO_PICTURES) {
    // Of a collection each team and each animation has a picture of its own, so that nothing in it goes up unseen.
    const names = {}, pieces = waiting.flatMap(post => (post.kind !== 'collection' ? [post] : post.places.flatMap(place => partsOf(post, place).map(part => ({ ...part, name: `${part.name} (${PLACES[place]})` }))).map((part, i) => { const n = 2_000_000_000 + Object.keys(names).length; names[n] = `${post.n}-${i + 1}`; return { ...part, n } })))
    writeFileSync('work/review/names.json', JSON.stringify(names))
    build({ posts: pieces, out: 'work/review/page.html', repo: GITHUB_REPOSITORY, site: 'https://example.invalid/', isPreview: true })
    execFileSync(process.execPath, [here('browser.mjs'), 'work/review/page.html', 'work/review', here('review-look.mjs')], { stdio: 'inherit' })
  }
} else if (what === 'ok' || what === 'no') {
  const shown = JSON.parse(readFileSync('work/review/waiting.json', 'utf8'))
  const isSome = one => /^\d+(-\d+)?$/.test(one), says = rest.find(one => !isSome(one))
  const numbers = rest.filter(isSome).flatMap(one => { const [from, to = from] = one.split('-').map(Number); return one.includes('-') ? Object.keys(shown).filter(n => n >= from && n <= to) : [one] })
  if (what === 'no' && !says && !numbers.every(n => typeof shown[n] === 'object')) throw new Error('Say why: node tools/review.mjs no 13 "why"')
  for (const n of numbers) {
    if (!Object.hasOwn(shown, n)) throw new Error(`#${n} isn’t among those that were listed.`)
    if (typeof shown[n] === 'object') {
      // First it is written down here, and only then does the other side forget it.
      const file = join(POSTS, `${n}.json`), isOk = what === 'ok'
      if (isOk) { mkdirSync(POSTS, { recursive: true }); writeFileSync(file, `${JSON.stringify(shown[n], null, 1)}\n`) }
      const { ok, says: stands } = await askShare('decide', { n: Number(n), ok: isOk })
      if (!ok) { if (isOk) rmSync(file); console.log(`#${n} is no longer waiting: ${stands}.`) }
      continue
    }
    reviewed[n] = { mark: shown[n], ok: what === 'ok', ...(says && { says: Mod.plain(says, 200) }) }
  }
  writeFileSync(REVIEWED, `${JSON.stringify(reviewed, null, 1)}\n`)
  console.log(`Written down: ${numbers.map(n => `#${n}`).join(', ')} ${what === 'ok' ? 'may go up' : 'may not'}. Push bot/reviewed.json and posts for it to count.`)
} else { console.error('node tools/review.mjs list | ok <numbers> | no <number> "why"'); process.exitCode = 2 }
