// Makes the page out of the posts. `out` is a folder for GitHub, with every file on its own too, or with `isPreview` one page
// that can be opened as it is.
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { entriesOf } from '../bot/post.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const file = (...at) => readFileSync(join(here, ...at), 'utf8').replaceAll('\r\n', '\n')
const esc = text => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
/** Data in a page: nothing in it can end the element it is in. */
const data = all => JSON.stringify(all).replaceAll('<', '\\u003c').replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029')
const MAIN = 'https://github.com/samyin999/busy-clawd', WIKI = 'https://samyin999.github.io/busy-clawd/'
const TITLE = 'busy-clawd marketplace'
const ABOUT = 'Animations and costumes for busy-clawd, the small pixel Clawd on Claude Code’s message box, made by the people who have him.'
/** Him in his top hat. Everything is on even numbers, so it is sharp at 16 pixels as well. */
const ICON = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" shape-rendering="crispEdges"><path fill="#d97757" d="M4 10h24v16H4zM0 18h4v4H0zM28 18h4v4h-4zM6 26h2v6H6zM10 26h2v6h-2zM20 26h2v6h-2zM24 26h2v6h-2z"/><path fill="#1f1e1d" d="M8 14h2v4H8zM22 14h2v4h-2z"/><path fill="#5c6178" d="M10 0h12v6H10zM6 8h20v2H6z"/><path fill="#c8323c" d="M10 6h12v2H10z"/></svg>')}`

