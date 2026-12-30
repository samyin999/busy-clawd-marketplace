// The examples, which are in the same folders as anybody has them in. What goes by one name in two of those is one post.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { PLACES } from '../bot/post.mjs'

const textOf = path => ({ name: path.split(/[\\/]/).pop(), text: readFileSync(path, 'utf8') })
export const filesAt = (path, place) => (statSync(path).isDirectory() ? readdirSync(path).map(one => join(path, one)) : [path]).map(one => ({ place, ...textOf(one) }))
/** `[{ name, files }]`, by their names, out of all of these folders. */
export const examplesIn = (...folders) => {
  const all = new Map()
  for (const place of Object.keys(PLACES)) for (const kind of ['costumes', 'animations']) for (const folder of folders) {
    const at = join(folder, `${kind}-${place}`)
    if (existsSync(at)) readdirSync(at).forEach(one => { const name = one.replace('.json', ''); all.set(name, [...(all.get(name) ?? []), ...filesAt(join(at, one), place)]) })
  }
  return [...all].map(([name, files]) => ({ name, files })).sort((one, other) => one.name.toLowerCase().localeCompare(other.name.toLowerCase()))
}
