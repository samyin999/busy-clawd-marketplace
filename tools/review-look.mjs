// Each post that waits at eight moments, a second or so apart, so that nothing in an animation goes unseen, and as many in a
// terminal if it is for there as well.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
export default async ({ open, run, ask, wait }) => {
  await open('computer')
  // All of them, as the list only begins with so many. A part of a collection has the number of that, and which part it is.
  const all = await run(`JSON.parse(document.getElementById('posts').textContent).map(({ n }) => n)`), names = JSON.parse(readFileSync('work/review/names.json', 'utf8'))
  for (const n of all) {
    await open('computer', { hash: `#${n}` })
    const [x, y, width, height] = await run(`(() => { const r = document.querySelector('#one .stage').getBoundingClientRect(); return [r.x, r.y, r.width - 50, r.height] })()`)
    const shots = []
    const places = Math.max(1, await run(`document.querySelectorAll('#one .places button').length`))
    for (let j = 0; j < places; j++) {
      if (j > 0) { await run(`document.querySelectorAll('#one .places button')[${j}].click()`); await wait(300) }
      for (let i = 0; i < 8; i++) { shots.push((await ask('Page.captureScreenshot', { format: 'png', clip: { x, y, width, height, scale: 1 } })).data); await wait(1100) }
    }
    await run(`document.documentElement.innerHTML = '<body style="margin:0;display:grid;grid-template-columns:repeat(4,1fr);gap:4px;background:#777">' + ${JSON.stringify(shots)}.map(d => '<img style="width:100%" src="data:image/png;base64,' + d + '">').join('')`)
    await wait(250)
    const high = await run('document.body.scrollHeight')
    const { data } = await ask('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1280, height: high, scale: 1 } })
    writeFileSync(join('work/review', `${names[n] ?? n}.png`), Buffer.from(data, 'base64'))
    console.log(`work/review/${names[n] ?? n}.png`)
  }
}
