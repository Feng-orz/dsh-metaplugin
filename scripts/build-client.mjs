import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const remote = await build({
  entryPoints: [join(root, 'src', 'remote-client.js')],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
  minify: false,
  write: false,
})
const main = await readFile(join(root, 'src', 'client-main.js'), 'utf8')
const output = `${remote.outputFiles[0].text}\n${main}`.replace(/[ \t]+$/gm, '')
await writeFile(join(root, 'lib', 'client.js'), output, 'utf8')
