// What a post is: one animation, or a costume, which may be several files if it is a team or a pack. The page and the bot both
// read a post with this, so what the page lets through the bot does too. `Mod` is Clawd's own code, which reads each file.
// A file only ever holds letters, colors and numbers: anything else in it is refused, and nothing in it is ever run.

const [MOST_FILES, MOST_TEXT] = [12, 60_000]
/** What a post can be about. Whoever posts it picks one, or none. */
export const THEMES = { games: 'Games', films: 'Films and TV', animals: 'Animals', food: 'Food', jobs: 'Jobs', fantasy: 'Fantasy', holidays: 'Holidays', silly: 'Silly' }
/**
 * Where he can be, by what the folders for it end in, and as the page says it: `costumes-desktop`, `costumes-cli`. What is for one place is never shown in
 * another, so a post has files of its own for each. Another place that Clawd learns to be in is one more here.
 */
export const PLACES = { desktop: 'desktop', cli: 'cli' }
/** What the makers of a game ask to be said beside their characters, by the label that puts it on a post. */
export const NOTES = { supercell: { says: 'This material is unofficial and is not endorsed by Supercell. For more information see', link: 'Supercell’s Fan Content Policy', at: 'https://supercell.com/en/fan-content-policy/' } }
/** A name for a file: small letters, digits and `-`. It ends up in links and in a command, so nothing else may be in it. */
export const isSlug = text => /^[a-z\d](?:[a-z\d-]{0,38}[a-z\d])?$/.test(text)
export const slugOf = text => text.normalize('NFKD').replace(/[\p{M}'’]/gu, '').toLowerCase().replace(/[^a-z\d]+/g, '-').replace(/^-+/, '').slice(0, 40).replace(/-+$/, '')

/** Reads what there is for one place. `known` is what a single file is called for another place already: by the same name it is the same costume in both. */
const readPart = (Mod, place, files, known) => {
  const isAlone = files.length === 1
  if (files.length > MOST_FILES) return { wrong: `These are ${files.length} files, and ${MOST_FILES} is the most in one post.` }
  const made = {}, teams = {}, costumes = {}
  let acts = 0
  for (const { name: file, text } of files) {
    const base = file.replace(/^.*[\\/]/, '').replace(/\.json$/i, '').trim().toLowerCase()
    const at = isAlone ? '' : `${Mod.plain(base)}: `
    const found = /"(?:steps|when)"\s*:/.test(text) ? Mod.actFrom(text, place) : Mod.wearableFrom(text, place)
    if (found.wrong !== undefined) return { wrong: `${at}${found.wrong}` }
    const { is } = found, isAct = Object.hasOwn(is, 'steps')
    // The files of a team go by their names, so those have to stay as they are. One alone is called what is in it.
    const slug = isAlone ? known ?? (slugOf(is.name) || slugOf(base) || (isAct ? 'animation' : 'costume')) : base
    if (!isSlug(slug)) return { wrong: `${at}a file in a team or a pack needs a short name of small letters, digits and “-”, such as bee-queen.json` }
    if (Object.hasOwn(made, slug)) return { wrong: `${at}there are two files with this name` }
    made[slug] = { ...Mod.readJson(text), name: is.name }
    if (isAct) acts += 1
    else (Mod.isTeam(is) ? teams : costumes)[slug] = is
  }
  if (acts > 0 && !isAlone) return { wrong: 'An animation is posted by itself, one at a time. Costumes are too, unless they are a team or a pack.' }
  if (acts === 0) {
    const inPack = all => Object.fromEntries(Object.entries(all).map(([slug, one]) => [Mod.ownId(slug, 'post'), one]))
    Mod.hangUp(inPack(costumes))
    const { missing } = Mod.gather(inPack(teams))
    Mod.hangUp({}); Mod.gather({})
    if (missing.length > 0) return { wrong: `The team isn’t complete: ${missing[0].says}. Add the file of that costume too.` }
  }
  const [team] = Object.values(teams)

  return { name: (team ?? Object.values(made)[0]).name, kind: acts > 0 ? 'animation' : team ? 'team' : isAlone ? 'costume' : 'pack', made }
}
/** Reads `{ name, theme, files: [{ place, name, text }] }`. Gives back `{ is }`, or `{ wrong }` with a sentence that says what is. */
export const readPost = (Mod, { name = '', theme, files }) => {
  if (files.length === 0) return { wrong: 'There is nothing in it yet.' }
  if (files.reduce((sum, { text }) => sum + text.length, 0) > MOST_TEXT) return { wrong: 'All of it together is too long for one post.' }
  const places = Object.keys(PLACES).filter(place => files.some(one => (one.place ?? 'desktop') === place)), parts = {}
  for (const place of places) {
    const its = files.filter(one => (one.place ?? 'desktop') === place), first = parts[places[0]]
    const part = readPart(Mod, place, its, first && Object.keys(first.made)[0])
    if (part.wrong !== undefined) return { wrong: `${places.length > 1 ? `In what is for ${PLACES[place]}: ` : ''}${part.wrong}` }
    if (first && first.kind !== part.kind) return { wrong: `For ${PLACES[places[0]]} this is ${first.kind === 'animation' ? 'an' : 'a'} ${first.kind}, and for ${PLACES[place]} ${part.kind === 'animation' ? 'an' : 'a'} ${part.kind}. Those are two posts.` }
    parts[place] = part
  }
  const { name: its, kind, made } = parts[places[0]]

  return { is: { name: (Object.keys(made).length === 1 ? '' : Mod.plain(name)) || its, kind, places, ...(Object.hasOwn(THEMES, theme ?? '') && { theme }), files: Object.fromEntries(places.map(place => [place, parts[place].made])) } }
}
/** All files of a post, one after another. */
export const entriesOf = ({ files }) => Object.entries(files).flatMap(([place, its]) => Object.entries(its).map(([slug, data]) => ({ place, slug, data })))
/** What makes two posts the same: what is drawn, whatever they are called. */
export const keyOf = is => JSON.stringify(entriesOf(is).map(({ place, data }) => [place, data]))

/** A post in as few letters as there can be, which is what goes into the link to GitHub and comes back in the issue. */
export const MARK = 'clawd1.'
export const toPack = ({ name, theme, files }) => JSON.stringify({ name, theme, files })
export const fromPack = text => {
  let all
  try { all = JSON.parse(text) } catch { return undefined }
  const { name, theme, files } = Object(all)
  const isMap = one => typeof one === 'object' && one !== null && !Array.isArray(one)
  if (!isMap(files) || !Object.entries(files).every(([place, its]) => Object.hasOwn(PLACES, place) && isMap(its))) return undefined

  return { name: typeof name === 'string' ? name : '', ...(typeof theme === 'string' && { theme }), files: entriesOf({ files }).map(({ place, slug, data }) => ({ place, name: slug, text: JSON.stringify(data) })) }
}

/**
 * Where it goes in somebody’s `busy-clawd` folder: `[{ place, slug, to }]`, a path without `.json` for each file. Who made it is in the
 * name, so that two of the same name don’t meet and nobody’s own files are written over. Only letters, digits, `-` and spaces.
 */
export const goesTo = ({ name, kind, files, by }) => {
  const who = by.replace(/[^a-z\d-]/gi, '') || 'someone'
  const short = (text, more) => text.slice(0, Math.max(6, 60 - more.length)).replace(/[- ]+$/, '') + more
  const words = (slugOf(name) || 'pack').replaceAll('-', ' ')
  const pack = short(words[0].toUpperCase() + words.slice(1), ` by ${who}`)

  return entriesOf({ files }).map(({ place, slug }) => ({
    place,
    slug,
    to: `${kind === 'animation' ? 'animations' : 'costumes'}-${place}/${kind === 'animation' || kind === 'costume' ? short(slug, `-by-${who.toLowerCase()}`) : `${pack}/${slug}`}`,
  }))
}