export const build = ({ posts, out, repo, site, isPreview = false, support = JSON.parse(file('support.json')), hearts = isPreview ? 'here' : JSON.parse(file('hearts.json')).url, share = isPreview ? 'here' : JSON.parse(file('share.json')).url }) => {
  if (support.url === '' && isPreview) support.url = 'https://ko-fi.com/'
  // With nowhere to go for it, nothing asks for support.
  const all = posts.map(({ asks, ...post }) => ({ ...post, ...(asks && support.url !== '' && { asks }) }))
  const mod = file('..', 'clawd', 'page.js').replaceAll('</script', '<\\/script')
  const page = [file('..', 'bot', 'post.mjs').replace(/^export /gm, ''), file('zip.js'), file('player.js'), file('page.js')].join('\n').replaceAll('</script', '<\\/script')
  const [first, second] = [`\n${mod}`, `\n${page}`]
  const sum = text => `'sha256-${createHash('sha256').update(text).digest('base64')}'`
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${TITLE}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src ${sum(first)} ${sum(second)}; connect-src 'self'${[hearts, share].filter(one => /^https?:/.test(one)).map(one => ` ${new URL(one).origin}`).join('')}; img-src data:; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<meta name="description" content="${ABOUT}">
<meta property="og:title" content="${TITLE}">
<meta property="og:description" content="${ABOUT}">
<meta name="theme-color" content="#dbe6df" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#22302a" media="(prefers-color-scheme: dark)">
<link rel="icon" href="${ICON}">
<style>
${file('style.css')}</style>
</head>
<body>
<a class="skip" href="#list">Skip to the list</a>
<header><div class="wrap"><div class="words"><h1>${TITLE}</h1><a href="${MAIN}">Get busy-clawd</a></div></div></header>
<div class="wrap page">
<div class="tools"><div class="find"><div class="on-top"><canvas id="hero" data-most="2" style="--w:96" role="img" aria-label="Clawd stands on the search box"></canvas></div><input id="q" type="search" placeholder="Search" aria-label="Search the marketplace" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"><kbd aria-hidden="true" title="Press / to search">/</kbd></div>
<nav class="row" aria-label="Marketplace"><a class="yours" href="#post">Post yours</a><button id="pause" type="button"><svg viewBox="0 0 14 14" aria-hidden="true"><path d=""/></svg><span></span></button></nav></div>
<main id="main" tabindex="-1">
<noscript><p>The marketplace needs JavaScript. <a href="https://github.com/${repo}/issues?q=label%3Alive">All posts are on GitHub too.</a></p></noscript>
<p class="gone" id="gone" role="status" hidden>That one isn’t here. It may have been taken down, or it is still waiting to be looked at.</p>
<p class="by"><span class="toggle" id="side" role="group" aria-label="Made for"></span><label for="theme">Theme</label><select id="theme"><option value="">all themes</option></select><label for="sort">Sort by</label><select id="sort"><option value="likes">best</option><option value="new">newest</option></select></p>
<div class="cards" id="list" tabindex="-1"></div>
<p class="none" id="none" role="status" hidden></p>
<button id="more" type="button" hidden>Show more</button>
<footer>Free, and always will be. Fan-made, not from Anthropic or any game company. <a href="${WIKI}">Everything he does</a> · <a href="https://github.com/${repo}">Code</a><a id="home" href="${esc(site)}" hidden></a></footer>
</main>
</div>
<div id="missed" class="missed" role="status" popover="manual">Your heart didn’t get through. Try again in a moment.</div>
<dialog id="one" aria-label="One of them"><div class="in"><button type="button" class="close" aria-label="Close">×</button><div id="one-in"></div></div></dialog>
<dialog id="post" aria-labelledby="post-title"><div class="in"><button type="button" class="close" aria-label="Close">×</button><h2 id="post-title">Post yours</h2>
<label id="drop"><input id="files" type="file" accept=".json" multiple><span><strong>Drag your own animation or costume here!</strong><br>or <b>choose a file</b>. <span class="fine">For a team or a whole collection, drop its folder or <button type="button" id="whole">choose a folder</button>.</span></span></label><input id="folder" type="file" webkitdirectory hidden aria-label="Choose a folder">
<div class="about for"><p>Drawn for</p><span class="places" id="for" role="group" aria-label="What it was drawn for"></span></div>
<div id="has"></div>
<div id="result" aria-live="polite"></div>
<div id="thanks" aria-live="polite"></div>
<div id="ask" hidden><h3>Or have Claude share it for you</h3>
<p>Copy this prompt, paste it into your own Claude Code together with what you want to share, and it does the rest.</p>
<div class="buttons"><button type="button" class="main" id="prompt">Copy the prompt</button></div></div>
<div class="end"><p>Nothing made yet? Just ask Claude: <b>make busy-clawd a costume of a beekeeper</b>. Here is <a href="https://github.com/${repo}/blob/main/making/STANDARDS.md" target="_blank" rel="noopener">what makes a good one</a>.</p>
<p>Every post is looked at before it goes up, usually within a day.</p>
<details id="undo" hidden><summary>Take down something you shared</summary><label class="called">The code you were given<input id="code" autocomplete="off" spellcheck="false" maxlength="40"></label><div class="buttons"><button type="button" id="take-down">Take it down</button></div><p class="fine" id="undone" role="status"></p></details></div></div></dialog>
<script type="application/json" id="about">${data({ repo, support, hearts, share })}</script>
${isPreview ? `<script type="application/json" id="posts">${data(all)}</script>\n` : ''}<script>${first}</script>
<script type="module">${second}</script>
</body>
</html>
`
  const kb = Math.round(Buffer.byteLength(html) / 1024)
  if (isPreview) { writeFileSync(out, html); return { kb } }
  rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })
  writeFileSync(join(out, 'index.html'), html)
  writeFileSync(join(out, 'posts.json'), JSON.stringify(all))
  all.forEach(({ n, files }) => entriesOf({ files }).forEach(({ place, slug, data: one }) => {
    mkdirSync(join(out, 'get', String(n), place), { recursive: true })
    // The names were made of small letters, digits and `-` when they were read.
    writeFileSync(join(out, 'get', String(n), place, `${slug}.json`), `${JSON.stringify(one, null, 2)}\n`)
  }))

  return { kb }
}
