import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const source = join(root, 'src-tauri', 'site-bundle')
const output = join(root, 'src-tauri', 'site-pack.bin')

function walk(dir, files) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path, files)
    else files.push(path)
  }
}

const files = []
walk(source, files)
files.sort()

const chunks = [Buffer.from('SCHD1')]
const count = Buffer.alloc(4)
count.writeUInt32LE(files.length)
chunks.push(count)

for (const file of files) {
  const rel = relative(source, file).split('\\').join('/')
  if (!rel || rel.includes('..')) throw new Error(`bad site path: ${rel}`)
  const name = Buffer.from(rel)
  const data = readFileSync(file)
  const header = Buffer.alloc(2 + name.length + 4)
  header.writeUInt16LE(name.length, 0)
  name.copy(header, 2)
  header.writeUInt32LE(data.length, 2 + name.length)
  chunks.push(header, data)
}

writeFileSync(output, Buffer.concat(chunks))
console.log(`Packed ${files.length} site files`)
