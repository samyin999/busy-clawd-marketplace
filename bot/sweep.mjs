// Decides what is on the marketplace. The issues of this repository are all there is to go by: each post is one, and nothing is
// kept anywhere else. So every run looks at all of them again, it doesn't matter if one run is skipped, and taking a post down
// is only a label. Nothing here talks to GitHub, which is what `run.mjs` is for.
import { createHash } from 'node:crypto'
import { inflateRawSync } from 'node:zlib'
import { fromPack, keyOf, MARK, NOTES, readPost, THEMES } from './post.mjs'

export const LIVE = 'live', WAITS = 'waiting', FIX = 'needs-fix', REFUSED = 'refused'
/** One of these is on every post, and says how it stands. */
export const STATES = [LIVE, WAITS, FIX, REFUSED]
const GONE = 'removed', SUPPORT = 'support', FIRST = 'featured'
const [MOST_A_DAY, REPORTS_TO_HIDE] = [10, 3]
/** What a post may unfold to, so that a few letters can’t become a few gigabytes. */
const MOST_UNFOLDED = 200_000
const DAY = 86_400_000
const FORM = /^### Costume or animation\s*$/m
const REPORT = /^### Which one\??\s+#?(\d{1,9})\s*$/m

/** What the owner posts for somebody else is under that person’s name: a line such as `Made by: @someone` in the post. Nobody else can say so. */
const MADE_BY = /^Made by:?[ \t]+@?([a-z\d][a-z\d-]{0,38})[ \t]*$/im

/** What somebody posted, as files with a text each. `undefined` if there is nothing there. */
export const filesIn = body => {
  const packed = new RegExp(`${MARK.replace('.', '\\.')}([\\w-]+)`).exec(body)
  if (packed) {
    try { return fromPack(inflateRawSync(Buffer.from(packed[1], 'base64url'), { maxOutputLength: MOST_UNFOLDED }).toString('utf8')) ?? 'broken' } catch { return 'broken' }
  }
  const text = /```[a-z]*[ \t]*\r?\n([\s\S]*?)```/.exec(body)?.[1] ?? body.slice(body.indexOf('{'), body.lastIndexOf('}') + 1)

  return text.trim() === '' || !text.includes('{') ? undefined : { name: '', files: [{ name: '', text: text.trim() }] }
}
/** What GitHub calls whoever writes for a workflow of this repository. Only what is in the repository can, so that is as good as its owner: see `seed.mjs`. */
export const BOT = 'github-actions[bot]'
const isPost = ({ body, labels }) => FORM.test(body) || body.includes(MARK) || STATES.some(state => labels.includes(state))

/**
 * What was looked at is known by this: its name and all of its files. Whoever changes something in it has to wait again, so
 * nobody can have one thing looked at and show another.
 */
const markOf = ({ name, files }) => createHash('sha256').update(JSON.stringify([name, files])).digest('hex').slice(0, 24)

/**
 * All issues in, and out come the `posts` for the page, those `waiting` to be looked at, and what to `tell` on GitHub: `{ n, is, says }`, where `is` is the label
 * that belongs there now. Only what the `owner` of all this made may ask for support. `changed` is the issue that was just written or edited, which gets an answer even if it still isn’t right.
 */
export const sweep = (Mod, issues, { changed, owner, reviewed = {}, shared = [], gone = [] } = {}) => {
  const all = issues.filter(({ isPull }) => !isPull).sort((one, other) => one.n - other.n)
  // Closing a report is how to say that a post is fine: only open ones count, and each person once.
  const reports = new Map()
  all.forEach(({ body, by, isOpen }) => { const n = Number(REPORT.exec(body)?.[1]); if (n && isOpen) reports.set(n, new Set([...(reports.get(n) ?? []), by])) })

  const posts = [], waiting = [], tell = [], seen = new Map(), times = new Map()
  for (const { n, by: writer, at, body, labels, likes } of all.filter(one => !REPORT.test(one.body) && isPost(one))) {
    const by = writer === BOT ? owner : writer
    const is = STATES.find(state => labels.includes(state))
    const settle = (now, says) => { if (now !== is || (now === FIX && n === changed)) tell.push({ n, is: now, says }) }
    if (labels.includes(GONE)) { settle(undefined); continue }
    const found = filesIn(body)
    // Emptying it is how to take one’s own post down.
    if (found === undefined && is !== undefined) { settle(undefined); continue }
    const read = found === undefined ? { wrong: 'There is nothing in it yet.' } : found === 'broken' ? { wrong: 'Some of it is missing, so it can’t be read. Post it again from the marketplace page.' } : readPost(Mod, found)
    if (read.wrong !== undefined) { settle(FIX, read.wrong); continue }
    const key = keyOf(read.is)
    if (seen.has(key)) { settle(FIX, `This is on the marketplace already: it is the same as #${seen.get(key)}.`); continue }
    const when = Date.parse(at), today = (times.get(by) ?? []).filter(time => when - time < DAY)
    if (today.length >= MOST_A_DAY && by !== owner) { settle(FIX, `That is ${MOST_A_DAY} in a day, which is the most there may be. Post it again tomorrow.`); continue }
    times.set(by, [...today, when])
    seen.set(key, n)
    // A label with the name of a theme goes before what was picked.
    const theme = labels.find(label => Object.hasOwn(THEMES, label))
    const note = labels.find(label => Object.hasOwn(NOTES, label))
    const maker = by === owner ? MADE_BY.exec(body)?.[1] : undefined
    const post = { n, by: maker ?? by, at, likes, ...(labels.includes(FIRST) && { isFirst: true }), ...(labels.includes(SUPPORT) && by === owner && maker === undefined && { asks: true }), ...read.is, ...(theme !== undefined && { theme }), ...(note !== undefined && { note }) }
    const mark = markOf(post), { mark: seenAs, ok, says } = reviewed[n] ?? {}
    // The owner needs nobody’s leave.
    const looked = by === owner ? true : seenAs === mark ? ok : undefined
    settle(looked === undefined ? WAITS : looked ? LIVE : REFUSED, looked === false ? says : undefined)
    if (looked === undefined) waiting.push({ ...post, mark })
    else if (looked && (reports.get(n)?.size ?? 0) < REPORTS_TO_HIDE) posts.push(post)
  }

  // What was shared without an account has been looked at already, and is read again all the same.
  for (const { n, by, at, ...rest } of shared.filter(one => !gone.includes(one.n))) {
    const { is } = readPost(Mod, fromPack(JSON.stringify(rest)) ?? { files: [] })
    if (is === undefined || seen.has(keyOf(is)) || (reports.get(n)?.size ?? 0) >= REPORTS_TO_HIDE) continue
    seen.set(keyOf(is), n)
    posts.push({ n, by, at, likes: 0, isShared: true, ...is })
  }

  return { posts, waiting, tell }
}
