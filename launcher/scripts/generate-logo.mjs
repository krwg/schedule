import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const icons = join(root, 'src-tauri', 'icons')
const assets = join(root, 'src', 'assets')

function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) {
    c ^= b
    for (let i = 0; i < 8; i += 1) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0)
  }
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length)
  out.writeUInt32BE(data.length, 0)
  out.write(type, 4)
  data.copy(out, 8)
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length)
  return out
}

function png(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y += 1) {
    const row = y * (width * 4 + 1)
    raw[row] = 0
    rgba.copy(raw, row + 1, y * width * 4, (y + 1) * width * 4)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

function createCanvas(size) {
  const data = Buffer.alloc(size * size * 4)
  const set = (x, y, v, a = 255) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return
    const i = (y * size + x) * 4
    data[i] = v
    data[i + 1] = v
    data[i + 2] = v
    data[i + 3] = a
  }
  return {
    size,
    data,
    fill(v) {
      for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) set(x, y, v)
    },
    clear() {
      data.fill(0)
    },
    rect(x, y, w, h, v) {
      const x0 = Math.round(x)
      const y0 = Math.round(y)
      const x1 = Math.round(x + w)
      const y1 = Math.round(y + h)
      for (let yy = y0; yy < y1; yy += 1) for (let xx = x0; xx < x1; xx += 1) set(xx, yy, v)
    },
    roundRect(x, y, w, h, r, v) {
      const x0 = Math.round(x)
      const y0 = Math.round(y)
      const x1 = Math.round(x + w)
      const y1 = Math.round(y + h)
      const rr = Math.max(1, Math.round(r))
      for (let yy = y0; yy < y1; yy += 1) {
        for (let xx = x0; xx < x1; xx += 1) {
          const dx = xx < x0 + rr ? x0 + rr - xx : xx >= x1 - rr ? xx - (x1 - rr - 1) : 0
          const dy = yy < y0 + rr ? y0 + rr - yy : yy >= y1 - rr ? yy - (y1 - rr - 1) : 0
          if (dx * dx + dy * dy <= rr * rr) set(xx, yy, v)
        }
      }
    },
    strokeRoundRect(x, y, w, h, r, t, v) {
      this.roundRect(x, y, w, h, r, v)
      this.roundRect(x + t, y + t, w - t * 2, h - t * 2, Math.max(1, r - t), v === 0 ? 255 : 0)
    },
  }
}

function drawCalendar(size) {
  const c = createCanvas(size)
  const u = size / 256
  c.clear()
  c.roundRect(8 * u, 8 * u, 240 * u, 240 * u, 52 * u, 255)
  c.roundRect(18 * u, 18 * u, 220 * u, 220 * u, 44 * u, 0)
  c.roundRect(28 * u, 28 * u, 200 * u, 200 * u, 36 * u, 255)

  const pageX = 52 * u
  const pageY = 58 * u
  const pageW = 152 * u
  const pageH = 146 * u
  const stroke = Math.max(2, Math.round(6 * u))
  c.strokeRoundRect(pageX, pageY, pageW, pageH, 14 * u, stroke, 0)
  c.rect(pageX + stroke, pageY + stroke, pageW - stroke * 2, 28 * u, 0)

  const ringW = Math.max(3, Math.round(8 * u))
  const ringH = 22 * u
  c.roundRect(pageX + 34 * u, pageY - 12 * u, ringW, ringH, ringW / 2, 0)
  c.roundRect(pageX + pageW - 34 * u - ringW, pageY - 12 * u, ringW, ringH, ringW / 2, 0)

  const gridX = pageX + 14 * u
  const gridY = pageY + 44 * u
  const gap = Math.max(1, Math.round(4 * u))
  const cell = Math.floor((pageW - 28 * u - gap * 6) / 7)
  const work = new Set([2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 16, 17, 18, 19, 20])
  for (let i = 0; i < 28; i += 1) {
    const col = i % 7
    const row = Math.floor(i / 7)
    const x = gridX + col * (cell + gap)
    const y = gridY + row * (cell + gap)
    if (work.has(i)) c.rect(x, y, cell, cell, 0)
    else {
      const t = Math.max(1, Math.round(2 * u))
      c.rect(x, y, cell, t, 0)
      c.rect(x, y + cell - t, cell, t, 0)
      c.rect(x, y, t, cell, 0)
      c.rect(x + cell - t, y, t, cell, 0)
    }
  }
  return c.data
}

