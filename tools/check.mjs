// Says whether a costume, a team or an animation can be read, and what could be better, with Clawd's own code:
//
//   node tools/check.mjs <file or folder> [another]
//
// All in one folder belongs together, as a team or a collection does, also what is in folders in it. Whether it is for a terminal goes by the folder it is in: `costumes-cli`, or
// anything else with `cli` as a word in its path. How it looks is on the marketplace page, under Post yours.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { entriesOf, isAct, readPost } from '../bot/post.mjs'
import * as Mod from '../clawd/reader.mjs'

const asked = process.argv.slice(2)
if (asked.length === 0) { console.error('Which one? node tools/check.mjs <file or folder>'); process.exit(2) }
for (const path of asked) {
  const wrong = says => { console.log(`✘ ${path}: ${says}`); process.exitCode = 1 }
  if (!existsSync(path)) { wrong('there is nothing there'); continue }
  const place = /(^|[\\/ _-])cli([\\/ _-]|$)/i.test(resolve(path)) ? 'cli' : 'desktop'
  const all = statSync(path).isDirectory() ? readdirSync(path, { recursive: true }).filter(name => /\.json$/i.test(name)).map(name => join(path, name)) : [path]
  const { is, wrong: what } = readPost(Mod, { files: all.map(one => ({ place, name: one, text: readFileSync(one, 'utf8') })) })
  if (what !== undefined) { wrong(what); continue }
  const hints = entriesOf(is).flatMap(({ slug, data }) => {
    const text = JSON.stringify(data)
    if (data.team) return []
    const its = isAct(data) ? Mod.hintsForAct(Mod.actFrom(text, place).is) : (place === 'cli' ? Mod.hintsForCli : Mod.hintsFor)(Mod.wearableFrom(text, place).is)
    return its.map(one => (all.length > 1 ? `${slug}: ${one}` : one))
  })
  console.log(`✔ ${path}: ${is.kind === 'collection' ? basename(resolve(path)) : is.name}, ${is.kind === 'animation' ? 'an' : 'a'} ${is.kind} for ${place === 'cli' ? 'a terminal' : 'the app and VS Code'}`)
  hints.forEach(one => console.log(`  Could be better: ${one}`))
}
