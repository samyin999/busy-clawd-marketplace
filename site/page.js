const $ = id => document.getElementById(id)
const { repo: REPO, support: SUPPORT, hearts: HEARTS = '', share: SHARE = '' } = JSON.parse($('about').textContent)
const GITHUB = `https://github.com/${REPO}`
/** Puts these in it, and leaves out what isn’t there. */
const fill = (el, ...inside) => { el.replaceChildren(...inside.filter(one => one !== undefined && one !== null && one !== false)); return el }
/** Makes an element. Whatever people wrote only ever gets in as text. */
const make = (tag, props = {}, ...inside) => {
  const { data = {}, style = {}, ...others } = props
  const el = Object.assign(document.createElement(tag), others)
  Object.assign(el.dataset, data)
  Object.entries(style).forEach(([key, value]) => el.style.setProperty(key, value))
  return fill(el, ...inside)
}

// ---- What there is ----
let posts = []
const draftOf = { post: undefined }
const everyPost = () => [...posts, ...(draftOf.post ? [draftOf.post] : [])]
/** The name a file of a post goes by here. */
const idOf = (post, slug, place) => (post.kind === 'animation' ? Mod.ownId(`${place} ${post.n}-${slug}`) : Mod.ownId(slug, `${place} ${post.n}`))
/** What is worn, as it is in that place, by its name here. */
let costumes = {}
/** The little top hat of the one on the search box, on the side of his head, where his Santa hat goes. */
const TOP_HAT = Mod.ownId('top-hat', 'page')
const topHat = Mod.wearableFrom(JSON.stringify({
  name: 'Little top hat',
  colors: { 1: '#4d485b', 2: '#7d758d' },
  hat: { down: 1, picture: ['.............111111111..', '.............121111111..', '.............121111111..', '.............121111111..', '.............111111111..', '.............rrrrrrrrr..', '.............rrrrrrrrr..', '...........1111111111111', '...........1111111111111'] },
})).is
/** Hangs all of it in his wardrobe, and has him learn all animations, the way he does with the files in somebody’s folder. */
const hang = () => {
  const [teams, acts] = [{}, {}]
  costumes = { [TOP_HAT]: topHat }
  everyPost().forEach(post => entriesOf(post).forEach(({ place, slug, data }) => {
    const isAct = post.kind === 'animation', { is } = (isAct ? Mod.actFrom : Mod.wearableFrom)(JSON.stringify(data), place)
    if (is) (isAct ? acts : Mod.isTeam(is) ? teams : costumes)[idOf(post, slug, place)] = is
  }))
  Mod.hangUp(costumes); Mod.gather(teams); Mod.teach(acts, true)
}
const lookOf = (post, slug, place) => { const id = idOf(post, slug, place); if (costumes[id]?.cap) return { hat: id }; return Object.fromEntries(['hat', 'clothes', 'accessory'].filter(slot => costumes[id]?.[slot] !== undefined).map(slot => [slot, id])) }
const wearsOf = (post, place) => {
  const its = post.files[place], slugs = Object.keys(its), team = slugs.find(slug => its[slug].team !== undefined)
  if (team !== undefined) return Mod.CREWS[idOf(post, team, place)]
  const [him, ...others] = slugs.map(slug => lookOf(post, slug, place))
  return { him, minis: Array.from({ length: 5 }, (_, i) => others[i % others.length] ?? {}) }
}
/** What there is in the first place it is for, which is the app if it is for that. */
const mainOf = post => Object.values(post.files[post.places[0]])
const minisOf = post => (post.kind === 'team' ? 5 : post.kind === 'pack' ? Math.min(5, mainOf(post).length - 1) : 0)
/** The laptop that stands beside him: he taps on it, and all he has on can be seen. */
const BESIDE = 0
/** How many frames he only stands there before an animation begins again, and after how many of those it does: about half a second in all. */
const [REST, BEFORE] = [14, 4]
/** From when to when there is something to see of one: whoever drew it may have him stand there for a while at either end. */
const lively = (which, lasts) => {
  const at = t => String(Mod.frame('idle', 0, 0, undefined, undefined, 0, { which, t }))
  let [from, to] = [0, lasts]
  while (from + 1 < to && at(from + 1) === at(0)) from += 1
  while (to - 1 > from && at(to - 1) === at(lasts)) to -= 1
  return { from, to }
}
const storyOf = (post, place = post.places[0]) => {
  const [[slug, data]] = Object.entries(post.files[place])
  if (post.kind !== 'animation') {
    const minis = minisOf(post)
    return { room: minis, wears: wearsOf(post, place), from: { act: minis > 0 ? 'reply' : 'idle', computer: BESIDE, helpers: Array.from({ length: minis }, (_, i) => i) }, still: 60, ...(minis === 0 && { loop: 420, on: { 170: c => c.tell({ act: 'reply', computer: BESIDE }), 320: c => c.tell({ act: 'idle' }) } }) }
  }
  const id = idOf(post, slug, place)
  if (data.when === 'finished') {
    const { lasts = 20, still = 0.5 } = Mod.CHEER.turns.find(one => one.id === id) ?? {}
    return { from: { act: 'reply', computer: BESIDE }, ticks: () => ({ [`${Mod.CHEER.id}/*`]: false, [`${Mod.CHEER.id}/${id}`]: true }), loop: 90 + REST + lasts * 3, on: { 0: c => c.tell({ act: 'reply' }), 45: c => c.tell({ act: 'done' }) }, still: 60 + Math.round(still * 3) }
  }
  const which = Mod.IDLES.findIndex(one => one.id === id), { lasts = 60, still = 30 } = Mod.IDLES[which] ?? {}, { from, to } = lively(which, lasts)
  // The next begins whether or not he was quite done: by then he only stood there.
  return { from: { act: 'idle' }, loop: (to - from) * 3 + REST, on: { [BEFORE]: c => { c.live.idle = { which, t: from, free: 0 } } }, still: BEFORE + Math.max(0, Math.round((still - from) * 3)) }
}

