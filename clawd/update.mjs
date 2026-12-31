// Takes over how Clawd is drawn, and what may be in a file, from the mod itself. Nothing of it is changed. Run it after an
// update of busy-clawd that has new things to draw or new rules for files:
//
//   node clawd/update.mjs <folder of busy-clawd>
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const source = process.argv[2]
if (source === undefined) { console.error('Which mod? node clawd/update.mjs <folder of busy-clawd>'); process.exit(2) }
const hooks = resolve(source, 'hooks').replaceAll('\\', '/')
const { version } = JSON.parse(readFileSync(resolve(source, '.claude-plugin/plugin.json'), 'utf8'))

/** What reads a file and says what is wrong with it. The bot needs no more than this. */
const READER = [
  `export { actFrom, hintsForAct, hintsForCli, isTeam, ownId, wearableFrom } from '${hooks}/format'`,
  `export { plain, readJson } from '${hooks}/json'`,
  `export { hangUp, hintsFor } from '${hooks}/tailor'`,
  `export { gather } from '${hooks}/teams'`,
]
/** And what draws him, for the page. */
const PAGE = [
  ...READER,
  `export * from '${hooks}/motion'`,
  `export { greet, isGreeting, press, step, typing } from '${hooks}/clicks'`,
  `export { deliver } from '${hooks}/post'`,
  `export { STILL_PAGE } from '${hooks}/nap'`,
  `export { CHEER, frame, JUMP } from '${hooks}/scenes'`,
  `export { TINY_HOPS } from '${hooks}/tiny'`,
  `export { stillPage, STILL_RED } from '${hooks}/trying'`,
  `export * from '${hooks}/pixels'`,
  `export { IDLES } from '${hooks}/idles'`,
  `export { nextArrival } from '${hooks}/arrivals'`,
  `export { CREWS } from '${hooks}/crews'`,
  `export { everyoneFrom, WARDROBE } from '${hooks}/wardrobe'`,
  `export { teach } from '${hooks}/puppet'`,
  `export * as Cells from '${hooks}/cells'`,
]
/** Claude Code itself isn't there. All that is needed of it here is that it can be asked for. */
const STUB = 'export const atom = (at, first) => ({ at, first })\nexport const read = async one => one.first\nexport const update = async () => undefined\n'

const work = mkdtempSync(join(tmpdir(), 'clawd-'))
const bundle = (name, lines, how) => {
  const [entry, stub, out] = [join(work, `${name}.ts`), join(work, 'stub.mjs'), join(here, name)]
  writeFileSync(entry, lines.join('\n')); writeFileSync(stub, STUB)
  execFileSync('npx', ['--yes', 'esbuild@0.28.2', `"${entry}"`, '--bundle', ...how, `"--alias:claude-code=${stub.replaceAll('\\', '/')}"`, '--target=es2022', '--charset=utf8', '--log-level=warning', '--legal-comments=none', '--pure:found', '--pure:atom', '--pure:keeper', '"--tsconfig-raw={}"', `"--outfile=${out}"`], { shell: true, stdio: ['ignore', 'ignore', 'inherit'] })
  const says = `// Made by update.mjs from busy-clawd ${version}: https://github.com/samyin999/busy-clawd\n`
  writeFileSync(out, says + readFileSync(out, 'utf8'))
  console.log(name, `${Math.round(readFileSync(out).length / 1024)} KB`)
}
bundle('reader.mjs', READER, ['--format=esm', '--minify-syntax', '--minify-whitespace'])
bundle('page.js', PAGE, ['--format=iife', '--global-name=Mod', '--minify'])
rmSync(work, { recursive: true })
// How a file is written is in what Claude reads when it makes one, so that part of it is a page here too, as it is.
const told = readFileSync(resolve(source, 'skills/make/SKILL.md'), 'utf8').replaceAll('\r\n', '\n')
const [from, to] = [told.indexOf('\n## Him\n'), told.indexOf('\n## Then\n')]
if (from < 0 || to < from) throw new Error('skills/make/SKILL.md has other headings now. Say here which part of it is about the files.')
writeFileSync(join(here, '../making/FORMAT.md'), `<!-- Made by clawd/update.mjs from busy-clawd ${version}. Change it there: skills/make/SKILL.md -->
# How a file is written

Each costume, team and animation is one small \`.json\` file, and only data. You don’t have to write one by hand: ask Claude Code for it. What makes a good one is in [STANDARDS.md](STANDARDS.md).

It goes into \`~/.claude/busy-clawd\`: \`costumes-desktop\` and \`animations-desktop\` for the app and VS Code, \`costumes-cli\` and \`animations-cli\` for a terminal. A folder with costumes in it is a collection.
${told.slice(from, to).trimEnd().replaceAll('The answer to your Write says', '`node tools/check.mjs` says')}
`)
console.log('FORMAT.md')
