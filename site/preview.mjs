// The page with only what it begins with, as one file to look at: node site/preview.mjs
import * as Mod from '../clawd/reader.mjs'
import { seedsIn } from '../bot/seed.mjs'
import { NOTES } from '../bot/post.mjs'
import { build } from './build.mjs'

const posts = seedsIn(Mod, 'examples').map(({ by = 'samyin999', labels, is }, i) => {
  const note = labels.find(label => Object.hasOwn(NOTES, label))
  return { n: i + 1, by, at: '2026-12-30T00:00:00Z', likes: 0, ...(labels.includes('support') && { asks: true }), ...(note && { note }), ...is }
})
const { kb } = build({ posts, out: process.argv[2] ?? 'preview.html', repo: 'samyin999/busy-clawd-marketplace', site: 'https://samyin999.github.io/busy-clawd-marketplace/', isPreview: true })
console.log(`${posts.length} posts, ${kb} KB: ${posts.map(({ name, kind }) => `${name} (${kind})`).join(', ')}`)