// ---- The pictures ----
const players = new Map(), seen = new Set()
const calm = matchMedia('(prefers-reduced-motion: reduce)')
let isPaused = calm.matches, last, running = false
const go = now => {
  if (seen.size === 0 || document.hidden || isPaused) return void (running = false)
  requestAnimationFrame(go)
  // After a break he goes on from where he was, rather than catching up.
  if (last === undefined || now - last > 250) last = now - Mod.FRAME_MS
  let frames = 0
  while (now - last >= Mod.FRAME_MS && frames < 3) { last += Mod.FRAME_MS; frames += 1 }
  if (frames > 0) seen.forEach(canvas => { const one = players.get(canvas); let isNew = false; for (let i = 0; i < frames; i++) isNew = one.step() || isNew; if (isNew) one.draw() })
}
const start = () => { if (!running && !isPaused && !document.hidden && seen.size > 0) { running = true; last = undefined; requestAnimationFrame(go) } }
const inView = new IntersectionObserver(all => {
  all.forEach(({ target, isIntersecting }) => {
    if (!isIntersecting || !players.has(target)) return void seen.delete(target)
    seen.add(target)
    if (isPaused) players.get(target).hold(); else players.get(target).draw()
  })
  start()
}, { rootMargin: '40px' })
const play = (canvas, story, style) => { players.set(canvas, new Player(canvas, story, style)); const { width, height } = sizeOf(canvas); Object.assign(canvas.style, { width, height }); inView.observe(canvas); return canvas }
const stop = root => root.querySelectorAll('canvas').forEach(canvas => { inView.unobserve(canvas); seen.delete(canvas); players.delete(canvas) })
/** He gets his size only where he is on the page, so this is for once he is there. */
const stage = (post, most, place = post.places[0], story = storyOf(post, place)) => {
  const canvas = make('canvas', { role: 'img', ariaLabel: `Clawd: ${post.name}`, data: { ...(most && { most }) }, style: { '--w': Mod.WIDTH + (story.room ?? 0) * Mod.HELPER_WIDTH } })
  return { el: make('div', { className: 'stage' }, make('div', {}, canvas)), begin: () => play(canvas, story, STYLES[place]) }
}
/** What he is made of there: nearly every terminal has these characters. */
const STYLES = { desktop: undefined, cli: 'quarters' }
/** Which place somebody last looked at each post in. */
const looksAt = new Map()
/** Which of them the list is for: with none, for all. */
let side = ''
const placeOf = post => looksAt.get(post.n) ?? (post.places.includes(side) ? side : post.places[0])
/** Says where it is for. With more than one, a click on another shows how it is there. */
const placesFor = (post, change) => {
  if (post.places.length === 1) return make('span', { className: 'places' }, PLACES[post.places[0]])
  const buttons = post.places.map(place => {
    const one = make('button', { type: 'button', title: `See it in ${place === 'cli' ? 'a terminal' : 'the app and VS Code'}`, ariaPressed: String(place === placeOf(post)) }, PLACES[place])
    one.addEventListener('click', () => { looksAt.set(post.n, place); buttons.forEach(other => { other.ariaPressed = String(other === one) }); change(place) })
    return one
  })
  return make('span', { className: 'places', role: 'group', ariaLabel: 'Where it is shown' }, ...buttons.flatMap((one, i) => (i === 0 ? [one] : ['/', one])))
}
/** A picture that can be changed for that of another place. */
const holder = (post, most) => {
  const box = make('div', {}), put = () => { stop(box); const { el, begin } = stage(post, most, placeOf(post)); fill(box, el); return begin }
  let begin = put()
  return { box, begin: () => begin(), change: () => { begin = put(); begin() } }
}
document.addEventListener('visibilitychange', start)
addEventListener('resize', () => seen.forEach(canvas => players.get(canvas).draw()))
const setPaused = is => {
  isPaused = is
  $('pause').title = $('pause').lastElementChild.textContent = is ? 'Play the pictures' : 'Pause the pictures'
  $('pause').querySelector('path').setAttribute('d', is ? 'M3 1l9 6-9 6z' : 'M2 1h4v12H2zM8 1h4v12H8z')
  seen.forEach(canvas => { const one = players.get(canvas); if (is) one.hold(); else one.reset() })
  start()
}
$('pause').addEventListener('click', () => setPaused(!isPaused))
calm.addEventListener('change', () => setPaused(calm.matches))

