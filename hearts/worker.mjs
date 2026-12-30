// What runs at Cloudflare. All it does is in count.mjs. `npx wrangler deploy` in this folder puts it there.
import { DurableObject } from 'cloudflare:workers'
import { answer, Count } from './count.mjs'

export class Hearts extends DurableObject {
  constructor(state, env) {
    super(state, env)
    this.count = new Count(state.storage.sql, async () => {
      const got = await fetch(env.POSTS)
      if (!got.ok) throw new Error(`posts.json: ${got.status}`)
      return (await got.json()).map(({ n }) => n)
    })
  }
  fetch(asked) { return answer(asked, this.count, this.env.SITES, asked.headers.get('cf-connecting-ip') ?? '') }
}
export default { fetch: (asked, env) => env.HEARTS.get(env.HEARTS.idFromName('all')).fetch(asked) }
