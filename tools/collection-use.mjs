// Shares a whole collection as somebody would, and gets one. In three windows, from the top of this repository:
//   SHARE=http://127.0.0.1:17016/ node tools/serve.mjs
//   npx wrangler dev -c share/local.jsonc --port 17016 --ip 127.0.0.1
//   node tools/browser.mjs http://127.0.0.1:17012/ work/shots-collection tools/collection-use.mjs
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { inflateRawSync } from 'node:zlib'
import { resolve } from 'node:path'
import * as Mod from '../clawd/reader.mjs'
import { fromPack, MARK, readPost } from '../bot/post.mjs'
export default async ({ open, run, shoot, wait, ask, errors }) => {
  let bad = 0
  const is = (ok, what, more = '') => { if (!ok) bad += 1; console.log(ok ? 'ok  ' : 'NOT ', what, ok ? '' : JSON.stringify(more)) }
  const waiting = async () => (await fetch('http://127.0.0.1:17016/waiting', { headers: { authorization: 'Bearer only-for-trying-it-out-here' } })).json()
  const choose = async (sel, list) => { const { root } = await ask('DOM.getDocument'); const { nodeId } = await ask('DOM.querySelector', { nodeId: root.nodeId, selector: sel }); await ask('DOM.setFileInputFiles', { nodeId, files: list.map(one => resolve(one)) }); await wait(900) }
  const type = (sel, text) => run(`{ const el = document.querySelector(${JSON.stringify(sel)}); el.value = ${JSON.stringify(text)}; el.dispatchEvent(new Event('input', { bubbles: true })) }`)
  const press = text => run(`[...document.querySelectorAll('dialog[open] button')].find(b => b.textContent === ${JSON.stringify(text)}).click()`)
  const text = sel => run(`document.querySelector(${JSON.stringify(sel)}).innerText`)
  // ---- The list
  await open('computer', { hash: '#collections' })
  is(await run(`document.querySelectorAll('.card').length`) === 1 && await text('.card h3') === 'Paridagourav-sys\'s Games', 'there is a list of collections', await text('.card h3'))
  is(/^4 teams, 24 costumes, 13 animations/.test(await text('.card .about')), 'it says what is in it', await text('.card .about'))
  const size = sel => run(`(r => [r.width, r.height].map(Math.round).join('x'))(${sel}.querySelector('.stage').getBoundingClientRect())`), his = await size(`document.querySelector('.card')`)
  await run(`location.hash = '#teams'`); await wait(500); is(await size(`document.querySelector('.card')`) === his, 'its picture is as large as that of a team', [his, await size(`document.querySelector('.card')`)])
  // ---- Getting it
  await run(`location.hash = '#100'`); await wait(500); await run(`navigator.clipboard.writeText = async t => { window.copied = t }`)
  await press('Copy for Claude'); writeFileSync('work/collection-command.txt', await run('window.copied')); await press('Download'); await wait(900)
  is(existsSync("work/shots-collection/Paridagourav-sys Games.zip"), 'it comes as a .zip by its name', readdirSync('work/shots-collection'))
  // ---- Sharing one: a folder with folders in it, some of them as they are in somebody’s own
  const once = Math.random().toString(16).slice(2, 8), from = 'work/Winter games'
  rmSync(from, { recursive: true, force: true })
  for (const [folder, to] of [['by/paridagourav-sys/arc-raiders', 'arc-raiders'], ['by/paridagourav-sys/elden-ring', 'elden-ring'], ['animations-desktop', 'animations-desktop'], ['costumes-cli', 'costumes-cli']]) cpSync(`examples/${folder}`, `${from}/${to}`, { recursive: true })
  const shark = JSON.parse(readFileSync('examples/costumes-desktop/shark.json', 'utf8')); mkdirSync(from, { recursive: true }); writeFileSync(`${from}/fish.json`, JSON.stringify({ ...shark, name: 'Fish', colors: { ...shark.colors, 9: `#${once}` } })); writeFileSync(`${from}/notes.txt`, 'not this')
  await open('computer', { scheme: 'dark', hash: '#post' }); await choose('#folder', [from])
  is(await run(`document.getElementById('called')?.value`) === 'Winter games', 'it is called what its folder is called', await text('#result'))
  is(/2 teams, 13 costumes, 3 animations · for desktop and cli/.test(await text('#result')), 'all of it is read, for both places', await text('#result')); await shoot('filled')
  await run(`window.copied = undefined; navigator.clipboard.writeText = async t => { window.copied = t }; { const a = document.querySelector('#result a.main'); a.addEventListener('click', e => e.preventDefault()); a.click() }`); await wait(200)
  const href = await run(`document.querySelector('#result a.main').href`), copied = await run('window.copied')
  const packed = new URL(href).searchParams.get('post') ?? copied; is(href.length < 8000, 'the link to GitHub is no longer than GitHub takes', href.length)
  const back = readPost(Mod, fromPack(inflateRawSync(Buffer.from(packed.slice(MARK.length), 'base64url')).toString())).is; is(back.kind === 'collection' && back.name === 'Winter games' && Object.keys(back.files.desktop).length === 18, 'and all of it arrives there', back.name)
  await press('Share it without your GitHub account'); await type('#by', 'Kim'); await press('Share it without GitHub'); await wait(1500)
  is(/Thank you!/.test(await text('#thanks')), 'it can be shared without an account', await text('#result')); const got = (await waiting()).at(-1)
  is(got?.name === 'Winter games' && Object.keys(got.files.desktop).length === 18 && Object.keys(got.files.cli).join() === 'wizards-hat', 'and waits to be looked at, whole', got && Object.keys(got.files.desktop))
  // One that is too long for a link is copied.
  await run(`window.copied = undefined`); await choose('#folder', ['examples/by/paridagourav-sys']); is(await run(`document.getElementById('called').value`) === 'paridagourav-sys', 'another one after it has its own name')
  await run(`{ const a = document.querySelector('#result a.main'); a.addEventListener('click', e => e.preventDefault()); a.click() }`); await wait(200)
  is(!(await run(`new URL(document.querySelector('#result a.main').href).searchParams.has('post')`)) && (await run('window.copied')).startsWith(MARK) && /Paste it/.test(await text('#result')), 'a long one is copied, and it says to paste it'); await shoot('long')
  for (const [view, hash] of [['phone', '#collections'], ['pane', '#collections']]) { await open(view, { scheme: 'dark', hash }); await shoot(`${view}`); is(await run(`document.documentElement.scrollWidth <= innerWidth`), `nothing is wider than the screen: ${view}`) }
  const others = errors.filter(one => !/status of 4\d\d/.test(one)); is(others.length === 0, 'without an error on the page', others)
  console.log(bad === 0 ? 'ALL OF IT IS FINE' : `${bad} WRONG`)
}
