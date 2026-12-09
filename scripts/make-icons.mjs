// Generates the PWA icons (a Blip on the indigo background) as PNGs.
// Run: node scripts/make-icons.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const BG = [0x16, 0x14, 0x2b]
const OUT = [0x2a, 0x21, 0x40]
const BODY = [0xff, 0xe2, 0x7a]
const SHINE = [0xff, 0xf3, 0xb8]
const SPARK = [0xff, 0xc9, 0x4d]
const EYE = [0x1b, 0x15, 0x30]
const BLUSH = [0xff, 0x9a, 0x8b]

function blip() {
  const g = Array.from({ length: 16 }, () => Array(16).fill(null))
  const inEllipse = (x, y, cx, cy, rx, ry) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      if (inEllipse(x, y, 8, 9.5, 5.5, 5)) g[y][x] = BODY
      if (inEllipse(x, y, 6.5, 8, 2, 1.5)) g[y][x] = SHINE
    }
  g[2][8] = SPARK; g[3][8] = SPARK; g[1][7] = SPARK; g[1][9] = SPARK
  const out = g.map((r) => r.slice())
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++)
      if (!g[y][x] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy]?.[x + dx])) out[y][x] = OUT
  out[9][6] = EYE; out[10][6] = EYE; out[9][9] = EYE; out[10][9] = EYE
  out[12][7] = EYE; out[12][8] = EYE
  out[11][4] = BLUSH; out[11][11] = BLUSH
  return out
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}

function png(size, padding) {
  const art = blip()
  const inner = size - padding * 2
  const scale = inner / 16
  const raw = Buffer.alloc((size * 3 + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0
    for (let x = 0; x < size; x++) {
      const ax = Math.floor((x - padding) / scale)
      const ay = Math.floor((y - padding) / scale)
      const c = art[ay]?.[ax] ?? BG
      const i = y * (size * 3 + 1) + 1 + x * 3
      raw[i] = c[0]; raw[i + 1] = c[1]; raw[i + 2] = c[2]
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

mkdirSync('public/icons', { recursive: true })
writeFileSync('public/icons/icon-192.png', png(192, 16))
writeFileSync('public/icons/icon-512.png', png(512, 32))
writeFileSync('public/icons/icon-512-maskable.png', png(512, 96))
writeFileSync('public/icons/apple-touch-icon.png', png(180, 20))
console.log('icons written')
