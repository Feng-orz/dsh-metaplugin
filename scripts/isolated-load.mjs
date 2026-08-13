/**
 * Standalone verification of the isolated load test:
 *   node scripts/isolated-load.mjs [harnessBin]
 * Assembles a minimal generated plugin (no model involved) and boots a
 * throwaway Harness to prove the plugin activates, registers its tool,
 * executes real behavior (a read-only workflow over a sample file), and
 * unregisters the tool on removal.
 */
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runIsolatedLoadTest } from '../lib/isolated/run.js'
import { assemblePluginCode } from '../lib/generate/template.js'

const harnessBin = process.argv[2] ?? 'D:/Ai/Ai Code/DeepSeek Harness/node_modules/@deepseek-ai/dsh/lib/bin.js'

const sampleDir = await mkdtemp(join(tmpdir(), 'metaplugin-sample-'))
await writeFile(join(sampleDir, 'note.txt'), 'hello from sample', 'utf8')
await mkdir(join(sampleDir, 'sub'))

const design = {
  name: '测试插件',
  description: '隔离加载测试用的最小插件',
  callName: 'isolated_probe',
  parameters: {
    directory: { type: 'string', required: true, description: '要列出的目录' },
  },
  steps: [
    { action: 'listDir', path: '${args.directory}', as: 'files' },
  ],
  compute: `function(ctx) {
  const count = ctx.steps.files.length
  return { message: 'isolated-load-ok', count }
}`,
}

const code = assemblePluginCode(design)
console.log('--- starting isolated load test (behavior: success) ---')

const started = Date.now()
const result = await runIsolatedLoadTest({
  pluginCode: code,
  toolName: 'isolated_probe',
  harnessBin,
  timeoutMs: 120000,
  keepOnFailure: true,
  behavior: { kind: 'success', sampleArgs: { directory: sampleDir.replace(/\\/g, '/') } },
})
console.log('elapsed ms:', Date.now() - started)
console.log('result:', JSON.stringify(result.report, null, 2))
await rm(sampleDir, { recursive: true, force: true })
if (result.tempHome) console.log('kept temp home for inspection:', result.tempHome)
process.exit(result.ok ? 0 : 1)
