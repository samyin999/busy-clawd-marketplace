// What the marketplace begins with, and whatever is added to `examples` later: each is posted here once, as any other post is.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { deflateRawSync } from 'node:zlib'
import { MARK, readPost, toPack } from './post.mjs'

const textOf = path => ({ name: path.split(/[\\/]/).pop(), text: readFileSync(path, 'utf8') })
/** What is for a terminal is in a folder that says so, as in anybody’s own. */
const placeOf = path => (/^(costumes|animations)-cli[\\/]/.test(path) ? 'cli' : 'desktop')
const filesAt = (folder, at) => { const path = join(folder, at); return (statSync(path).isDirectory() ? readdirSync(path).map(one => join(path, one)) : [path]).map(one => ({ place: placeOf(at), ...textOf(one), name: one.split(/[\\/]/).slice(-2).join('/') })) }
/** All in `examples/list.json`, the oldest first: `{ at, by, from, labels, is }`, where `at` is one place or several, and a collection has a `name`. One that can’t be read stops it, as nobody else would notice. */
export const seedsIn = (Mod, folder) => {
  const list = join(folder, 'list.json')

  return !existsSync(list) ? [] : JSON.parse(readFileSync(list, 'utf8')).map(({ at, name, theme, labels = [], ...one }) => {
    const { is, wrong } = readPost(Mod, { name, theme, files: [at].flat().flatMap(one => filesAt(folder, one)) })
    if (wrong !== undefined) throw new Error(`examples/${at}: ${wrong}`)

    return { at, labels, ...one, is }
  })
}
/** The issue for one. Who made it is named without an `@`, so that nobody hears about it from here. */
export const issueOf = ({ by, from, labels, is }) => ({
  title: is.name,
  labels,
  body: `${by === undefined ? '' : `Made by: ${by}\n${from === undefined ? '' : `From ${from}, under the MIT licence.\n`}\n`}### Costume or animation\n\n\`\`\`json\n${MARK}${deflateRawSync(toPack(is)).toString('base64url')}\n\`\`\`\n`,
})
