import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { brotliDecompressSync } from 'node:zlib'
import path from 'node:path'

const root = process.cwd()

const source = path.join(
  root,
  'node_modules',
  '@scalar',
  'java-fmt',
  'java_fmt.wasm.br'
)

const destinationFolder = path.join(root, 'public', 'assets')
const destination = path.join(destinationFolder, 'java_fmt.wasm')

try {
  const compressed = await readFile(source)
  const uncompressed = brotliDecompressSync(compressed)

  await mkdir(destinationFolder, { recursive: true })
  await writeFile(destination, uncompressed)

  console.log('Java formatter prepared successfully.')
} catch (error) {
  console.error('Could not prepare Java formatter:', error)
  process.exit(1)
}