// ---- Words ----
const KINDS = { animation: 'Animation', costume: 'Costume', team: 'Team', pack: 'Pack' }
const kindOf = post => {
  const [data] = mainOf(post)
  if (post.kind === 'animation') return data.when === 'finished' ? 'When Claude is done' : 'While he waits'
  if (post.kind === 'costume') return [data.hat && 'Hat', data.clothes && 'clothes', data.accessory && 'accessory'].filter(Boolean).join(', ').replace(/^./, one => one.toUpperCase())
  return post.kind === 'team' ? 'Clawd and his minis' : `${mainOf(post).length} costumes`
}
const link = (href, text, props = {}) => make('a', { href, target: '_blank', rel: 'noopener', ...props }, text)
/** A heart out of as few pixels as he is: an outline, and full while one points at it. */
const HEART = { line: ['.oo...oo.', 'o..o.o..o', 'o...o...o', 'o.......o', '.o.....o.', '..o...o..', '...o.o...', '....o....'], full: ['.oo...oo.', 'oooo.oooo', 'ooooooooo', 'ooooooooo', '.ooooooo.', '..ooooo..', '...ooo...', '....o....'] }
const heart = kind => {
  const at = 'http://www.w3.org/2000/svg', svg = document.createElementNS(at, 'svg'), path = document.createElementNS(at, 'path')
  svg.setAttribute('viewBox', '0 0 9 8'); svg.setAttribute('class', kind); svg.setAttribute('aria-hidden', 'true')
  path.setAttribute('d', HEART[kind].flatMap((row, y) => [...row.matchAll(/o+/g)].map(({ 0: run, index }) => `M${index} ${y}h${run.length}v1h-${run.length}z`)).join(''))
  svg.append(path)
  return svg
}

// ---- Hearts: one click, and no account. They are counted by what is in the folder `hearts`; a 👍 on GitHub counts as well. ----
const keep = (key, value) => { try { if (value === undefined) return localStorage.getItem(`busy-clawd ${key}`); localStorage.setItem(`busy-clawd ${key}`, value) } catch { /* Then it is only for as long as the page is open. */ } }
/** A random word, so that a browser gives one heart for a post and can take it back. It says nothing about whose it is. */
const WHO = keep('who') ?? Array.from(crypto.getRandomValues(new Uint8Array(12)), one => one.toString(16).padStart(2, '0')).join(''); keep('who', WHO)
const mine = new Set((keep('hearts') ?? '').split(' ').filter(Boolean).map(Number))
let counted = {}
/** The posts something is on its way for, and those that were clicked at all. */
const going = new Set(), touched = new Set()
const likesOf = post => post.likes + (counted[post.n] ?? 0)
const drawHeart = (el, post) => {
  const n = likesOf(post)
  el.ariaPressed = String(mine.has(post.n)); el.ariaLabel = `Like ${post.name}, ${n} ${n === 1 ? 'like' : 'likes'}`; el.title = mine.has(post.n) ? 'You like it' : 'Like it'
  el.querySelector('span').textContent = n
}
/** One post may have two: on its card, and in what is open. */
const drawHearts = post => document.querySelectorAll(`[data-heart="${post.n}"]`).forEach(el => drawHeart(el, post))
const setMine = (post, on) => { if (on === mine.has(post.n)) return; mine[on ? 'add' : 'delete'](post.n); counted[post.n] = Math.max(0, (counted[post.n] ?? 0) + (on ? 1 : -1)); keep('hearts', [...mine].join(' ')) }
const send = async post => {
  if (going.has(post.n)) return
  const on = mine.has(post.n)
  going.add(post.n)
  let n
  try { const got = await fetch(HEARTS, { method: 'POST', body: JSON.stringify({ post: post.n, who: WHO, on }), signal: AbortSignal.timeout(8000) }); if (got.ok) ({ n } = await got.json()) } catch { /* It didn’t get there. */ }
  going.delete(post.n)
  // Clicked once more meanwhile: that is what counts, so it is sent as well.
  if (mine.has(post.n) !== on) return send(post)
  if (n === undefined) { setMine(post, !on); $('missed').showPopover(); setTimeout(() => $('missed').hidePopover(), 4000) } else counted[post.n] = n
  drawHearts(post)
}
/** Whoever is that broke has no likes either. */
const likes = post => {
  if (post.asks || HEARTS === '') return false
  const one = make('button', { type: 'button', className: 'like', data: { heart: post.n } }, heart('line'), heart('full'), make('span'))
  one.addEventListener('click', () => { touched.add(post.n); setMine(post, !mine.has(post.n)); one.classList.toggle('is-new', mine.has(post.n)); drawHearts(post); if (HEARTS !== 'here') void send(post) })
  drawHeart(one, post)
  return one
}

