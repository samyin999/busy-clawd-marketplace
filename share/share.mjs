// Takes in what people share without an account, from the page or straight out of Claude Code. It runs at Cloudflare, like the hearts.
//
//   POST /         a form with a file for each costume or animation, `desktop` or `cli` by what it was drawn for, and `by`, a name for it. A collection has a `name` too
//                  curl -F "by=Kim" -F "desktop=@beekeeper.json" <address>. The answer is {"ok", "says", "code"}: a sentence, and the word that takes it down again
//   POST /         a form with only `remove`, that word
//   GET  /gone     the numbers of those that their makers took down
//   GET  /waiting  all that waits to be looked at, and POST /decide {"n", "ok"} says what became of one. Both are only for who has the key
//
// Clawd’s own code reads every file before anything is kept, and nothing in one is ever run. What waits can’t be seen by anybody else. What
// may go up is written into the folder `posts` of the repository, so the page doesn’t need this to be there.
// Kept are the files, the name that was typed and when. Of an address there is only a scrambled number until the day is over.
import { entriesOf, keyOf, PLACES, readPost, THEMES } from '../bot/post.mjs'

/** From one address in a day: how many it can share, and how often it can try. */
export const [A_DAY, TRIES] = [10, 60]
/** How many can wait at once, all together. Then it is somebody’s turn to look at them. */
export const MOST_WAITING = 150
export const MOST_BYTES = 400_000
/** How many letters can wait at once, as a collection may be long. */
export const MOST_KEPT = 8_000_000
/** Issues are counted from 1, and these from here, so that no two posts have the same number. */
export const FIRST = 1_000_000
const DAY = 86_400_000, FRESH = 300_000

const hexOf = bytes => Array.from(new Uint8Array(bytes), one => one.toString(16).padStart(2, '0')).join('')
const sha = async text => hexOf(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
/** A word that nobody guesses, of letters that can’t be taken for others. */
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789'
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(20)), (one, i) => (i > 0 && i % 5 === 0 ? '-' : '') + LETTERS[one % LETTERS.length]).join('')

/** What a name comes down to if it is only looked at in passing. */
const plainly = name => name.normalize('NFKD').toLowerCase().replace(/[1l|]/g, 'i').replace(/0/g, 'o').replace(/5/g, 's').replace(/3/g, 'e').replace(/4/g, 'a').replace(/[^\p{L}\p{N}]/gu, '')
/** Names that would say more than that somebody typed them: anywhere in one, or all of it. */
const [NEVER_IN, NEVER] = [['samyin', 'anthropic', 'busyclawd'], ['sam', 'claude', 'claudecode', 'clawd', 'github', 'admin', 'moderator', 'official', 'supercell']].map(all => all.map(plainly))
/** Reads a name: `{ by }`, or `{ wrong }`. Nobody has to give one. `taken` are the names of those who post under their own on GitHub. */
export const nameFrom = (text, taken = []) => {
  const by = String(text ?? '').normalize('NFC').replace(/\s+/g, ' ').trim()
  if (by === '') return { by: 'someone' }
  if (by.includes('\uFFFD')) return { wrong: 'The letters of that name didn’t arrive whole. Send it as UTF-8, or without accents.' }
  if (!/^[\p{L}\p{N}](?:[\p{L}\p{M}\p{N} _-]{0,28}[\p{L}\p{M}\p{N}])?$/u.test(by)) return { wrong: 'A name has up to 30 letters, digits, spaces, “-” or “_”.' }
  // Letters of two alphabets in one name are how to look like somebody else.
  if (/\p{Script=Latin}/u.test(by) && /[\p{Script=Cyrillic}\p{Script=Greek}]/u.test(by)) return { wrong: 'That name has letters of more than one alphabet. Please pick another.' }
  const as = plainly(by)
  if (NEVER_IN.some(one => as.includes(one)) || NEVER.includes(as) || taken.some(one => plainly(one) === as)) return { wrong: 'That name is somebody’s already. Please pick another.' }

  return { by }
}

/** Whoever has one address of the newer kind has a whole street of them, so that counts as one. */
export const streetOf = address => {
  if (!address.includes(':') || /\d\.\d/.test(address)) return address
  const [front, back] = address.toLowerCase().split('::').map(part => part.split(':').filter(Boolean)), all = back === undefined ? front : [...front, ...Array(Math.max(0, 8 - front.length - back.length)).fill('0'), ...back]

  return `${all.slice(0, 4).map(one => one.replace(/^0+(?=.)/, '')).join(':')}::`
}