function resize(src, srcSize, dstSize) {
  const out = Buffer.alloc(dstSize * dstSize * 4)
  for (let y = 0; y < dstSize; y += 1) {
    for (let x = 0; x < dstSize; x += 1) {
      const x0 = Math.floor((x * srcSize) / dstSize)
      const y0 = Math.floor((y * srcSize) / dstSize)
      const x1 = Math.max(x0 + 1, Math.floor(((x + 1) * srcSize) / dstSize))
      const y1 = Math.max(y0 + 1, Math.floor(((y + 1) * srcSize) / dstSize))
      let sum = 0
      let alpha = 0
      let n = 0
      for (let yy = y0; yy < y1; yy += 1) {
        for (let xx = x0; xx < x1; xx += 1) {
          const si = (yy * srcSize + xx) * 4
          const a = src[si + 3]
          sum += src[si] * a
          alpha += a
          n += 1
        }
      }
      const v = alpha ? Math.round(sum / alpha) : 0
      const i = (y * dstSize + x) * 4
      out[i] = v
      out[i + 1] = v
      out[i + 2] = v
      out[i + 3] = Math.round(alpha / n)
    }
  }
  return out
}

function ico(images) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)
  const entries = []
  let offset = 6 + images.length * 16
  for (const image of images) {
    const entry = Buffer.alloc(16)
    entry[0] = image.size >= 256 ? 0 : image.size
    entry[1] = image.size >= 256 ? 0 : image.size
    entry.writeUInt16LE(1, 4)
    entry.writeUInt16LE(32, 6)
    entry.writeUInt32LE(image.png.length, 8)
    entry.writeUInt32LE(offset, 12)
    entries.push(entry)
    offset += image.png.length
  }
  return Buffer.concat([header, ...entries, ...images.map((image) => image.png)])
}

const pub = join(root, 'public')
mkdirSync(icons, { recursive: true })
mkdirSync(assets, { recursive: true })
mkdirSync(pub, { recursive: true })

const master = drawCalendar(512)
const png512 = png(512, 512, master)
const sizes = [32, 48, 64, 128, 256]
const rendered = sizes.map((size) => {
  const rgba = size === 512 ? master : resize(master, 512, size)
  return { size, png: png(size, size, rgba) }
})

writeFileSync(join(assets, 'logo.png'), png512)
writeFileSync(join(pub, 'logo.png'), png512)
writeFileSync(join(icons, 'icon.png'), png512)
writeFileSync(join(icons, '32x32.png'), rendered.find((item) => item.size === 32).png)
writeFileSync(join(icons, '128x128.png'), rendered.find((item) => item.size === 128).png)
writeFileSync(join(icons, '128x128@2x.png'), rendered.find((item) => item.size === 256).png)
writeFileSync(
  join(icons, 'icon.ico'),
  ico(rendered.filter((item) => [32, 48, 64, 128, 256].includes(item.size))),
)

function icns(chunks) {
  const body = Buffer.concat(
    chunks.map(({ type, png: data }) => {
      const head = Buffer.alloc(8)
      head.write(type, 0)
      head.writeUInt32BE(8 + data.length, 4)
      return Buffer.concat([head, data])
    }),
  )
  const head = Buffer.alloc(8)
  head.write('icns', 0)
  head.writeUInt32BE(8 + body.length, 4)
  return Buffer.concat([head, body])
}

const png128 = rendered.find((item) => item.size === 128).png
const png256 = rendered.find((item) => item.size === 256).png
writeFileSync(
  join(icons, 'icon.icns'),
  icns([
    { type: 'ic07', png: png128 },
    { type: 'ic08', png: png256 },
    { type: 'ic09', png: png512 },
    { type: 'ic13', png: png256 },
    { type: 'ic14', png: png512 },
  ]),
)

console.log('generated black-and-white calendar logo')