// ---- The list ----
const PER_PAGE = 48
let shown = PER_PAGE, tab = 'all'
const plainOf = text => text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '')
const card = post => {
  const { box, begin, change } = holder(post)
  const open = `#${post.n}`
  // It only opens the one: what comes and where it goes is said there, beside the button that has it come.
  const get = make('a', { href: open, className: `get${post.asks ? ' main' : ''}` }, post.asks ? 'Support me!' : 'Download')
  const one = make('article', { className: `entry card${minisOf(post) > 0 ? ' wide' : ''}` },
    make('a', { href: open, className: 'pic', tabIndex: -1, ariaHidden: 'true' }, box),
    make('h3', {}, make('a', { href: open }, post.name)),
    make('div', { className: 'about' }, make('p', { className: 'fine' }, `${kindOf(post)} · by ${post.by}`), placesFor(post, change)),
    make('div', { className: 'does' }, get, likes(post)))
  return { one, begin }
}
/** What a costume is by itself: one with more than one part is an outfit. */
const only = part => post => post.kind === 'costume' && ['hat', 'clothes', 'accessory'].filter(one => mainOf(post)[0][one] !== undefined).join() === part
const isAct = when => post => post.kind === 'animation' && mainOf(post)[0].when === when
const LISTS = [
  { id: 'all', title: 'Everything', is: () => true },
  { id: 'animations', title: 'Animations', is: post => post.kind === 'animation' },
  { id: 'idles', title: 'While he waits', is: isAct('waiting'), of: 'animations' },
  { id: 'celebrations', title: 'When Claude is done', is: isAct('finished'), of: 'animations' },
  { id: 'costumes', title: 'Costumes', is: post => post.kind !== 'animation' },
  { id: 'teams', title: 'Teams', is: post => post.kind === 'team', of: 'costumes' },
  { id: 'packs', title: 'Packs', is: post => post.kind === 'pack', of: 'costumes' },
  { id: 'outfits', title: 'Outfits', is: post => post.kind === 'costume' && !['hat', 'clothes', 'accessory'].some(part => only(part)(post)), of: 'costumes' },
  { id: 'hats', title: 'Hats', is: only('hat'), of: 'costumes' },
  { id: 'clothes', title: 'Clothes', is: only('clothes'), of: 'costumes' },
  { id: 'accessories', title: 'Accessories', is: only('accessory'), of: 'costumes' },
]
const TABS = Object.fromEntries(LISTS.map(one => [one.id, one]))
/** Only the lists and the themes that have something in them. */
const lay = () => {
  const some = LISTS.filter(({ is, of }) => of === undefined || posts.some(is))
  $('pause').before(...some.map(({ id, title, of }) => make('a', { href: `#${id}`, className: of ? 'sub' : '', data: { tab: id } }, make('span', {}, title), make('small'))))
  $('theme').append(...Object.entries(THEMES).filter(([id]) => posts.some(({ theme }) => theme === id)).map(([value, title]) => make('option', { value }, title.toLowerCase())))
}
const list = () => {
  const words = plainOf($('q').value).split(/\s+/).filter(Boolean)
  const hits = posts.filter(post => { const text = plainOf(`${post.name} ${post.by} ${KINDS[post.kind]} ${kindOf(post)} ${THEMES[post.theme] ?? ''} ${post.places.join(' ')} ${mainOf(post).map(({ name }) => name).join(' ')}`); return words.every(word => text.includes(word)) })
  const theme = $('theme').value, fits = hits.filter(post => theme === '' || post.theme === theme), ofTheme = fits.filter(post => side === '' || post.places.includes(side))
  const isLiked = $('sort').value === 'likes'
  // The one that asks for support comes first, however they are sorted, and then what is featured.
  const rank = ({ isFirst = false, asks = false }) => 2 * asks + isFirst
  ofTheme.sort((one, other) => rank(other) - rank(one) || (isLiked ? likesOf(other) - likesOf(one) : 0) || Date.parse(other.at) - Date.parse(one.at) || other.n - one.n)
  // The group that is in use. Where there is little room only that one shows what is in it, and otherwise also all of them for everything.
  const open = TABS[tab].of ?? tab
  document.querySelector('.row').dataset.open = open
  document.querySelectorAll('[data-tab]').forEach(el => { const { id, is, of } = TABS[el.dataset.tab]; el.querySelector('small').textContent = ofTheme.filter(is).length; el.setAttribute('aria-current', id === tab); el.classList.toggle('is-open', of === open); el.classList.toggle('is-in', id === open) })
  const here = ofTheme.filter(TABS[tab].is)
  stop($('list'))
  const cards = here.slice(0, shown).map(card)
  $('list').replaceChildren(...cards.map(({ one }) => one))
  cards.forEach(({ begin }) => begin())
  $('more').hidden = here.length <= shown
  $('none').hidden = here.length > 0
  $('none').textContent = posts.length === 0 ? 'Nothing here yet. Post the first one!' : fits.some(TABS[tab].is) ? `Nothing for ${PLACES[side]} fits that, but something for ${Object.keys(PLACES).filter(place => place !== side).map(place => PLACES[place]).join()} does.` : 'Nothing here fits that.'
}

