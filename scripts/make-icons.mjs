// Generates the TabMind PNG icons (no image dependencies needed).
// Usage: node scripts/make-icons.mjs
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const outDir = resolve(import.meta.dirname, '..', 'public', 'icons')
mkdirSync(outDir, { recursive: true })

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}

function png(size) {
  const px = new Uint8Array(size * size * 4)
  const r = size * 0.22 // corner radius
  const inRoundedRect = (x, y, x0, y0, x1, y1, rad) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return false
    const cx = Math.min(Math.max(x, x0 + rad), x1 - rad)
    const cy = Math.min(Math.max(y, y0 + rad), y1 - rad)
    return (x - cx) ** 2 + (y - cy) ** 2 <= rad ** 2
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4
      const fx = x + 0.5
      const fy = y + 0.5
      if (!inRoundedRect(fx, fy, 0, 0, size, size, r)) continue
      // indigo → violet diagonal gradient
      const t = (fx + fy) / (2 * size)
      let R = Math.round(79 + (124 - 79) * t)
      let G = Math.round(70 + (58 - 70) * t)
      let B = Math.round(229 + (237 - 229) * t)
      // three stacked white "tabs", offset like cards
      const s = size
      const cards = [
        [0.2, 0.22, 0.62, 0.42],
        [0.28, 0.42, 0.72, 0.6],
        [0.36, 0.6, 0.8, 0.78],
      ]
      for (const [a, b, c, d] of cards) {
        if (inRoundedRect(fx, fy, a * s, b * s, c * s, d * s - s * 0.03, s * 0.05)) {
          R = G = B = 255
        }
      }
      px[i] = R
      px[i + 1] = G
      px[i + 2] = B
      px[i + 3] = 255
    }
  }
  const raw = Buffer.alloc(size * (size * 4 + 1))
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0
    Buffer.from(px.buffer, y * size * 4, size * 4).copy(raw, y * (size * 4 + 1) + 1)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

for (const size of [16, 32, 48, 128]) {
  writeFileSync(resolve(outDir, `icon${size}.png`), png(size))
}
console.log('Icons written to', outDir)
