// What runs at Cloudflare. All it does is in share.mjs. `npx wrangler deploy` in this folder puts it there, and `npx wrangler secret put KEY` gives it the key.
import { DurableObject } from 'cloudflare:workers'
import * as Mod from '../clawd/reader.mjs'
import { answer, Share } from './share.mjs'

export class Shared extends DurableObject {
  constructor(state, env) {
    super(state, env)
    this.share = new Share(state.storage.sql, Mod, { site: env.SITE, postsNow: async () => {
      const got = await fetch(`${env.SITE}posts.json`)
      if (!got.ok) throw new Error(`posts.json: ${got.status}`)
      return got.json()
    } })
  }
  fetch(asked) { return answer(asked, this.share, { sites: this.env.SITES, key: this.env.KEY }, asked.headers.get('cf-connecting-ip') ?? '') }
}
export default { fetch: (asked, env) => env.SHARED.get(env.SHARED.idFromName('all')).fetch(asked) }
