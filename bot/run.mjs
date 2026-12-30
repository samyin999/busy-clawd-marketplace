// Runs on GitHub, with nothing to install: `seed` posts what is new in `examples`, `look` reads every issue and makes the page, and `tell`, once the page is there,
// says so on the posts that are new. It never gets to change the code here: it may only read it, and write to issues.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import * as Mod from '../clawd/reader.mjs'
import { build } from '../site/build.mjs'
import { issuesFrom } from './issues.mjs'
import { keyOf, readPost } from './post.mjs'
import { issueOf, seedsIn } from './seed.mjs'
import { goneNow, sharedIn } from './shared.mjs'
import { BOT, filesIn, FIX, LIVE, REFUSED, STATES, sweep, WAITS } from './sweep.mjs'

const { GITHUB_TOKEN, GITHUB_REPOSITORY, GITHUB_EVENT_PATH, GITHUB_API_URL = 'https://api.github.com' } = process.env
const [owner, repo] = (GITHUB_REPOSITORY ?? '/').split('/')
const SITE = `https://${owner}.github.io/${repo}/`
const ask = async (path, method = 'GET', body) => {
  const answer = await fetch(`${GITHUB_API_URL}/repos/${owner}/${repo}${path}`, { method, headers: { authorization: `Bearer ${GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': repo }, ...(body && { body: JSON.stringify(body) }) })
  if (!answer.ok) throw Object.assign(new Error(`${method} ${path}: ${answer.status} ${(await answer.text()).slice(0, 200)}`), { status: answer.status })

  return answer.status === 204 ? undefined : answer.json()
}
/** What is wrong is said with words out of the file, so they go where nothing in them does anything: no links, no mentions. */
const quoted = says => `\`\`\`text\n${says.replaceAll('`', '’')}\n\`\`\``

if (process.argv[2] === 'seed') {
  // Whatever became of one that was posted before, it isn’t posted again: it may have been taken down on purpose.
  const issues = await issuesFrom(ask)
  const there = new Set(issues.flatMap(({ body, isPull }) => {
    const files = isPull ? undefined : filesIn(body)
    const { is } = files === undefined || files === 'broken' ? {} : readPost(Mod, files)
    return is === undefined ? [] : [keyOf(is)]
  }))
  const fresh = seedsIn(Mod, process.env.EXAMPLES ?? fileURLToPath(new URL('../examples', import.meta.url))).filter(({ is }) => !there.has(keyOf(is)))
  // GitHub wants a second between things that are written. They are up at once, so nothing has to be said on them.
  const rest = () => new Promise(go => setTimeout(go, Number(process.env.REST ?? 1100)))
  const close = n => ask(`/issues/${n}`, 'PATCH', { state: 'closed', state_reason: 'completed' })
  // A run that was stopped halfway may have left its last one open.
  for (const { n } of issues.filter(({ by, isOpen, labels }) => by === BOT && isOpen && labels.includes(LIVE))) { await close(n); await rest() }
  for (const one of fresh) {
    const { title, body, labels } = issueOf(one)
    const { number } = await ask('/issues', 'POST', { title, body, labels: [LIVE, ...labels] })
    await rest()
    await close(number)
    await rest()
  }
  console.log(`${fresh.length} posted out of examples`)
} else if (process.argv[2] === 'look') {
  const event = GITHUB_EVENT_PATH && existsSync(GITHUB_EVENT_PATH) ? JSON.parse(readFileSync(GITHUB_EVENT_PATH, 'utf8')) : {}
  const changed = ['opened', 'edited', 'reopened'].includes(event.action) ? event.issue?.number : undefined
  const reviewed = JSON.parse(readFileSync(process.env.REVIEWED ?? new URL('reviewed.json', import.meta.url), 'utf8'))
  const { url: share } = JSON.parse(readFileSync(new URL('../site/share.json', import.meta.url), 'utf8')), at = process.env.SHARE ?? share
  const gone = await goneNow(at, process.env.SITE ?? SITE)
  const { posts, waiting, tell } = sweep(Mod, await issuesFrom(ask), { changed, owner, reviewed, gone, shared: sharedIn(process.env.POSTS ?? fileURLToPath(new URL('../posts', import.meta.url))) })
  mkdirSync('work', { recursive: true })
  writeFileSync('work/tell.json', JSON.stringify(tell))
  const { kb } = build({ posts, out: 'work/site', repo: `${owner}/${repo}`, site: SITE })
  if (at) writeFileSync('work/site/gone.json', JSON.stringify(gone))
  const says = `${posts.length} posts on the page (${kb} KB), ${waiting.length} waiting, ${tell.length} to tell`
  console.log(says)
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${says}\n`)
} else if (process.argv[2] === 'tell') {
  let missed = 0
  for (const { n, is, says } of JSON.parse(readFileSync('work/tell.json', 'utf8'))) {
    // One that can’t be told doesn’t keep the others from it, and the next run tries it again.
    try {
      for (const label of STATES) if (label !== is) await ask(`/issues/${n}/labels/${label}`, 'DELETE').catch(error => { if (error.status !== 404) throw error })
      if (is === LIVE) await ask(`/issues/${n}/comments`, 'POST', { body: `It’s up! 🎉 ${SITE}#${n}\n\nIt can take a few minutes to show. A 👍 on this page counts as a like there. To change it, edit your post above. To take it down, delete everything in it.` })
      if (is === WAITS) await ask(`/issues/${n}/comments`, 'POST', { body: 'Thank you! It can be read, and it is waiting to be looked at now. That usually takes about a day, and then it goes up by itself. If you change it, it is looked at again.' })
      if (is === REFUSED) await ask(`/issues/${n}/comments`, 'POST', { body: `This one isn’t going up${says ? `:\n\n${quoted(says)}` : '.'}\n\nIf you change it, it is looked at again.` })
      if (is === FIX) await ask(`/issues/${n}/comments`, 'POST', { body: `This one can’t go up yet:\n\n${quoted(says)}\n\nEdit your post above and it is looked at again, even though it is closed. The marketplace page shows what is wrong before you post: ${SITE}#post` })
      if (is !== undefined) {
        // What is open is what somebody has to look at.
        await ask(`/issues/${n}`, 'PATCH', is === WAITS ? { state: 'open' } : { state: 'closed', state_reason: is === LIVE ? 'completed' : 'not_planned' })
        await ask(`/issues/${n}/labels`, 'POST', { labels: [is] })
      }
    } catch (error) { missed += 1; console.error(`#${n}: ${error.message}`) }
  }
  if (missed > 0) process.exitCode = 1
} else { console.error('node bot/run.mjs seed | look | tell'); process.exitCode = 2 }
