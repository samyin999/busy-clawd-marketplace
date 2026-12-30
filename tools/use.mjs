import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import * as Mod from '../clawd/reader.mjs'
import { sweep } from '../bot/sweep.mjs'
import { examplesIn } from './examples.mjs'
let bad = 0
const is = (ok, says, more = '') => { if (!ok) bad += 1; console.log(`${ok ? 'ok   ' : 'WRONG'} ${says}${ok ? '' : `  ${more}`}`) }
export default async ({ open, run, shoot, wait, requests, ask }) => {
  const count = () => run(`document.querySelectorAll('.card').length`)
  const click = async sel => { await run(`document.querySelector(${JSON.stringify(sel)}).click()`); await wait(350) }
  const type = (sel, text) => run(`{ const el = document.querySelector(${JSON.stringify(sel)}); el.value = ${JSON.stringify(text)}; el.dispatchEvent(new Event('input', { bubbles: true })) }`)
  const files = async list => { const { root } = await ask('DOM.getDocument'); const { nodeId } = await ask('DOM.querySelector', { nodeId: root.nodeId, selector: '#files' }); await ask('DOM.setFileInputFiles', { nodeId, files: list.map(one => resolve(one)) }); await wait(700) }
  await open()
  is(await count() === 11, 'all eleven are there')
  is(await run(`[...document.querySelectorAll('.card canvas')].slice(0, 4).every(c => c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some(v => v > 0))`), 'and they are drawn')
  is(await run(`document.querySelectorAll('.card img, dialog img').length === 0 && document.body.textContent.includes('<img src=x')`), 'a name with html in it is only text')
  await click('[data-tab=animations]'); is(await count() === 3, 'animations'); await click('[data-tab=costumes]'); is(await count() === 8, 'costumes'); await click('[data-tab=all]')
  const lists = () => run(`[...document.querySelectorAll('[data-tab]')].map(el => el.textContent).join(' | ')`)
  is(await lists() === 'Everything11 | Animations3 | While he waits2 | When Claude is done1 | Costumes8 | Teams1 | Outfits6 | Hats1', 'there are only lists with something in them', await lists())
  await click('[data-tab=teams]'); is(await count() === 1, 'teams'); await click('[data-tab=celebrations]'); is(await count() === 1, 'celebrations'); await click('[data-tab=all]')
  const shows = () => run(`[...document.querySelectorAll('[data-tab]')].filter(el => el.offsetParent !== null).map(el => el.dataset.tab).join()`)
  is(await shows() === 'all,animations,idles,celebrations,costumes,teams,outfits,hats', 'with everything, both groups are open', await shows())
  await click('[data-tab=costumes]'); is(await shows() === 'all,animations,costumes,teams,outfits,hats', 'with costumes, animations are folded away', await shows())
  await click('[data-tab=idles]'); is(await shows() === 'all,animations,idles,celebrations,costumes', 'and the other way round', await shows()); await click('[data-tab=all]')
  is(await run(`document.getElementById('sort').value`) === 'likes', 'the best come first')
  const pick = async (sel, value) => { await run(`{ const s = document.querySelector('${sel}'); s.value = '${value}'; s.dispatchEvent(new Event('change')) }`); await wait(300) }
  is(await run(`[...document.getElementById('theme').options].map(o => o.text).join()`) === 'all themes,animals,food', 'and only such themes'); await pick('#theme', 'food'); is(await count() === 2 && /Costumes2/.test(await lists()), 'a theme'); await pick('#theme', '')
  is(await run(`document.querySelector('header').offsetHeight`) <= 110, 'the header is small', await run(`document.querySelector('header').offsetHeight`))
  await type('#q', 'chocolate'); is(await run(`document.querySelector('.card h3').textContent`) === 'Bakery', 'a team is found by what is in it')
  await type('#q', 'zzz'); is(await count() === 0 && !(await run(`document.getElementById('none').hidden`)), 'and nothing by nonsense'); await type('#q', '')
  await run(`{ const s = document.getElementById('sort'); s.value = 'likes'; s.dispatchEvent(new Event('change')) }`)
  is((await run(`[...document.querySelectorAll('.like')].map(e => parseInt(e.textContent.replace(/\\D/g, '')))`)).every((n, i, all) => i === 0 || all[i - 1] >= n), 'most liked comes first')
  const first = () => run(`(c => [c.querySelector('h3').textContent, c.querySelector('.get').textContent, c.querySelector('.like') === null].join())(document.querySelector('.card'))`)
  const isBroke = async () => (await first()) === 'Flat Broke,Support me!,true'
  is(await isBroke(), 'Flat Broke is first by likes, and has none', await first()); await pick('#sort', 'new'); is(await isBroke(), 'and first by age', await first())
  is(await run(`[...document.querySelectorAll('.get')].filter(e => e.textContent === 'Support me!').length === 1 && document.querySelectorAll('.like').length === 10`), 'it is the only one like that')
  await click('.card .get'); is(await run(`(([a, b]) => a.textContent === 'Support me on Ko-fi' && a.href === 'https://ko-fi.com/' && getComputedStyle(a).backgroundColor === getComputedStyle(document.querySelector('.row a.yours')).backgroundColor && getComputedStyle(b).backgroundColor !== getComputedStyle(a).backgroundColor)(document.querySelectorAll('#one .buttons > *'))`), 'the button to support me is the orange one')
  is(await run(`document.querySelector('#one .like') === null && document.querySelector('#one .last').textContent === 'Report'`), 'nor does it have any in its window')
  await run(`[...document.querySelectorAll('#one button')].find(b => b.textContent === 'Yup, you have my support').click()`); await wait(700); is(existsSync('work/shots/flat-broke-by-samyin999.json'), 'a yes is all it takes'); await click('#one .close')
  // ---- In the app and in a terminal
  const places = card => run(`[...document.querySelectorAll('.card')].find(c => c.querySelector('h3').textContent === ${JSON.stringify(card)}).querySelector('.places').textContent`)
  is((await places('Wizard’s hat')) === 'desktop/cli' && (await places('Bakery')) === 'desktop', 'a card says what it was drawn for')
  const wizard = `[...document.querySelectorAll('.card')].find(c => c.querySelector('h3').textContent === 'Wizard’s hat')`; await run(`${wizard}.scrollIntoView()`); await wait(300)
  const drawn = () => run(`${wizard}.querySelector('canvas').toDataURL()`)
  const inApp = await drawn(); await run(`${wizard}.querySelectorAll('.places button')[1].click()`); await wait(400)
  is((await drawn()) !== inApp && (await run(`[...${wizard}.querySelectorAll('.places button')].map(b => b.ariaPressed).join()`)) === 'false,true', 'a click on cli shows it in a terminal')
  await run(`${wizard}.querySelector('h3 a').click()`); await wait(500); is(await run(`document.querySelector('#one .places [aria-pressed=true]').textContent`) === 'cli', 'and so does its window then')
  await run(`document.querySelector('#one .places button').click()`); await wait(200); is(await run(`document.querySelector('#one .places [aria-pressed=true]').textContent`) === 'desktop', 'and back'); await click('#one .close')
  const all = await count(), turn = i => run(`document.querySelectorAll('#side button')[${i}].click()`).then(() => wait(400)), picked = () => run(`[...document.querySelectorAll('#side button')].map(b => b.textContent + ':' + b.ariaPressed).join()`)
  is(await picked() === 'all:true,desktop:false,cli:false', 'the list begins with all', await picked()); await turn(2)
  is(await run(`(all => all.length > 0 && all.every(p => p.textContent.includes('cli') && (p.querySelector('[aria-pressed=true]') ?? p).textContent === 'cli'))([...document.querySelectorAll('.card .places')])`) && await count() < all, 'cli leaves only what is for a terminal, as it looks there', await picked())
  is(Number(await run(`document.querySelector('[data-tab=all] small').textContent`)) < all, 'and the lists count only those')
  await click('[data-tab=celebrations]'); is(/Nothing for cli fits that, but something for desktop does/.test(await run(`document.getElementById('none').textContent`)), 'with none there, it says where there are some', await run(`document.getElementById('none').textContent`)); await click('[data-tab=all]')
  await turn(1); is(await run(`(all => all.length > 0 && all.every(p => (p.querySelector('[aria-pressed=true]') ?? p).textContent === 'desktop'))([...document.querySelectorAll('.card .places')])`), 'desktop leaves only what is for the app')
  await turn(0); is(await count() === all, 'and all of it is back')
  await type('#q', 'cli'); is(await run(`[...document.querySelectorAll('.card .places')].every(p => p.textContent.includes('cli'))`), 'a search for cli finds those for a terminal'); await type('#q', '')
  // ---- Downloading
  const saved = 'work/shots/shark-by-samyin999.json'
  const cardOf = name => `[...document.querySelectorAll('.card')].find(c => c.querySelector('h3').textContent === '${name}')`
  const inFolder = () => (existsSync('work/shots') ? readdirSync('work/shots').filter(one => /\.(json|zip)$/.test(one)).join() : ''), already = inFolder(), press = () => run(`document.querySelector('#one .buttons .main').click()`)
  await run(`${cardOf('Shark')}.querySelector('.get').click()`); await wait(900)
  is(await run(`document.getElementById('one').open && document.querySelector('#one h2').textContent === 'Shark' && document.querySelector('#one .buttons .main').textContent === 'Download'`), 'Download in the list only opens it')
  is(inFolder() === already, 'and nothing is saved by that', inFolder()); await press(); await wait(900)
  is(existsSync(saved) && JSON.stringify(JSON.parse(readFileSync(saved, 'utf8'))) === JSON.stringify(JSON.parse(readFileSync('examples/costumes-desktop/shark.json', 'utf8'))), 'Download in there saves the very same shark')
  is(await run(`document.getElementById('one').open && /Goes in .*costumes-desktop/.test(document.querySelector('#one .getting').textContent)`), 'and says where it goes')
  await click('#one .close'); is(await run(`!document.getElementById('one').open && location.hash === ''`), 'closing it clears the link')
  await run('history.back()'); await wait(500); is(await run(`document.getElementById('one').open`), 'back opens it again'); await ask('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await wait(400); is(await run(`!document.getElementById('one').open`), 'Escape closes it')
  await run(`${cardOf('Bakery')}.querySelector('.get').click()`); await wait(500); await press(); await wait(900); is(readdirSync('work/shots').some(one => one === 'Bakery by samyin999.zip'), 'a team comes as a .zip', readdirSync('work/shots').join())
  // ---- For Claude
  await run(`navigator.clipboard.writeText = async t => { (window.copied ??= []).push(t) }`)
  await run(`[...document.querySelectorAll('#one button')].find(b => b.textContent === 'Copy for Claude').click()`)
  is(await run(`[...document.querySelectorAll('#one button')].some(b => b.textContent === 'Copied! Paste it into Claude Code') && document.querySelector('#one .getting').textContent.endsWith('Unzip into ~/.claude/busy-clawd')`), 'the button says what to do next')
  await run(`location.hash = '#${examplesIn('examples').findIndex(({ name }) => name === 'kite') + 1}'`); await wait(500); await run(`[...document.querySelectorAll('#one button')].find(b => b.textContent === 'Copy for Claude').click()`)
  await run(`location.hash = '#99'`); await wait(500); await run(`[...document.querySelectorAll('#one button')].find(b => b.textContent === 'Copy for Claude').click()`)
  const copied = await run('window.copied'); writeFileSync('work/copied.json', JSON.stringify(copied)); is(copied.length === 3 && !copied[2].includes('<img'), 'what Claude is given never has somebody’s own words in it', copied[2])
  await run(`location.hash = '#12345'`); await wait(400); is(await run(`!document.getElementById('gone').hidden && !document.getElementById('one').open`), 'a post that isn’t there says so')
  // ---- Posting
  await run(`location.hash = '#post'`); await wait(400); is(await run(`document.getElementById('post').open`), 'Post yours opens')
  const said = () => run(`document.getElementById('result').textContent`)
  await files(['examples/costumes-desktop/Muffins/bakery.json']); is(/isn’t complete/.test(await said()), 'a team without its costumes isn’t let through', await said())
  writeFileSync('work/broken.json', '{ "name": "x", "hat": 3 }'); await files(['work/broken.json']); is(/Not yet: hat/.test(await said()), 'a broken one says what is wrong', await said())
  is(await run(`!document.querySelector('#result a, #result button')`), 'and can’t be shared')
  const goes = async () => new URL(await run(`document.querySelector('#result a[href*="issues/new"]').href`))
  const arrives = (url, n = 1) => sweep(Mod, [{ n, by: 'me', at: '2027-01-01T00:00:00Z', labels: [], likes: 0, isOpen: true, isPull: false, body: `### Costume or animation\n\n\`\`\`json\n${url.searchParams.get('post')}\n\`\`\`` }]).waiting[0]
  await files(['examples/animations-desktop/kite.json']); let url = await goes(); is(arrives(url)?.name === 'Flies a kite', 'an animation comes out on the other side')
  await files(['bakery', 'cherry', 'chocolate'].map(one => `examples/costumes-desktop/Muffins/${one}.json`)); await type('#called', 'My “muffins”'); await pick('#about-what', 'food'); url = await goes()
  const team = arrives(url); is(team?.name === 'My “muffins”' && team.kind === 'team' && team.theme === 'food' && Object.keys(team.files.desktop).length === 3, 'and so does a whole team, by the name and the theme it was given', JSON.stringify(team)?.slice(0, 200))
  is(await run(`document.querySelectorAll('#result .trials canvas').length`) === 4, 'it is shown on light, on dark, at work and asleep')
  await wait(500); await shoot('post-team')
  writeFileSync('work/link.txt', url.href); console.log(`      the link for a team is ${url.href.length} letters long, the kite's text alone is ${readFileSync('examples/animations-desktop/kite.json').length}`)
  // ---- And one for a terminal beside it
  const side = i => run(`document.querySelectorAll('#for button')[${i}].click()`).then(() => wait(400)), has = () => run(`document.getElementById('has').textContent`)
  await side(1); await files(['examples/costumes-cli/wizard.json']); is(/For|for/.test(await said()) && /Those are two posts/.test(await said()), 'a team for the app and a hat for a terminal are two posts', await said())
  await run(`document.querySelector('#has .close').click()`); await wait(300); is(await has() === 'cli wizard.json×', 'one of them can be taken out', await has())
  is(arrives(await goes())?.places.join() === 'cli', 'something can be for a terminal alone')
  await side(0); await files(['examples/costumes-desktop/wizard.json']); await pick('#about-what', 'fantasy'); await side(1); const both = arrives(await goes())
  is(both?.places.join() === 'desktop,cli' && both.theme === 'fantasy' && both.files.cli['wizards-hat'].hat.picture.length === 4 && both.files.desktop['wizards-hat'].hat.picture.length === 10, 'or for both, each as it was drawn, and the theme stays', JSON.stringify(both)?.slice(0, 200)); await shoot('post-both')
  await files(['examples/costumes-desktop/shark.json']); is(/In what is for cli: .*only hats/.test(await said()), 'what was drawn for the app isn’t taken for a terminal', await said())
  await run(`document.querySelectorAll('#has .close')[1].click()`); await wait(300); await side(0)
  await click('#post .close'); is(await count() === 11, 'a draft isn’t in the list')
  is(requests.every(one => /^(http:\/\/127\.0\.0\.1:17012\/|about:|data:|blob:)/.test(one)), 'the page asks nobody else for anything', requests.find(one => !/17012/.test(one)))
  // ---- Small screens, and less motion
  for (const hash of ['', '#1', '#post']) { await open('phone', { hash }); is(await run(`document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('dialog[open]')].every(d => d.scrollWidth <= d.clientWidth)`), `nothing is wider than a phone ${hash}`); if (hash === '#1') await shoot('phone-one') }
  const rows = () => run(`(tops => tops.length)([...new Set([...document.querySelectorAll('.row [data-tab]:not(.sub)')].map(el => Math.round(el.getBoundingClientRect().top)))])`)
  const cut = () => run(`[...document.querySelectorAll('.row a, .row button')].some(el => { const r = el.getBoundingClientRect(); return el.offsetParent !== null && (r.left < 0 || r.right > innerWidth || el.scrollWidth > el.clientWidth + 1) })`)
  for (const view of ['phone', 'pane', 'computer']) { await open(view); is(await run(`(([a, ...rest]) => rest.every(b => Math.abs(b.top - a.top) < 3) && [a, ...rest].every(b => b.left >= 0 && b.right <= innerWidth))([...document.querySelectorAll('#side, #theme, #sort')].map(el => el.getBoundingClientRect()))`), `the toggle, theme and order fit beside each other: ${view}`) }
  for (const [view, hash] of [['phone', ''], ['phone', '#idles'], ['pane', '#costumes'], ['pane', '']]) { await open(view, { hash }); is(await rows() === 1 && !(await cut()), `the groups fit beside each other, and nothing is cut off: ${view} ${hash}`) }
  for (const hash of ['#1', '#6']) { await open('computer', { hash }); is(await run(`(els => els.length > 0 && els.every(el => el.getBoundingClientRect().top - el.previousElementSibling.getBoundingClientRect().bottom >= 8))([...document.querySelectorAll('dialog[open] .buttons+.fine')])`), `there is some space under the buttons: ${hash}`) }
  await open('phone'); is(await run(`(() => { const a = document.querySelector('header a').getBoundingClientRect(), c = document.getElementById('hero').getBoundingClientRect(); return c.left + c.width * 0.2 >= a.right })()`), 'he doesn’t stand on the link')
  await open('computer'); is(await run(`(async () => { const c = document.getElementById('hero'); for (let i = 0; i < 40; i++) { const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height); for (let p = 0; p < data.length; p += 4) if (data[p] === 77 && data[p + 1] === 72 && data[p + 2] === 91) return true; await new Promise(done => setTimeout(done, 250)) } return false })()`), 'he wears his little top hat')
  await open('computer', { isCalm: true }); const before = await run(`document.querySelector('.card canvas').toDataURL()`); await wait(700); is(before === await run(`document.querySelector('.card canvas').toDataURL()`), 'with less motion he holds still')
  console.log(bad === 0 ? 'ALL OF IT IS FINE' : `${bad} WRONG`)
}
