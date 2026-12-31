// What a post is: one animation, one costume, a team, or a collection, which has any number of all three. The page and the bot both
// read a post with this, so what the page lets through the bot does too. `Mod` is Clawd's own code, which reads each file.
// A file only ever holds letters, colors and numbers: anything else in it is refused, and nothing in it is ever run.

/** How many costumes and how many animations there may be for one place, as that is how many of them Clawd looks at in a folder, and how long all of it may be. */
const [MOST_FILES, MOST_TEXT] = [100, 300_000]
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

/** Whether one file, as data, is an animation. */
export const isAct = data => Object.hasOwn(data, 'steps')
/** Whether it is a character: somebody else in the place of a mini, or in his. It is a costume to whoever keeps the files, but nobody wears it. */
export const isCharacter = data => Object.hasOwn(data, 'character')
/** Everybody in a team, as they are written in its file: by the name of a costume, or a thing for each slot. */
const membersOf = ({ team }) => [team.him, ...[team.minis].flat()].filter(one => one !== undefined)
/** The names of files that somebody in a team goes by. Something in a slot may be out of his wardrobe instead, and then there is no such file. */
const wornIn = team => membersOf(team).flatMap(one => (typeof one === 'string' ? [one] : Object.values(one))).map(one => one.trim().toLowerCase())
/** The same team, with each name changed by `to`. */
const renamed = (data, to) => {
  const one = member => (typeof member === 'string' ? to(member) : Object.fromEntries(Object.entries(member).map(([slot, name]) => [slot, to(name)])))
  const { him, minis } = data.team

  return { ...data, team: { ...data.team, him: one(him), minis: minis.map(one) } }
}
/**
 * Reads what there is for one place. `known` is what a single file is called for another place already: by the same name it is the same costume in both.
 * A collection may come as folders in a folder. In his wardrobe it is one folder, so that is what is made of it: a name that is in two of them gets
 * that of its folder before it, and the teams are told.
 */
