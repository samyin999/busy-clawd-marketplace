// What was shared without an account, once somebody has looked at it: a file for each in the folder `posts`, `{ n, by, at, name, theme, files }`.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export const sharedIn = folder => (existsSync(folder) ? readdirSync(folder).filter(name => /^\d+\.json$/.test(name)).map(name => JSON.parse(readFileSync(join(folder, name), 'utf8'))).sort((one, other) => one.n - other.n) : [])
/**
 * The numbers of those that their makers took down since. If that can’t be asked just now, what the page said last time counts, so that nothing comes back
 * that was taken down.
 */
export const goneNow = async (share, site) => {
  for (const at of [share && `${share}gone`, share && `${site}gone.json`].filter(Boolean)) {
    try {
      const got = await fetch(at, { signal: AbortSignal.timeout(8000) }), all = got.ok ? await got.json() : undefined
      if (Array.isArray(all)) return all.filter(Number.isSafeInteger)
    } catch {}
  }

  return []
}
