// Gives hearts as somebody would, on the page with the counter beside it. In three windows, from the top of this repository:
//   HEARTS=http://127.0.0.1:17015/ node tools/serve.mjs
//   npx wrangler dev -c hearts/local.jsonc --port 17015 --ip 127.0.0.1
//   node tools/browser.mjs http://127.0.0.1:17012/ work/shots tools/hearts-use.mjs
export default async ({ open, run, shoot, wait, ask, errors }) => {
  const is = (ok, what, more = '') => console.log(ok ? 'ok  ' : 'NOT ', what, ok ? '' : JSON.stringify(more))
  const there = () => run(`fetch('http://127.0.0.1:17015/').then(r => r.json())`)
  const first = `document.querySelector('.card .like')`, state = () => run(`(e => [e.getAttribute('aria-pressed'), +e.querySelector('span').textContent, +e.dataset.heart])(${first})`)
  const drawn = async view => { await open(view); for (let i = 0; i < 80 && !await run(`document.querySelector('.card .like') !== null`); i++) await wait(100); await wait(300); if (!await run(`document.querySelector('.card .like') !== null`)) { console.log(errors, await run(`[location.href, document.title, document.querySelectorAll('.card').length, document.getElementById('about')?.textContent, document.body.innerText.slice(0, 200)]`)); await shoot('nothing') } }
  const click = what => run(`(${what}).click()`)
  await drawn('computer')
  const [was, n, post] = await state(), before = (await there())[post] ?? 0
  is(was === 'false', 'nothing is liked at first', was)
  await click(first); is(JSON.stringify(await state()) === JSON.stringify(['true', n + 1, post]), 'one click fills it, at once', await state())
  await shoot('hearted'); await wait(700); is((await there())[post] === before + 1, 'and it is counted', await there())
  is(await run(`location.href.startsWith('http://127.0.0.1:17012') && document.querySelectorAll('dialog[open]').length === 0`), 'without going anywhere')
  await drawn('computer'); const again = await state(); is(again[0] === 'true' && (await run(`+document.querySelector('[data-heart="${post}"] span').textContent`)) === n + 1, 'it is still there the next time', again)
  await run(`location.hash = '${post}'`); await wait(700); is(await run(`document.querySelector('#one .like').getAttribute('aria-pressed')`) === 'true', 'also in its window')
  await click(`document.querySelector('#one .like')`); await wait(600); is(await run(`[...document.querySelectorAll('[data-heart="${post}"]')].map(e => e.getAttribute('aria-pressed')).join()`) === 'false,false', 'taking it back there does so on the card'); is(((await there())[post] ?? 0) === before, 'and it isn’t counted any more')
  await run(`document.querySelector('#one .close').click()`); await wait(200)
  for (let i = 0; i < 5; i++) await click(`document.querySelector('.card [data-heart="${post}"]')`)
  await wait(1200); is((await there())[post] === before + 1 && await run(`document.querySelector('.card [data-heart="${post}"]').getAttribute('aria-pressed')`) === 'true', 'five quick clicks end where the last one left it', await there())
  await run(`document.querySelector('.card [data-heart="${post}"]').focus()`); await ask('Input.dispatchKeyEvent', { type: 'keyDown', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 }); await ask('Input.dispatchKeyEvent', { type: 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 }); await wait(500)
  is(((await there())[post] ?? 0) === before, 'the space bar does it as well', await there())
  await run(`window.fetch = () => Promise.reject(new Error('gone'))`); await click(`document.querySelector('.card [data-heart="${post}"]')`); await wait(300)
  is(await run(`document.querySelector('.card [data-heart="${post}"]').getAttribute('aria-pressed') === 'false' && document.getElementById('missed').matches(':popover-open')`), 'where it doesn’t get through it says so, and isn’t full'); await shoot('missed')
  await drawn('phone'); is(await run(`(r => r.height >= 34 && r.right <= innerWidth)(${first}.getBoundingClientRect())`), 'it is big enough on a phone, and nothing sticks out'); await click(first); await wait(300); await shoot('phone-hearted')
}