const readPart = (Mod, place, files, known) => {
  const isAlone = files.length === 1, all = []
  for (const { name: file, text } of files) {
    const [base = '', folder = ''] = file.split(/[\\/]/).reverse().map(one => one.replace(/\.json$/i, '').trim().toLowerCase())
    const at = isAlone ? '' : `${Mod.plain(base)}: `
    // What a character does is written in steps as well.
    const found = /"(?:steps|when)"\s*:/.test(text) && !/"character"\s*:/.test(text) ? Mod.actFrom(text, place) : Mod.wearableFrom(text, place)
    if (found.wrong !== undefined) return { wrong: `${at}${found.wrong}` }
    const { is } = found, kind = isAct(is) ? 'animation' : Mod.isTeam(is) ? 'team' : 'costume'
    // A team knows its costumes by the names of their files, so those stay. One alone is called what is in it.
    const slug = isAlone ? known ?? (slugOf(is.name) || slugOf(base) || (kind === 'animation' ? 'animation' : 'costume')) : isSlug(base) ? base : slugOf(base)
    all.push({ at, base, folder, slug, kind, is, data: { ...Mod.readJson(text), name: is.name } })
  }
  for (const [some, called] of [[all.filter(({ kind }) => kind === 'animation'), 'animations'], [all.filter(({ kind }) => kind !== 'animation'), 'costumes']]) {
    if (some.length > MOST_FILES) return { wrong: `These are ${some.length} ${called}, and ${MOST_FILES} is the most in one post.` }
  }
  // Nothing knows an animation by its file, so in a collection it is called the same as by itself, and nobody has it twice.
  const others = new Set(all.filter(({ kind }) => kind !== 'animation').map(({ slug }) => slug)), acts = all.filter(({ kind }) => kind === 'animation')
  if (!isAlone) acts.forEach(one => { const slug = slugOf(one.is.name); if (isSlug(slug) && !others.has(slug) && acts.filter(({ is }) => slugOf(is.name) === slug).length === 1) one.slug = slug })
  const unnamed = all.find(({ slug }) => !isSlug(slug))
  if (unnamed) return { wrong: `${unnamed.at}each file in a team or a collection needs a short name with letters or digits, such as bee-queen.json` }
  const taken = new Map(all.map(({ slug }) => [slug, all.filter(one => one.slug === slug)]))
  for (const [slug, same] of taken) {
    if (same.length === 1) continue
    if (new Set(same.map(({ folder }) => folder)).size < same.length) return { wrong: `${same[0].at}there are two files with this name` }
    for (const one of same) {
      // A team that is only called “team” goes by its folder alone.
      const other = one.kind === 'team' && slug === 'team' && !taken.has(slugOf(one.folder)) ? slugOf(one.folder) : slugOf(`${one.folder}-${slug}`)
      if (!isSlug(other) || all.some(it => it !== one && it.slug === other)) return { wrong: `${one.at}there are two files with this name` }
      one.slug = other
    }
  }
  const made = Object.fromEntries(all.map(one => {
    if (one.kind !== 'team') return [one.slug, one.data]
    // Whoever is from another folder has that before the name.
    const to = name => { const [base, folder = one.folder] = name.trim().toLowerCase().split('/').reverse(); return all.find(it => it.kind === 'costume' && it.base === base && it.folder === folder)?.slug ?? name }

    return [one.slug, isAlone ? one.data : renamed(one.data, to)]
  }))
  const read = kind => all.filter(one => one.kind === kind), [teams, costumes] = ['team', 'costume'].map(read)
  if (acts.length < all.length) {
    const inPost = some => Object.fromEntries(some.map(({ slug }) => [Mod.ownId(slug, 'post'), Mod.wearableFrom(JSON.stringify(made[slug]), place).is]))
    Mod.hangUp(inPost(costumes))
    const { missing } = Mod.gather(inPost(teams))
    Mod.hangUp({}); Mod.gather({})
    if (missing.length > 0) return { wrong: `The team ${teams.length > 1 ? `“${teams.find(({ slug }) => Mod.ownId(slug, 'post') === missing[0].id)?.is.name}” ` : ''}isn’t complete: ${missing[0].says}. Add the file of that costume too.` }
  }
  const [team] = teams, worn = team ? wornIn(made[team.slug]) : []
  const kind = isAlone ? all[0].kind : teams.length === 1 && acts.length === 0 && costumes.every(({ slug }) => worn.includes(slug)) ? 'team' : 'collection'

  return { name: (team ?? all[0]).is.name, kind, made }
}
/** Reads `{ name, theme, files: [{ place, name, text }] }`. Gives back `{ is }`, or `{ wrong }` with a sentence that says what is. */
export const readPost = (Mod, { name = '', theme, files }) => {
  if (files.length === 0) return { wrong: 'There is nothing in it yet.' }
  if (files.reduce((sum, { text }) => sum + text.length, 0) > MOST_TEXT) return { wrong: 'All of it together is too long for one post.' }
  const places = Object.keys(PLACES).filter(place => files.some(one => (one.place ?? 'desktop') === place)), parts = {}
  for (const place of places) {
    const its = files.filter(one => (one.place ?? 'desktop') === place), first = parts[places[0]]
    const part = readPart(Mod, place, its, first && Object.keys(first.made).length === 1 ? Object.keys(first.made)[0] : undefined)
    if (part.wrong !== undefined) return { wrong: `${places.length > 1 ? `In what is for ${PLACES[place]}: ` : ''}${part.wrong}` }
    if (first && first.kind !== part.kind && ![first.kind, part.kind].includes('collection')) return { wrong: `For ${PLACES[places[0]]} this is ${first.kind === 'animation' ? 'an' : 'a'} ${first.kind}, and for ${PLACES[place]} ${part.kind === 'animation' ? 'an' : 'a'} ${part.kind}. Those are two posts.` }
    parts[place] = part
  }
  const { name: its, kind: first, made } = parts[places[0]], kind = places.some(place => parts[place].kind === 'collection') ? 'collection' : first

  return { is: { name: (Object.keys(made).length === 1 && kind !== 'collection' ? '' : Mod.plain(name)) || its, kind, places, ...(Object.hasOwn(THEMES, theme ?? '') && { theme }), files: Object.fromEntries(places.map(place => [place, parts[place].made])) } }
}
/**
 * What a collection is made of in one place, each like a post of its own: the teams with what they wear, then the other costumes, up to six at a time as
 * he and his minis can wear them, and the animations. Anything else is all there is to it.
 */
