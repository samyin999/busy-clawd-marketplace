// Opens the page in a Chrome that shows no window, to look at it and to use it:  node tools/browser.mjs <page> <folder> <script>
// The script gets { open, run, shoot, wait, views, errors, requests, ask }. Chrome is closed again at the end.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const [page, folder, script] = process.argv.slice(2)
const url = /^http/.test(page) ? page : pathToFileURL(resolve(page)).href
mkdirSync(folder, { recursive: true })
const home = mkdtempSync(join(tmpdir(), 'clawd-market-'))
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu', '--remote-debugging-port=0', `--user-data-dir=${home}`, '--no-first-run', '--disable-extensions', '--disable-background-networking', 'about:blank'], { stdio: 'ignore', windowsHide: true })
const wait = ms => new Promise(go => setTimeout(go, ms))
let socket
try {
  const at = join(home, 'DevToolsActivePort')
  for (let i = 0; i < 200 && !existsSync(at); i++) await wait(100)
  await wait(200)
  const port = readFileSync(at, 'utf8').split('\n')[0]
  const tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(one => one.type === 'page')
  socket = new WebSocket(tab.webSocketDebuggerUrl)
  await new Promise(go => { socket.onopen = go })
  let n = 0; const asked = new Map(), errors = [], requests = []
  socket.onmessage = ({ data }) => {
    const m = JSON.parse(data)
    if (m.id) return asked.get(m.id)?.(m)
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text)
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) errors.push(m.params.args.map(a => a.value).join(' '))
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text)
    if (m.method === 'Network.requestWillBeSent') requests.push(m.params.request.url)
  }
  const ask = (method, params = {}) => new Promise((go, no) => { const id = ++n; asked.set(id, m => (m.error ? no(new Error(`${method}: ${m.error.message}`)) : go(m.result))); socket.send(JSON.stringify({ id, method, params })) })
  const run = async expression => { const { result, exceptionDetails } = await ask('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }); if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text); return result.value }
  const shoot = async name => { const { data } = await ask('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(folder, `${name}.png`), Buffer.from(data, 'base64')) }
  for (const domain of ['Page', 'Runtime', 'Log', 'Network', 'DOM']) await ask(`${domain}.enable`)
  await ask('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: resolve(folder) })
  const views = { computer: { width: 1280, height: 900, dpr: 1 }, pane: { width: 760, height: 900, dpr: 1 }, phone: { width: 390, height: 844, dpr: 2, mobile: true } }
  const open = async (view = 'computer', { scheme = 'light', isCalm = false, hash = '' } = {}) => {
    const { width, height, dpr, mobile = false } = views[view]
    await ask('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile })
    await ask('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }, { name: 'prefers-reduced-motion', value: isCalm ? 'reduce' : 'no-preference' }] })
    await ask('Page.navigate', { url: 'about:blank' }); await ask('Page.navigate', { url: url + hash })
    for (let i = 0; i < 100 && !(await run(`document.readyState === 'complete' && location.href !== 'about:blank'`)); i++) await wait(100)
    await wait(900)
  }
  await (await import(pathToFileURL(resolve(script)))).default({ open, run, shoot, wait, views, errors, requests, ask })
  console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no errors on the page')
} finally {
  socket?.close(); chrome.kill()
  await wait(600)
  for (let i = 0; i < 5; i++) { try { rmSync(home, { recursive: true, force: true }); break } catch { await wait(500) } }
}
