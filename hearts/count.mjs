// Counts the hearts on the marketplace. The page itself is only files, so this is the one thing that runs somewhere: a Cloudflare Worker.
//
//   GET  /    {"27": 3, "12": 1}: how many each post has
//   POST /    {"post": 27, "who": "…", "on": true}: gives one, or takes it back. The answer is {"n": 4}
//
// `who` is a random word a browser makes up for itself the first time, so that each has one heart for a post. It says nothing about anybody. No account, no
// name and no address is kept: of an address there is only a scrambled number until the day is over, so that nobody can give a thousand.

/** How many hearts can come from one address in a day. A whole office or school may share one. */
export const A_DAY = 150
const DAY = 86_400_000, FRESH = 300_000, AGAIN = 20_000

export class Count {
  /** `sql` is the database, `postsNow` says which posts there are, and `now` what time it is. */
  constructor(sql, postsNow, now = Date.now) {
    Object.assign(this, { sql, postsNow, now, posts: new Set(), read: -Infinity })
    sql.exec('CREATE TABLE IF NOT EXISTS hearts (post INTEGER, who TEXT, PRIMARY KEY (post, who)) WITHOUT ROWID')
    sql.exec('CREATE TABLE IF NOT EXISTS given (day INTEGER, whence TEXT, n INTEGER, PRIMARY KEY (day, whence)) WITHOUT ROWID')
    sql.exec('CREATE TABLE IF NOT EXISTS salt (day INTEGER PRIMARY KEY, word TEXT)')
  }
  all() { return Object.fromEntries(this.sql.exec('SELECT post, COUNT(*) AS n FROM hearts GROUP BY post').toArray().map(({ post, n }) => [post, n])) }
  of(post) { return this.sql.exec('SELECT COUNT(*) AS n FROM hearts WHERE post = ?', post).toArray()[0].n }
  /** Only what is really on the page can have one. A post that is new is looked for again, but not all the time. */
  async isThere(post) {
    const since = this.now() - this.read
    if (since > FRESH || (!this.posts.has(post) && since > AGAIN)) { this.read = this.now(); this.posts = new Set(await this.postsNow()) }

    return this.posts.has(post)
  }
  /** A number that stands for an address today. Tomorrow there is another word, and nobody can tell which address it was. */
  async whence(address, day) {
    let [salt] = this.sql.exec('SELECT word FROM salt WHERE day = ?', day).toArray()
    if (salt === undefined) {
      salt = { word: crypto.randomUUID() }
      this.sql.exec('DELETE FROM salt'); this.sql.exec('DELETE FROM given'); this.sql.exec('INSERT INTO salt VALUES (?, ?)', day, salt.word)
    }
    const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt.word} ${address}`)))

    return Array.from(bytes.slice(0, 12), one => one.toString(16).padStart(2, '0')).join('')
  }
  async change({ post, who, on }, address) {
    if (!Number.isSafeInteger(post) || post < 1 || typeof who !== 'string' || !/^[\w-]{16,40}$/.test(who) || typeof on !== 'boolean') return { status: 400 }
    if (!on) { this.sql.exec('DELETE FROM hearts WHERE post = ? AND who = ?', post, who); return { status: 200, n: this.of(post) } }
    if (!await this.isThere(post)) return { status: 404 }
    const day = Math.floor(this.now() / DAY), whence = await this.whence(address, day)
    if (this.sql.exec('SELECT 1 AS has FROM hearts WHERE post = ? AND who = ?', post, who).toArray().length > 0) return { status: 200, n: this.of(post) }
    if ((this.sql.exec('SELECT n FROM given WHERE day = ? AND whence = ?', day, whence).toArray()[0]?.n ?? 0) >= A_DAY) return { status: 429 }
    this.sql.exec('INSERT INTO given VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1', day, whence)
    this.sql.exec('INSERT INTO hearts VALUES (?, ?) ON CONFLICT DO NOTHING', post, who)

    return { status: 200, n: this.of(post) }
  }
}
/** What a browser is answered. Only the marketplace’s own page may ask for a change. */
export const answer = async (asked, count, sites, address) => {
  const origin = asked.headers.get('origin'), isOurs = sites.includes(origin)
  const give = (status, all) => new Response(JSON.stringify(all), { status, headers: { 'content-type': 'application/json', vary: 'origin', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...(isOurs && { 'access-control-allow-origin': origin }) } })
  if (new URL(asked.url).pathname !== '/') return give(404, {})
  if (asked.method === 'GET') return give(200, count.all())
  if (asked.method !== 'POST') return give(405, {})
  if (!isOurs) return give(403, {})
  const text = await asked.text()
  if (text.length > 200) return give(400, {})
  let what; try { what = JSON.parse(text) } catch { return give(400, {}) }
  if (what === null || typeof what !== 'object') return give(400, {})
  try { const { status, ...rest } = await count.change(what, address); return give(status, rest) } catch { return give(503, {}) }
}