export const partsOf = (post, place = post.places[0]) => {
  const its = Object.entries(post.files[place] ?? {})
  if (post.kind !== 'collection') return [post]
  const part = (kind, some) => ({ ...post, kind, name: some[0][1].name, places: [place], files: { [place]: Object.fromEntries(some) } })
  const teams = its.filter(([, { team }]) => team !== undefined), costumes = its.filter(([, data]) => data.team === undefined && !isAct(data))
  const worn = new Set(teams.flatMap(([, data]) => wornIn(data))), others = costumes.filter(([slug, data]) => !worn.has(slug) && !isCharacter(data)), characters = costumes.filter(([slug, data]) => !worn.has(slug) && isCharacter(data))

  return [
    ...teams.map(team => part('team', [team, ...costumes.filter(([slug]) => wornIn(team[1]).includes(slug))])),
    ...Array.from({ length: Math.ceil(others.length / 6) }, (_, i) => part('costumes', others.slice(6 * i, 6 * i + 6))),
    // There are five places for a mini.
    ...Array.from({ length: Math.ceil(characters.length / 5) }, (_, i) => part('costumes', characters.slice(5 * i, 5 * i + 5))),
    ...its.filter(([, data]) => isAct(data)).map(one => part('animation', [one])),
  ]
}
/** All files of a post, one after another. */
export const entriesOf = ({ files }) => Object.entries(files).flatMap(([place, its]) => Object.entries(its).map(([slug, data]) => ({ place, slug, data })))
/** What makes two posts the same: what is drawn, whatever they are called. */
export const keyOf = is => JSON.stringify(entriesOf(is).map(({ place, data }) => [place, data]))

/** The most characters that busy-clawd reads in one file. */
const MOST_IN_FILE = 20_000
/** What somebody has on their disk: easy to read, unless he would find that too long. As it was read here, it fits without the spaces. */
export const toFile = data => { const text = `${JSON.stringify(data, null, 2)}\n`; return text.length > MOST_IN_FILE ? JSON.stringify(data) : text }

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

const shortly = (text, more) => text.slice(0, Math.max(6, 60 - more.length)).replace(/[- ]+$/, '') + more
const makerOf = ({ by }) => by.replace(/[^a-z\d-]/gi, '') || 'someone'
/**
 * The folder of a team or a collection. A collection goes by it in his wardrobe, so that is as near to its name as a folder may be. “Kim’s hats” says whose
 * they are already, unless “Kim” is only what somebody typed.
 */
export const folderOf = post => {
  const { name, kind, isShared = false } = post, who = makerOf(post), isMany = kind === 'collection'
  const words = (isMany ? name.normalize('NFKD').replace(/['’]s(?![\p{L}\d])|[\p{M}'’]/gu, '').replace(/[^a-z\d-]+/gi, ' ').replace(/^[ -]+/, '') : slugOf(name).replaceAll('-', ' ')).trim() || kind
  const isTheirs = isMany && !isShared && who.length > 2 && words.toLowerCase().startsWith(`${who.toLowerCase()} `)

  return shortly(words[0].toUpperCase() + words.slice(1), isTheirs ? '' : ` by ${who}`)
}
const isAlone = ({ kind }) => kind === 'costume' || kind === 'animation'
/**
 * Where it goes in somebody’s `busy-clawd` folder: `[{ place, slug, to }]`, a path without `.json` for each file. Who made it is in the
 * name, so that two of the same name don’t meet and nobody’s own files are written over. Only letters, digits, `-` and spaces.
 * A team or a collection is a folder with everything in it, and one thing alone goes into Yours. busy-clawd has looked there since 3.4.0.
 */
export const goesTo = post => entriesOf(post).map(({ place, slug, data }) => ({
  place,
  slug,
  to: `${isAlone(post) ? 'Yours' : folderOf(post)}/${isAct(data) ? 'animations' : 'costumes'}-${place}/${isAlone(post) ? shortly(slug, `-by-${makerOf(post).toLowerCase()}`) : slug}`,
}))
