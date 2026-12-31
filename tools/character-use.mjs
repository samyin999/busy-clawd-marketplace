// A page with a character on it. In two windows, from the top of this repository:
//   CHARACTER=1 node tools/serve.mjs
//   node tools/browser.mjs http://127.0.0.1:17012/ work/shots-character tools/character-use.mjs
export default async ({ open, run, shoot }) => {
  let bad = 0
  const is = (ok, says, more = '') => { if (!ok) bad += 1; console.log(ok ? 'ok   ' : 'WRONG', says, ok ? '' : more) }
  const row = () => run(`(all => JSON.stringify({ lines: new Set(all.map(el => Math.round(el.getBoundingClientRect().top))).size, isCut: [...document.querySelectorAll('.row a, .row button')].some(el => { const r = el.getBoundingClientRect(); return el.offsetParent !== null && (r.left < 0 || r.right > innerWidth || el.scrollWidth > el.clientWidth + 1) }) }))([...document.querySelectorAll('.row [data-tab]:not(.sub)')])`)
  for (const [view, hash] of [['phone', ''], ['phone', '#characters'], ['phone', '#costumes'], ['pane', '#characters'], ['computer', '#characters']]) {
    await open(view, { hash }); const { lines, isCut } = JSON.parse(await row())
    is(!isCut && (view === 'computer' || lines === 1), `nothing is cut off: ${view} ${hash}`, `${lines} lines, cut ${isCut}`)
    if (hash === '#characters') { is(await run(`document.querySelectorAll('.card').length === 1 && document.querySelector('.card').textContent.includes('Tin Dog')`), 'the character is under Characters'); await shoot(`${view}-characters`) }
  }
  await open('computer', { hash: '#costumes' }); is(!(await run(`document.getElementById('list').textContent.includes('Tin Dog')`)), 'and not under Costumes')
  await open('computer', { hash: '#101' }); is(await run(`!!document.querySelector('dialog[open]')?.textContent.includes('for Clawd and a mini')`), 'what it is for is said'); is(await run(`document.querySelector('dialog[open]').textContent.includes('needs busy-clawd 3.4.0')`), 'and which version it needs'); await shoot('character')
  console.log(bad === 0 ? 'all fine' : `${bad} WRONG`)
}
