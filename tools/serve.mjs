// The page as GitHub would have it, made from the examples, at the address given.
import { createServer } from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import * as Mod from '../clawd/reader.mjs'
import { readPost } from '../bot/post.mjs'
import { seedsIn } from '../bot/seed.mjs'
import { build } from '../site/build.mjs'
import { examplesIn } from './examples.mjs'
const THEME = { Muffins: 'food', sushi: 'food', shark: 'animals' }
const posts = examplesIn('examples').map(({ name, files }, i) => ({ n: i + 1, by: 'samyin999', at: '2026-12-30T00:00:00Z', likes: i % 4, ...(name === 'broke' && { asks: true }), ...readPost(Mod, { theme: THEME[name], files }).is }))
const nasty = JSON.stringify({ ...JSON.parse(readFileSync('examples/costumes-desktop/shark.json', 'utf8')), name: '<img src=x onerror=a()>' })
posts.push({ n: 99, by: 'nasty', at: '2026-12-30T00:00:00Z', likes: 1, ...readPost(Mod, { files: [{ name: 'x', text: nasty }] }).is })
// And a collection, out of the folders of somebody else.
const his = seedsIn(Mod, 'examples').find(({ is }) => is.kind === 'collection')
posts.push({ n: 100, by: his.by, at: '2026-12-31T00:00:00Z', likes: 0, ...his.is })
// With CHARACTER=1 there is a character as well, for tools/character-use.mjs.
if (process.env.CHARACTER) { const at = [{ show: 'stand', takes: 9 }]; posts.push({ n: 101, by: 'kim', at: '2026-12-31T00:00:00Z', likes: 0, ...readPost(Mod, { files: [{ name: 'tin-dog.json', text: JSON.stringify({ name: 'Tin Dog', character: { pictures: { stand: ['kkkkkkkkkkkk', 'kllllllllllk', 'kk........kk'] }, animations: { working: at }, clawd: { idle: at, working: at, finish: at } } }) }] }).is }) }
build({ posts, out: 'work/site', repo: 'samyin999/busy-clawd-marketplace', site: 'http://127.0.0.1:17012/', support: { name: 'Ko-fi', url: 'https://ko-fi.com/' }, hearts: process.env.HEARTS ?? 'here', share: process.env.SHARE ?? 'http://127.0.0.1:17016/' })
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json' }
createServer((q, a) => { const p = join('work/site', normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/[\\/]$/, '/index.html')); if (!existsSync(p) || statSync(p).isDirectory()) { a.writeHead(404); return a.end() } a.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'text/plain' }); a.end(readFileSync(p)) }).listen(17012, '127.0.0.1', () => console.log('up', posts.length))
