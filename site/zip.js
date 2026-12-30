/** A .zip of a few small texts, as they are. */
const zip = files => {
  const CRC = Array.from({ length: 256 }, (_, n) => { for (let i = 0; i < 8; i++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1; return n >>> 0 })
  const sumOf = bytes => (bytes.reduce((sum, one) => CRC[(sum ^ one) & 255] ^ (sum >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0
  const numbers = all => new Uint8Array(all.flatMap(([value, size]) => Array.from({ length: size }, (_, i) => (value >>> (8 * i)) & 255)))
  const [parts, ends] = [[], []]
  let at = 0
  files.forEach(({ name, text }) => {
    const [title, bytes] = [name, text].map(one => new TextEncoder().encode(one))
    // Version, names in UTF-8, not packed, the first of January 1980.
    const both = [[20, 2], [0x800, 2], [0, 2], [0, 2], [33, 2], [sumOf(bytes), 4], [bytes.length, 4], [bytes.length, 4], [title.length, 2], [0, 2]]
    const head = numbers([[0x04034b50, 4], ...both])
    parts.push(head, title, bytes)
    ends.push(numbers([[0x02014b50, 4], [20, 2], ...both, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]]), title)
    at += head.length + title.length + bytes.length
  })
  const size = ends.reduce((sum, { length }) => sum + length, 0)
  return new Blob([...parts, ...ends, numbers([[0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [size, 4], [at, 4], [0, 2]])])
}
