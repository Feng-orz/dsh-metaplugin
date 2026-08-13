import { test } from 'node:test'
import assert from 'node:assert/strict'
import { assemblePluginCode, checkDesign, sanitizeDesign, derivePermissions, deriveRiskNotes } from '../lib/generate/template.js'

const VALID_DESIGN = {
  name: '目录统计器',
  description: '统计目录下各类型文件数量',
  callName: 'count_files',
  parameters: {
    directory: { type: 'string', required: true, description: '项目目录' },
  },
  steps: [
    { action: 'listDir', path: '${args.directory}', as: 'files' },
  ],
  compute: `function(ctx) {
  return { count: ctx.steps.files.length }
}`,
}

const WRITE_DESIGN = {
  ...VALID_DESIGN,
  callName: 'write_report',
  parameters: {
    directory: { type: 'string', required: true, description: '项目目录' },
    reportPath: { type: 'string', required: true, description: '报告路径' },
  },
  steps: [
    { action: 'listDir', path: '${args.directory}', as: 'files' },
    { action: 'confirm', reason: '将写入报告 ${args.reportPath}' },
    { action: 'writeText', path: '${args.reportPath}', content: { $compute: true } },
  ],
  compute: `function(ctx) {
  return String(ctx.steps.files.length)
}`,
}

test('checkDesign accepts a valid read-only design', () => {
  assert.deepEqual(checkDesign(VALID_DESIGN), [])
})

test('checkDesign accepts a valid write design with confirm', () => {
  assert.deepEqual(checkDesign(WRITE_DESIGN), [])
})

test('checkDesign rejects writes without a confirm step', () => {
  const noConfirm = {
    ...WRITE_DESIGN,
    steps: WRITE_DESIGN.steps.filter((step) => step.action !== 'confirm'),
  }
  const errors = checkDesign(noConfirm)
  assert.ok(errors.some((error) => error.includes('confirm')))
})

test('checkDesign rejects unknown actions and bad references', () => {
  const bad = {
    ...VALID_DESIGN,
    steps: [{ action: 'exec', command: 'rm -rf' }, { action: 'listDir', path: '${args.missing}', as: 'x' }],
  }
  const errors = checkDesign(bad)
  assert.ok(errors.some((error) => error.includes('未知步骤动作')))
  assert.ok(errors.some((error) => error.includes('未声明的参数')))
})

test('checkDesign rejects references to steps not yet produced', () => {
  const bad = {
    ...VALID_DESIGN,
    steps: [{ action: 'readText', path: '${steps.later.name}', as: 'x' }, { action: 'listDir', path: '${args.directory}', as: 'later' }],
  }
  const errors = checkDesign(bad)
  assert.ok(errors.some((error) => error.includes('尚未产生')))
})

test('checkDesign rejects non-function or unparseable compute', () => {
  const badCompute = { ...VALID_DESIGN, compute: 'return 1' }
  assert.ok(checkDesign(badCompute).some((error) => error.includes('function')))
  const broken = { ...VALID_DESIGN, compute: 'function(ctx) { return' }
  assert.ok(checkDesign(broken).some((error) => error.includes('函数表达式')))
})

test('checkDesign rejects invalid parameter names and types', () => {
  const badName = {
    ...VALID_DESIGN,
    parameters: { 'bad name': { type: 'string', description: 'x' } },
  }
  assert.ok(checkDesign(badName).some((error) => error.includes('参数名非法')))
  const badType = {
    ...VALID_DESIGN,
    parameters: { directory: { type: 'file', description: 'x' } },
  }
  assert.ok(checkDesign(badType).some((error) => error.includes('类型非法')))
})

test('assemblePluginCode fills every slot and keeps steps and compute', () => {
  const code = assemblePluginCode(sanitizeDesign(WRITE_DESIGN))
  assert.ok(!/__[A-Z_]+__/.test(code))
  assert.ok(code.includes('"write_report"'))
  assert.ok(code.includes('count_files') === false)
  assert.ok(code.includes('统计目录下各类型文件数量'))
  assert.ok(code.includes('"listDir"'))
  assert.ok(code.includes('node:worker_threads'))
  assert.ok(code.includes('vm.createContext'))
})

test('derivePermissions comes from the actual steps, not self-report', () => {
  const read = derivePermissions(VALID_DESIGN.steps)
  assert.deepEqual(read, ['读取文件'])
  const write = derivePermissions(WRITE_DESIGN.steps)
  assert.ok(write.includes('读取文件'))
  assert.ok(write.includes('写入文件（执行前需用户确认，受会话沙箱限制）'))
  assert.ok(write.includes('执行前请求用户确认'))
})

test('deriveRiskNotes reflects writes and network', () => {
  assert.deepEqual(deriveRiskNotes(VALID_DESIGN.steps), [])
  const write = deriveRiskNotes(WRITE_DESIGN.steps)
  assert.ok(write.some((note) => note.includes('写入文件')))
})

test('a design with search and fetch derives network permissions', () => {
  const network = {
    ...VALID_DESIGN,
    steps: [
      { action: 'searchWeb', query: '${args.directory}', as: 'results' },
      { action: 'fetchWeb', url: '${args.directory}', as: 'page' },
    ],
  }
  const permissions = derivePermissions(network.steps)
  assert.ok(permissions.includes('联网搜索'))
  assert.ok(permissions.includes('抓取网页'))
})