export class Share {
  /** `sql` is the database, `Mod` what reads a file, `site` the address of the page, and `postsNow` all that is on it. */
  constructor(sql, Mod, { site, postsNow }, now = Date.now) {
    Object.assign(this, { sql, Mod, site, postsNow, now, live: { names: [], keys: new Set() }, read: -Infinity })
    // `is` says how one stands: waiting, up, no, or gone if its maker took it down.
    sql.exec('CREATE TABLE IF NOT EXISTS shared (n INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, made_by TEXT, post TEXT, same TEXT, code TEXT, stands TEXT)')
    sql.exec('CREATE TABLE IF NOT EXISTS given (day INTEGER, whence TEXT, n INTEGER, tries INTEGER, PRIMARY KEY (day, whence)) WITHOUT ROWID')
    sql.exec('CREATE TABLE IF NOT EXISTS salt (day INTEGER PRIMARY KEY, word TEXT)')
  }
  rows(...what) { return this.sql.exec(...what).toArray() }
  /** What is on the page now. If it can’t be had, what was there last time will do: somebody looks at everything anyway. */
  async look() {
    if (this.now() - this.read < FRESH) return
    this.read = this.now()
    try {
      const posts = await this.postsNow()
      this.live = { names: posts.filter(({ isShared }) => !isShared).map(({ by }) => by), keys: new Set(await Promise.all(posts.map(post => sha(keyOf(post))))) }
    } catch {}
  }
  /** A number that stands for an address today. Tomorrow there is another word, and nobody can tell which address it was. */
  async whence(address, day) {
    let [salt] = this.rows('SELECT word FROM salt WHERE day = ?', day)
    if (salt === undefined) {
      salt = { word: crypto.randomUUID() }
      this.sql.exec('DELETE FROM salt'); this.sql.exec('DELETE FROM given'); this.sql.exec('INSERT INTO salt VALUES (?, ?)', day, salt.word)
    }

    return (await sha(`${salt.word} ${streetOf(address)}`)).slice(0, 24)
  }
  async take(form, address) {
    const no = (status, says) => ({ status, ok: false, says })
    const day = Math.floor(this.now() / DAY), whence = await this.whence(address, day)
    this.sql.exec('INSERT INTO given VALUES (?, ?, 0, 1) ON CONFLICT DO UPDATE SET tries = tries + 1', day, whence)
    const mine = () => this.rows('SELECT n, tries FROM given WHERE day = ? AND whence = ?', day, whence)[0] ?? { n: 0, tries: 0 }
    if (mine().tries > TRIES) return no(429, 'That was a lot for one day. Please try again tomorrow.')
    if (form.has('remove')) return this.remove(String(form.get('remove')))
    await this.look()
    const { by, wrong: called } = nameFrom(form.get('by'), this.live.names)
    if (called !== undefined) return no(422, called)
    const files = (await Promise.all(Object.keys(PLACES).flatMap(place => form.getAll(place).map(async one => (typeof one === 'string' ? { place, name: '', text: one } : { place, name: one.name, text: await one.text() }))))).filter(({ text }) => text.trim() !== '')
    if (files.length === 0) return no(422, 'There is no file in it. Send it like this: -F "desktop=@beekeeper.json"')
    const theme = String(form.get('theme') ?? '')
    const { is, wrong } = readPost(this.Mod, { name: String(form.get('name') ?? '').slice(0, 100), ...(Object.hasOwn(THEMES, theme) && { theme }), files })
    if (wrong !== undefined) return no(422, wrong)
    if (is.kind === 'collection' && String(form.get('name') ?? '').trim() === '') return no(422, 'These are several things that don’t all belong to one team, so together they are a collection. Send what it is called too: -F "name=Hats for winter"')
    const code = newCode(), [same, hidden] = await Promise.all([sha(keyOf(is)), sha(code)])
    // From here on nothing is waited for, so that no two can come in between.
    const [before] = this.rows('SELECT stands FROM shared WHERE same = ? AND stands != ?', same, 'gone')
    if (this.live.keys.has(same) || before?.stands === 'up') return no(409, `“${is.name}” is on the marketplace already.`)
    if (before !== undefined) return no(409, before.stands === 'waiting' ? `“${is.name}” is here already, and is waiting to be looked at.` : `“${is.name}” was looked at before, and isn’t going up.`)
    if (mine().n >= A_DAY) return no(429, `That is ${A_DAY} in a day, which is the most there may be. Please share the next one tomorrow.`)
    const [{ n: waits, long }] = this.rows('SELECT COUNT(*) AS n, COALESCE(SUM(LENGTH(post)), 0) AS long FROM shared WHERE stands = ?', 'waiting')
    if (waits >= MOST_WAITING || long >= MOST_KEPT) return no(503, 'There is a lot waiting to be looked at just now. Please try again tomorrow.')
    this.sql.exec('UPDATE given SET n = n + 1 WHERE day = ? AND whence = ?', day, whence)
    this.sql.exec('INSERT INTO shared (at, made_by, post, same, code, stands) VALUES (?, ?, ?, ?, ?, ?)', this.now(), by, JSON.stringify({ name: is.name, ...(is.theme && { theme: is.theme }), files: is.files }), same, hidden, 'waiting')
    const n = FIRST + this.rows('SELECT MAX(n) AS n FROM shared')[0].n

    return { status: 200, ok: true, says: `Thank you! “${is.name}” by ${by} is in. Somebody looks at it first, and it is usually up within a day: ${this.site}#${n}. To take it down again one day, keep this code: ${code}`, name: is.name, by, link: `${this.site}#${n}`, code }
  }
  async remove(code) {
    const hidden = await sha(code.trim().toLowerCase())
    const [one] = this.rows('SELECT n, stands FROM shared WHERE code = ?', hidden)
    if (one === undefined) return { status: 404, ok: false, says: 'There is nothing with that code. Look again whether all of it is there.' }
    if (one.stands === 'no') return { status: 200, ok: true, says: 'It isn’t going up, and nothing of it is kept.' }
    const wasUp = one.stands === 'up' || one.stands === 'gone'
    // What nobody has looked at yet needn’t be remembered at all.
    if (wasUp) this.sql.exec('UPDATE shared SET stands = ?, post = NULL WHERE n = ?', 'gone', one.n)
    else this.sql.exec('DELETE FROM shared WHERE n = ?', one.n)

    return { status: 200, ok: true, says: wasUp ? 'It is taken down. It can take a few hours until it is gone from the page.' : 'It is taken back, and nothing of it is kept.' }
  }
  gone() { return this.rows('SELECT n FROM shared WHERE stands = ? ORDER BY n', 'gone').map(({ n }) => FIRST + n) }
  waiting() { return this.rows('SELECT n, at, made_by, post FROM shared WHERE stands = ? ORDER BY n', 'waiting').map(({ n, at, made_by: by, post }) => ({ n: FIRST + n, by, at: new Date(at).toISOString(), ...JSON.parse(post) })) }
  /** Whoever looked at one says what becomes of it. Its files are in the repository then, or not wanted, so they aren’t kept here any longer. */
  decide({ n, ok }) {
    if (!Number.isSafeInteger(n) || typeof ok !== 'boolean') return { status: 400, ok: false, says: 'n and ok' }
    this.sql.exec('UPDATE shared SET stands = ?, post = NULL WHERE n = ? AND stands = ?', ok ? 'up' : 'no', n - FIRST, 'waiting')
    const [one] = this.rows('SELECT stands FROM shared WHERE n = ?', n - FIRST)

    return { status: 200, ok: one?.stands === (ok ? 'up' : 'no'), says: one?.stands ?? 'taken back' }
  }
}

