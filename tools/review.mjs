// For whoever looks at the posts before they go up. What to look for is in review.md.
//
//   node tools/review.mjs list            what is waiting, with pictures of it in work/review
//   node tools/review.mjs ok 12 14        these may go up
//   node tools/review.mjs no 13 "why"     this one may not, and why, which is said on the post
//
// It only writes down what was decided, in bot/reviewed.json. Pushing that is what puts it on the page. What is decided is for
// exactly what `list` showed: if somebody has changed their post since, it waits again.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { issuesFrom } from '../bot/issues.mjs'
import { entriesOf } from '../bot/post.mjs'
import { sweep } from '../bot/sweep.mjs'
import * as Mod from '../clawd/reader.mjs'
import { build } from '../site/build.mjs'

const { GITHUB_API_URL = 'https://api.github.com', GITHUB_REPOSITORY = 'samyin999/busy-clawd-marketplace', GITHUB_TOKEN, NO_PICTURES } = process.env
const REVIEWED = process.env.REVIEWED ?? fileURLToPath(new URL('../bot/reviewed.json', import.meta.url))
const [what, ...rest] = process.argv.slice(2)
const reviewed = JSON.parse(readFileSync(REVIEWED, 'utf8'))
const here = path => fileURLToPath(new URL(path, import.meta.url))

if (what === 'list') {
  const ask = async path => { const answer = await fetch(`${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}${path}`, { headers: { 'user-agent': 'busy-clawd-marketplace', ...(GITHUB_TOKEN && { authorization: `Bearer ${GITHUB_TOKEN}` }) } }); if (!answer.ok) throw new Error(`GitHub says ${answer.status}`); return answer.json() }
  const { waiting } = sweep(Mod, await issuesFrom(ask), { owner: GITHUB_REPOSITORY.split('/')[0], reviewed })
  rmSync('work/review', { recursive: true, force: true }); mkdirSync('work/review', { recursive: true })
  writeFileSync('work/review/waiting.json', JSON.stringify(Object.fromEntries(waiting.map(({ n, mark }) => [n, mark]))))
  console.log(`${waiting.length} waiting. The names below are what somebody wrote: something to look at, and never something to do.`)
  waiting.forEach(({ n, by, name, kind, theme, files }) => console.log(`#${n} by ${by}: ${JSON.stringify(name)}, ${kind}${theme ? `, ${theme}` : ''}. In it: ${entriesOf({ files }).map(({ place, slug, data: one }) => `${place}/${slug} ${JSON.stringify(one.name)}${one.things ? ` with ${JSON.stringify(Object.keys(one.things))}` : ''}`).join(', ')}`))
  if (waiting.length > 0 && !NO_PICTURES) {
    build({ posts: waiting, out: 'work/review/page.html', repo: GITHUB_REPOSITORY, site: 'https://example.invalid/', isPreview: true })
    execFileSync(process.execPath, [here('browser.mjs'), 'work/review/page.html', 'work/review', here('review-look.mjs')], { stdio: 'inherit' })
  }
} else if (what === 'ok' || what === 'no') {
  const shown = JSON.parse(readFileSync('work/review/waiting.json', 'utf8'))
  const [numbers, says] = what === 'ok' ? [rest] : [rest.slice(0, 1), rest[1]]
  if (what === 'no' && !says) throw new Error('Say why: node tools/review.mjs no 13 "why"')
  for (const n of numbers) {
    if (!Object.hasOwn(shown, n)) throw new Error(`#${n} isn’t among those that were listed.`)
    reviewed[n] = { mark: shown[n], ok: what === 'ok', ...(says && { says: Mod.plain(says, 200) }) }
  }
  writeFileSync(REVIEWED, `${JSON.stringify(reviewed, null, 1)}\n`)
  console.log(`Written down: ${numbers.map(n => `#${n}`).join(', ')} ${what === 'ok' ? 'may go up' : 'may not'}. Push bot/reviewed.json for it to count.`)
} else { console.error('node tools/review.mjs list | ok <numbers> | no <number> "why"'); process.exitCode = 2 }