// ---- One of them ----
const dialog = $('one')
const copy = async (text, button, says = 'Copied! Paste it into Claude Code') => {
  try { await navigator.clipboard.writeText(text) } catch {
    const box = make('textarea', { value: text }); button.after(box); box.select(); document.execCommand('copy'); box.remove()
  }
  const was = button.textContent
  button.textContent = says
  setTimeout(() => { button.textContent = was }, 4000)
}
/** What Claude is asked to do: only names made of plain letters are in it, never what somebody called their costume. */
const commandFor = post => {
  const at = '${CLAUDE_CONFIG_DIR:-$HOME/.claude}/busy-clawd', from = new URL(`get/${post.n}/`, location.protocol === 'file:' ? $('home').href : location.href.replace(/[?#].*$/, '')).href
  const what = post.places.map(place => {
    const its = goesTo(post).filter(one => one.place === place), [{ slug, to }] = its
    return its.length === 1 ? `-o "${at}/${to}.json" "${from}${place}/${slug}.json"` : `-o "${at}/${to.slice(0, to.lastIndexOf('/'))}/#1.json" "${from}${place}/{${its.map(one => one.slug).join(',')}}.json"`
  }).join(' ')
  return `Please run this command. It downloads ${post.kind === 'animation' ? 'an animation' : 'a costume'} for busy-clawd from its marketplace into its folder:\n\ncurl -fsSL --create-dirs ${what}`
}
const pretty = data => `${JSON.stringify(data, null, 2)}\n`
const download = (name, bytes, type) => { const a = make('a', { href: URL.createObjectURL(new Blob([bytes], { type })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) }
const save = post => {
  const all = goesTo(post), [{ place, slug, to }] = all, [, called] = to.split('/')
  if (all.length === 1) return download(`${called}.json`, pretty(post.files[place][slug]), 'application/json')
  // With the folders in it that he looks into, so that it only has to be unzipped.
  download(`${called}.zip`, zip(all.map(one => ({ name: `${one.to}.json`, text: pretty(post.files[one.place][one.slug]) }))), 'application/zip')
}
const getIt = post => {
  const saves = make('button', { type: 'button', className: 'main' }, 'Download'), copies = make('button', { type: 'button' }, 'Copy for Claude')
  saves.addEventListener('click', () => save(post))
  copies.addEventListener('click', () => copy(commandFor(post), copies))
  const all = goesTo(post)
  return make('div', { className: 'getting' }, make('div', { className: 'buttons' }, saves, copies),
    make('p', { className: 'fine' }, all.length > 1 ? 'Unzip into ' : 'Goes in ', make('code', {}, `~/.claude/busy-clawd${all.length > 1 ? '' : `/${all[0].to.split('/')[0]}`}`)))
}
/** Looks like a shop, and isn’t one: whoever says yes has it, and nothing is ever asked or checked. */
const jar = post => {
  const yes = make('button', { type: 'button' }, 'Yup, you have my support')
  const box = make('div', { className: 'getting' }, make('p', {}, make('b', {}, 'Support me to get this one.')),
    make('div', { className: 'buttons' }, link(SUPPORT.url, `Support me on ${SUPPORT.name}`, { className: 'main' }), yes),
    make('p', { className: 'fine' }, 'Enjoying Busy-Clawd counts as support. He is free for everyone, and so is this.'))
  yes.addEventListener('click', () => { save(post); const got = getIt(post); box.replaceChildren(make('p', {}, make('b', {}, 'Thank you!'), ' That was all it took.'), got); got.querySelector('button').focus() })
  return box
}
const show = post => {
  stop(dialog)
  const { box, begin, change } = holder(post, 4)
  const names = mainOf(post).filter(({ team }) => !team).map(({ name }) => name)
  fill($('one-in'), box, make('div', { className: 'about' }, make('h2', {}, post.name), placesFor(post, change)),
    make('p', { className: 'fine' }, `${kindOf(post)} · by `, post.isShared ? post.by : link(`https://github.com/${encodeURIComponent(post.by)}`, post.by), ` · ${new Date(post.at).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' })}`),
    names.length > 1 && make('p', { className: 'fine' }, `In it: ${names.join(', ')}.`),
    post.asks ? jar(post) : getIt(post),
    post.note && make('p', { className: 'fine' }, `${NOTES[post.note].says} `, link(NOTES[post.note].at, NOTES[post.note].link), '.'),
    make('p', { className: 'last' }, likes(post), link(`${GITHUB}/issues/new?template=report.yml&title=${encodeURIComponent(`Report: ${post.n}`)}&which=${post.n}`, 'Report')))
  if (!dialog.open) dialog.showModal()
  begin()
}

// ---- Posting one ----
/** Where somebody sees at once whether it holds up: on a light and a dark screen, at work and asleep, when he lets go of what he holds. */
const NOW = new Date(2027, 0, 13, 13, 5).getTime(), HOUR = 3_600_000
const trials = (post, place) => {
  const { wears } = storyOf(post, place)
  const all = post.kind === 'animation' ? [['On a light screen', 'light'], ['On a dark screen', 'dark']] : [
    ['On a light screen', 'light', { wears, from: { act: 'idle' }, still: 60 }],
    ['On a dark screen', 'dark', { wears, from: { act: 'idle' }, still: 60 }],
    ['At his computer', '', { wears, from: { act: 'reply', computer: BESIDE }, still: 60 }],
    ['Asleep', '', { wears, time: NOW, from: { act: 'reply', computer: 2 }, loop: 420, on: { 0: c => c.tell({ act: 'reply', spent: undefined }), 40: c => c.tell({ act: 'spent', task: 'reply', computer: 2, spent: { how: 'slump', isAtDesk: true, from: NOW - 2 * HOUR, until: NOW + 3 * HOUR } }) }, still: 160 }],
  ]
  const made = all.map(([says, how, story]) => ({ ...stage(post, 2, place, story), says, how }))
  return { el: make('div', { className: 'trials' }, ...made.map(({ el, says, how }) => make('figure', { className: how }, el, make('figcaption', { className: 'fine' }, says)))), begin: () => made.forEach(({ begin }) => begin()) }
}
const poster = $('post'), drop = $('drop')
/** Sends a form to where things are shared, and has its answer. A preview only shows how it goes. */
const sendTo = async form => {
  if (SHARE === 'here') return { ok: true, name: form.get('name'), code: 'only-apreview', says: 'This is only a preview, so nothing was sent.' }
  try { return await (await fetch(SHARE, { method: 'POST', body: form, signal: AbortSignal.timeout(20_000) })).json() } catch { return { ok: false, says: 'That didn’t get through. Try again in a moment.' } }
}
const formOf = fields => { const form = new FormData(); fields.forEach(field => form.append(...field)); return form }
/** What somebody’s own Claude is asked to do. Only the files that are meant are sent, and it says so. */
const PROMPT = `Please share my busy-clawd costume or animation on the busy-clawd marketplace, ${$('home').href}. What I want to share is at the end.

1. Find its .json file in ~/.claude/busy-clawd. A folder in there that ends in -cli is for a terminal (cli), and the others are for the app (desktop). If I mean a team, it is a folder of its own, and all the files in it belong together. Leave out Basic and Extra, which came with busy-clawd. If it isn't clear which one I mean, show me what is there and ask.
2. If I didn't say which name to put on it, ask me. It is shown on the page, and "someone" is fine too.
3. Send that file and nothing else, in a field called desktop or cli. In Windows PowerShell it is curl.exe:

   curl -sS --form-string "by=NAME" -F "desktop=@FILE.json" ${/^https?:/.test(SHARE) ? SHARE : 'https://ADDRESS/'}

   For a team, add another -F for each of its files, all in one command. Two things that don't belong together are two commands.
4. The answer is JSON. With "ok": true, tell me what "says" says, and the code that takes it down again. Otherwise tell me what is wrong, and offer to fix it.

What I want to share: `
const pack64 = async text => {
  const bytes = new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())
  return btoa(Array.from(bytes, one => String.fromCharCode(one)).join('')).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}
/** The files there are for each place, and the place that the next ones are for. */
const given = Object.fromEntries(Object.keys(PLACES).map(place => [place, []]))
let adds = 'desktop'
/** What somebody has filled in already, which stays as the form is made again with a file for another place. */
let filled = {}
/** The name somebody puts on theirs, also on the next one. */
let signs = '', isSigning = false
const NO_GITHUB = 'Share it without GitHub'
const allGiven = () => Object.entries(given).flatMap(([place, its]) => its.map(one => ({ ...one, place })))
const give = (place, its) => { given[place] = its; if (allGiven().length === its.length) filled = {} }
/** Which place is being added to, and what there is already. */
const mark = () => {
  fill($('for'), ...Object.entries(PLACES).flatMap(([place, called], i) => {
    const one = make('button', { type: 'button', ariaPressed: String(place === adds) }, called)
    one.addEventListener('click', () => { adds = place; looksAt.set('draft', place); check(); $('for').children[i].focus() })
    return i === 0 ? [one] : ['/', one]
  }))
  fill($('has'), ...Object.entries(given).filter(([, its]) => its.length > 0).map(([place, its]) => {
    const out = make('button', { type: 'button', className: 'close', ariaLabel: `Take out what is for ${PLACES[place]}` }, '×')
    out.addEventListener('click', () => { give(place, []); check(); $('files').focus() })
    return make('p', { className: 'fine' }, make('b', {}, PLACES[place]), ` ${its.map(({ name }) => name).join(', ')}`, out)
  }))
}
const check = async () => {
  const result = $('result')
  stop(result)
  draftOf.post = undefined
  mark()
  const all = allGiven()
  // With something in it there is one thing to do, and the rest is out of the way.
  $('ask').hidden = !SHARE || all.length > 0
  drop.classList.toggle('is-less', all.length > 0)
  if (all.length === 0) { hang(); return void result.replaceChildren() }
  const { is, wrong } = readPost(Mod, { files: all })
  if (wrong !== undefined) { hang(); return void result.replaceChildren(make('p', { className: 'wrong', role: 'alert' }, make('b', {}, 'Not yet: '), wrong)) }
  if (!is.places.includes(looksAt.get('draft'))) looksAt.delete('draft')
  draftOf.post = { n: 'draft', by: 'you', at: new Date().toISOString(), likes: 0, ...is }
  hang()
  const data = mainOf(is), isMany = data.length > 1
  const hints = entriesOf(is).flatMap(({ place, data: one }) => { const text = JSON.stringify(one); return one.team ? [] : is.kind === 'animation' ? Mod.hintsForAct(Mod.actFrom(text, place).is) : (place === 'cli' ? Mod.hintsForCli : Mod.hintsFor)(Mod.wearableFrom(text, place).is) })
  const post = draftOf.post, isGroup = is.kind === 'team' || is.kind === 'pack', shown = make('div', {})
  const look = () => {
    stop(shown)
    const whole = isGroup && stage(post, 3, placeOf(post)), looks = trials(post, placeOf(post))
    fill(shown, whole && whole.el, looks.el)
    if (whole) whole.begin()
    looks.begin()
  }
  const called = isMany && make('input', { id: 'called', value: filled.name ?? is.name, maxLength: 30, autocomplete: 'off' })
  const goes = link('', 'Share it with GitHub', { className: 'main' }), told = make('p', { className: 'fine', hidden: true }, 'GitHub opens with everything filled in. Press ', make('b', {}, 'Create'), ' there, and that’s it.')
  goes.addEventListener('click', () => { told.hidden = false })
  const about = make('select', { id: 'about-what' }, make('option', { value: '' }, 'none of these'), ...Object.entries(THEMES).map(([value, title]) => make('option', { value, selected: value === filled.theme }, title)))
  const nameNow = () => (called && called.value.trim()) || is.name
  const point = async () => { const name = nameNow(); goes.href = `${GITHUB}/issues/new?${new URLSearchParams({ template: 'post.yml', title: name, post: MARK + (await pack64(toPack({ name: isMany ? name : '', theme: about.value || undefined, files: is.files }))) })}` }
  await point()
  if (called) called.addEventListener('input', () => { filled.name = called.value; point() })
  about.addEventListener('change', () => { filled.theme = about.value; point() })
  const by = make('input', { id: 'by', value: signs, maxLength: 30, placeholder: 'someone', autocomplete: 'off' }), shares = make('button', { type: 'button', className: 'main' }, NO_GITHUB), not = make('p', { className: 'wrong', role: 'alert', hidden: true })
  // A name is only asked for where there is no GitHub name.
  const without = make('button', { type: 'button', hidden: isSigning }, 'Share it without your GitHub account')
  const signing = make('div', { hidden: !isSigning }, make('label', { className: 'called' }, 'Your name', by), not, make('div', { className: 'buttons' }, shares))
  without.addEventListener('click', () => { isSigning = true; signing.hidden = false; without.hidden = told.hidden = true; by.focus(); signing.scrollIntoView({ block: 'nearest' }) })
  by.addEventListener('input', () => { signs = by.value })
  by.addEventListener('keydown', e => { if (e.key === 'Enter') shares.click() })
  shares.addEventListener('click', async () => {
    const name = nameNow()
    shares.disabled = true; shares.textContent = 'Sharing…'; not.hidden = true
    const got = await sendTo(formOf([['by', by.value], ['name', name], ['theme', about.value], ...entriesOf(is).map(({ place, slug, data: one }) => [place, new Blob([JSON.stringify(one)], { type: 'application/json' }), `${slug}.json`])]))
    shares.disabled = false; shares.textContent = NO_GITHUB
    if (got.ok !== true) { not.textContent = got.says ?? 'That didn’t get through. Try again in a moment.'; not.hidden = false; return }
    const copies = make('button', { type: 'button' }, 'Copy the code'), thanks = make('div', { tabIndex: -1 }, make('h3', {}, 'Thank you!'), make('p', {}, `“${got.name}” is in. Somebody looks at it first, and it is usually up within a day.`), make('p', {}, 'Keep this code, in case you want to take it down one day:', make('code', {}, got.code)), make('div', { className: 'buttons' }, copies), SHARE === 'here' && make('p', { className: 'fine' }, got.says))
    copies.addEventListener('click', () => copy(got.code, copies, 'Copied!'))
    $('thanks').prepend(thanks)
    // Somebody may have put in another one meanwhile, and that stays.
    if (draftOf.post === post) { Object.keys(given).forEach(place => give(place, [])); check() }
    thanks.focus(); thanks.scrollIntoView({ block: 'nearest' })
  })
  fill(result, shown, called ? make('label', { className: 'called' }, 'What it is called', called) : make('h3', {}, is.name), make('p', { className: 'fine' }, `${kindOf(post)} · for ${is.places.map(place => PLACES[place]).join(' and ')}`),
    ...[...new Set(hints)].slice(0, 2).map(one => make('p', { className: 'fine' }, make('b', {}, 'Could be better: '), one)),
    make('label', { className: 'called' }, 'Theme', about), make('div', { className: 'buttons' }, goes, SHARE && without), told, SHARE && signing,
    make('p', { className: 'fine means' }, 'Sharing means that it is yours to share, and that anyone may use it and change it.'))
  look()
}
const MOST_BYTES = 100_000
const take = async files => {
  const some = [...files].filter(({ name }) => /\.json$/i.test(name))
  if (some.length === 0) return void $('result').replaceChildren(make('p', { className: 'wrong', role: 'alert' }, 'A costume or an animation is a .json file.'))
  give(adds, await Promise.all(some.slice(0, 40).map(async file => ({ name: file.name, text: await file.slice(0, MOST_BYTES).text() }))))
  check()
}
/** A pack is a folder, and that may be dropped as it is. */
const filesFrom = async ({ items, files }) => {
  const entries = [...items].map(item => item.webkitGetAsEntry?.()).filter(Boolean)
  if (!entries.some(entry => entry.isDirectory)) return files
  const fileOf = entry => new Promise((yes, no) => entry.file(yes, no))
  const inside = await Promise.all(entries.map(entry => (entry.isFile ? [entry] : new Promise((yes, no) => entry.createReader().readEntries(yes, no)))))
  return Promise.all(inside.flat().filter(entry => entry.isFile).map(fileOf))
}
for (const type of ['dragover', 'dragenter']) poster.addEventListener(type, e => { e.preventDefault(); drop.classList.add('is-over') })
for (const type of ['dragleave', 'drop']) poster.addEventListener(type, () => drop.classList.remove('is-over'))
poster.addEventListener('drop', async e => { e.preventDefault(); take(await filesFrom(e.dataTransfer)) })
$('files').addEventListener('change', e => { take(e.target.files); e.target.value = '' })
$('ask').hidden = $('undo').hidden = !SHARE
$('prompt').addEventListener('click', () => copy(PROMPT, $('prompt')))
$('take-down').addEventListener('click', async () => {
  const code = $('code').value.trim()
  if (code === '') return $('code').focus()
  $('take-down').disabled = true
  $('undone').textContent = (await sendTo(formOf([['remove', code]]))).says ?? ''
  $('take-down').disabled = false
})
mark()

// ---- Getting around: every one of them has a link ----
let current
const follow = () => {
  const at = location.hash.slice(1), post = posts.find(({ n }) => String(n) === at)
  if (post === undefined) { if (dialog.open) dialog.close() } else if (!dialog.open || current !== post) show(current = post)
  if (at !== 'post') { if (poster.open) poster.close() } else if (!poster.open) poster.showModal()
  if (Object.hasOwn(TABS, at) && at !== tab) { tab = at; shown = PER_PAGE; list() }
  $('gone').hidden = !/^\d+$/.test(at) || post !== undefined
}
for (const [one, its] of [[dialog, /^#\d+$/], [poster, /^#post$/]]) {
  one.addEventListener('close', () => { if (one === dialog) stop(one); if (its.test(location.hash)) history.pushState(null, '', location.pathname + location.search) })
  one.addEventListener('click', e => { if (e.target === one || e.target.closest('.close')) one.close() })
}
addEventListener('hashchange', follow); addEventListener('popstate', follow)
$('q').addEventListener('input', () => { shown = PER_PAGE; list() })
const sides = [['', 'all'], ...Object.entries(PLACES)].map(([place, called]) => {
  const one = make('button', { type: 'button', ariaPressed: String(place === side) }, called)
  // Every card is then as it looks there, also those that were looked at the other way.
  one.addEventListener('click', () => { side = place; sides.forEach(other => { other.ariaPressed = String(other === one) }); [...looksAt.keys()].filter(n => n !== 'draft').forEach(n => looksAt.delete(n)); shown = PER_PAGE; list() })
  return one
})
$('side').append(...sides)
for (const id of ['sort', 'theme']) $(id).addEventListener('change', () => { shown = PER_PAGE; list() })
$('more').addEventListener('click', () => { shown += PER_PAGE; list() })
addEventListener('keydown', e => { if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !document.querySelector('dialog[open]') && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) { e.preventDefault(); $('q').focus(); $('q').select() } })

// ---- Beginning ----
const inside = $('posts')
const hearts = /^https?:/.test(HEARTS) ? fetch(HEARTS, { signal: AbortSignal.timeout(8000) }).then(got => (got.ok ? got.json() : {})).catch(() => ({})) : {}
posts = inside ? JSON.parse(inside.textContent) : await (await fetch('posts.json')).json()
// They decide what comes first, so there is a moment for them. If they take longer, only the numbers change when they are here, and nothing moves.
counted = await Promise.race([hearts, new Promise(go => setTimeout(go, 700, undefined))]) ?? (Promise.resolve(hearts).then(all => { counted = { ...all, ...Object.fromEntries([...touched].map(n => [n, counted[n]])) }; posts.forEach(drawHearts) }), {})
hang()
setPaused(isPaused)
const hero = play($('hero'), { isReal: true, wears: { him: { hat: TOP_HAT }, minis: [{}, {}, {}, {}, {}] }, arrives: () => Mod.nextArrival(), from: { act: 'idle' }, ticks: () => Object.fromEntries(Mod.IDLES.filter(({ id }) => id.startsWith('own:')).map(({ id }) => [`idle/${id}`, false])), still: 60 })
hero.addEventListener('pointerdown', e => { if (e.button !== 0 || isPaused) return; const { left, top, width, height } = hero.getBoundingClientRect(); players.get(hero).press([((e.clientX - left) / width) * Mod.WIDTH, ((e.clientY - top) / height) * Mod.HEIGHT]) })
lay()
list()
follow()