/** All that is sent, or nothing if it is more than there may be, whatever it says about its size. */
const bodyOf = async asked => {
  if (Number(asked.headers.get('content-length') ?? 0) > MOST_BYTES) return undefined
  const reader = asked.body?.getReader(), all = []
  let size = 0
  if (reader === undefined) return new Blob([])
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return new Blob(all)
    size += value.byteLength
    if (size > MOST_BYTES) { await reader.cancel().catch(() => undefined); return undefined }
    all.push(value)
  }
}
/**
 * What is answered. A browser may only ask from the marketplace’s own page, so that no other page can share something in somebody’s name. Claude Code
 * and other programs don’t say where they come from, and may. `key` is for who looks at the posts.
 */
export const answer = async (asked, share, { sites, key }, address) => {
  const origin = asked.headers.get('origin'), isOurs = sites.includes(origin), { pathname } = new URL(asked.url)
  const give = (status, all) => new Response(`${JSON.stringify(all)}\n`, { status, headers: { 'content-type': 'application/json; charset=utf-8', vary: 'origin', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...(isOurs && { 'access-control-allow-origin': origin }) } })
  const no = (status, says) => give(status, { ok: false, says })
  if (origin !== null && !isOurs) return no(403, 'Only the marketplace’s own page can share something.')
  const route = `${asked.method} ${pathname}`
  try {
    if (route === 'GET /gone') return give(200, share.gone())
    if (route === 'GET /waiting' || route === 'POST /decide') {
      const given = /^Bearer (\S{20,200})$/.exec(asked.headers.get('authorization') ?? '')?.[1]
      if (origin !== null || !key || given === undefined || (await sha(given)) !== (await sha(key))) return no(403, 'That is only for who looks at the posts.')
      if (pathname === '/waiting') return give(200, share.waiting())
      const body = await bodyOf(asked); let what
      try { what = JSON.parse(await body.text()) } catch { return no(400, 'n and ok') }
      const { status, ...rest } = share.decide(Object(what)); return give(status, rest)
    }
    if (route === 'GET /') return give(200, { ok: true, says: `This is where costumes and animations for busy-clawd are shared. How to is on the marketplace, under Post yours: ${share.site}#post` })
    if (pathname !== '/') return no(404, 'There is nothing here.')
    if (asked.method !== 'POST') return no(405, 'Send it with POST.')
    const body = await bodyOf(asked)
    if (body === undefined) return no(413, 'That is too much for one post.')
    let form
    try { form = await new Response(body, { headers: { 'content-type': asked.headers.get('content-type') ?? '' } }).formData() } catch { return no(400, 'Send it as a form, like this: curl -F "by=Kim" -F "desktop=@beekeeper.json"') }
    const { status, ...rest } = await share.take(form, address)

    return give(status, rest)
  } catch { return no(503, 'Something went wrong here. Please try again later.') }
}
