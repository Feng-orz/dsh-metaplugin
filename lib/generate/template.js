/**
 * Assembly of generated plugin files. The skeleton is fixed trusted code:
 * model output contributes only a declarative step list and one pure compute
 * function. Steps execute in the trusted runtime (filesystem through the
 * sandbox policy, web through the harness services, confirmation fail-closed);
 * the compute function runs in a worker thread inside a bare vm context with
 * no host globals — arbitrary JavaScript from the model never executes in the
 * Harness process itself.
 */

export const STEP_ACTIONS = ['listDir', 'readText', 'searchWeb', 'fetchWeb', 'confirm', 'writeText']

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/

/** Structural checks for one model-produced design object. */
export function checkDesign(design) {
  const errors = []
  if (typeof design?.name !== 'string' || design.name.trim() === '') errors.push('name 必须是字符串')
  else if (design.name.trim().length > 60) errors.push('name 过长（最多 60 字符）')
  if (typeof design?.description !== 'string' || design.description.trim() === '') errors.push('description 必须是字符串')
  if (typeof design?.callName !== 'string' || !/^[a-z][a-z0-9_]{0,63}$/.test(design.callName)) errors.push('callName 必须是 snake_case 工具名')

  const parameterNames = new Set()
  if (design?.parameters === null || typeof design?.parameters !== 'object' || Array.isArray(design.parameters)) {
    errors.push('parameters 必须是对象映射')
  } else {
    for (const [key, spec] of Object.entries(design.parameters)) {
      if (!IDENTIFIER.test(key)) {
        errors.push(`参数名非法：${key}`)
        continue
      }
      parameterNames.add(key)
      if (!['string', 'number', 'integer', 'boolean', 'array', 'object', 'json'].includes(spec?.type)) {
        errors.push(`参数 ${key} 的类型非法：${String(spec?.type)}`)
      }
    }
  }

  const steps = design?.steps
  if (!Array.isArray(steps) || steps.length === 0) {
    errors.push('steps 必须是非空步骤数组')
  } else {
    const aliases = new Set()
    let sawConfirm = false
    const checkTemplate = (template, allowSteps = false) => {
      if (typeof template !== 'string') return
      for (const match of template.matchAll(/\$\{([a-z]+)\.([A-Za-z0-9_$.]+)\}/g)) {
        const root = match[1]
        const path = match[2]
        if (root === 'args') {
          if (!parameterNames.has(path)) errors.push(`步骤引用了未声明的参数：\${${root}.${path}}`)
        } else if (root === 'steps' && allowSteps) {
          if (!aliases.has(path.split('.')[0])) errors.push(`步骤引用了尚未产生的数据：\${${root}.${path}}`)
        } else {
          errors.push(`步骤引用了不允许的来源：\${${root}.${path}}`)
        }
      }
    }
    for (const step of steps) {
      if (step === null || typeof step !== 'object') {
        errors.push('步骤必须是对象')
        continue
      }
      if (!STEP_ACTIONS.includes(step.action)) {
        errors.push(`未知步骤动作：${String(step.action)}`)
        continue
      }
      if (step.as !== undefined && !IDENTIFIER.test(step.as)) {
        errors.push(`步骤别名非法：${String(step.as)}`)
        continue
      }
      if (step.action === 'listDir' || step.action === 'readText') {
        if (typeof step.as !== 'string') errors.push(`${step.action} 步骤需要 as 别名`)
        checkTemplate(step.path, true)
      } else if (step.action === 'searchWeb') {
        if (typeof step.as !== 'string') errors.push('searchWeb 步骤需要 as 别名')
        checkTemplate(step.query, true)
      } else if (step.action === 'fetchWeb') {
        if (typeof step.as !== 'string') errors.push('fetchWeb 步骤需要 as 别名')
        checkTemplate(step.url, true)
      } else if (step.action === 'confirm') {
        checkTemplate(step.reason, true)
        sawConfirm = true
      } else if (step.action === 'writeText') {
        checkTemplate(step.path, true)
        if (step.content !== null && typeof step.content === 'object' && step.content.$compute === true) {
          // 内容由计算函数提供，无需模板
        } else {
          checkTemplate(step.content, true)
        }
      }
      if (typeof step.as === 'string') aliases.add(step.as)
    }
    if (steps.some((step) => step?.action === 'writeText') && !sawConfirm) {
      errors.push('包含写入步骤的设计必须先有 confirm 步骤')
    }
  }

  if (typeof design?.compute !== 'string' || design.compute.trim() === '') {
    errors.push('compute 不能为空')
  } else {
    try {
      // 只做语法检查，不执行任何模型代码
      new Function(`return (${design.compute})\n`)
    } catch (error) {
      errors.push(`compute 不是合法的函数表达式：${String(error?.message ?? error)}`)
    }
    if (!/function/.test(design.compute.slice(0, 200))) {
      errors.push('compute 必须是一个 function(ctx) 函数表达式')
    }
  }
  return errors
}

/** Reject design fields that must not reach the assembled file. */
export function sanitizeDesign(design) {
  return {
    name: String(design.name).trim(),
    description: String(design.description).trim(),
    callName: String(design.callName).trim(),
    parameters: design.parameters,
    steps: design.steps,
    compute: design.compute.trim(),
  }
}

/** Permissions derived from the actual step list, not from model self-report. */
export function derivePermissions(steps) {
  const permissions = []
  const has = (action) => steps.some((step) => step?.action === action)
  if (has('listDir') || has('readText')) permissions.push('读取文件')
  if (has('writeText')) permissions.push('写入文件（执行前需用户确认，受会话沙箱限制）')
  if (has('searchWeb')) permissions.push('联网搜索')
  if (has('fetchWeb')) permissions.push('抓取网页')
  if (has('confirm')) permissions.push('执行前请求用户确认')
  return permissions
}

export function deriveRiskNotes(steps) {
  const notes = []
  const has = (action) => steps.some((step) => step?.action === action)
  if (has('writeText')) notes.push('会写入文件；每次执行前必须经用户确认，且仅限会话沙箱允许的范围')
  if (has('searchWeb') || has('fetchWeb')) notes.push('会发起网络请求')
  return notes
}

/** The worker-side evaluator: a bare vm context inside a worker thread. */
const WORKER_SOURCE = `
'use strict'
const { parentPort, workerData } = require('node:worker_threads')
const vm = require('node:vm')
const sandbox = Object.create(null)
sandbox.JSON = JSON
sandbox.Math = Math
sandbox.Number = Number
sandbox.String = String
sandbox.Boolean = Boolean
sandbox.Array = Array
sandbox.Object = Object
sandbox.Date = Date
sandbox.RegExp = RegExp
sandbox.Error = Error
sandbox.parseInt = parseInt
sandbox.parseFloat = parseFloat
sandbox.isNaN = isNaN
sandbox.isFinite = isFinite
sandbox.encodeURIComponent = encodeURIComponent
sandbox.decodeURIComponent = decodeURIComponent
sandbox.Infinity = Infinity
sandbox.NaN = NaN
sandbox.undefined = undefined
sandbox.null = null
const context = vm.createContext(sandbox)
try {
  const fn = vm.runInContext('(' + workerData.source + ')', context, { timeout: 2000 })
  const raw = fn(workerData.scope)
  const value = JSON.parse(JSON.stringify(raw))
  parentPort.postMessage({ ok: true, value })
} catch (error) {
  parentPort.postMessage({ ok: false, error: String(error && error.stack ? error.stack : error) })
}
`

const TEMPLATE = `// 由 DSH Metaplugin 生成。骨架为固定受信代码；模型只提供声明式步骤与纯计算函数。
// 计算函数在 worker 线程的裸 vm 上下文中执行（无任何宿主全局），所有副作用
// 由本文件内的受信运行时执行。停用或删除本插件会撤销它注册的全部能力。
import { Worker } from 'node:worker_threads'

export const name = 'metaplugin-generated'
export const inject = ['tools']

export function apply(ctx) {
  const tools = ctx.get('tools')
  if (tools === undefined) throw new Error('Metaplugin 生成插件需要 tools 服务')

  const steps = __STEPS__
  const computeSource = __COMPUTE__
  const toolName = __TOOL_NAME__
  const workerSource = __WORKER_SOURCE__

  function resolveTemplate(template, scope) {
    return String(template).replace(/\\$\\{([a-z]+)\\.([A-Za-z0-9_$.]+)\\}/g, (match, root, path) => {
      let value = root === 'args' ? scope.args : root === 'steps' ? scope.steps : undefined
      if (value === undefined) throw new Error('步骤参数引用了未知来源：' + match)
      for (const part of path.split('.')) {
        if (value === null || value === undefined) throw new Error('步骤参数无法解析：' + match)
        value = value[part]
      }
      if (value === null || value === undefined) throw new Error('步骤参数无法解析：' + match)
      return typeof value === 'string' ? value : JSON.stringify(value)
    })
  }

  function computeInSandbox(scope) {
    return new Promise((resolve, reject) => {
      let settled = false
      const worker = new Worker(workerSource, {
        eval: true,
        workerData: { source: computeSource, scope },
      })
      const timer = setTimeout(() => {
        if (settled) return
        settled = true
        void worker.terminate()
        reject(new Error('计算步骤超时'))
      }, 8000)
      worker.once('message', (message) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        void worker.terminate()
        if (message && message.ok === true) resolve(message.value)
        else reject(new Error('计算步骤失败：' + String(message && message.error)))
      })
      worker.once('error', (error) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        reject(new Error('计算步骤失败：' + String(error && error.stack ? error.stack : error)))
      })
      worker.once('exit', () => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        reject(new Error('计算进程异常退出'))
      })
    })
  }

  // 服务在调用时解析：boot 并发挂载期间，apply 时某些服务可能尚未提供
  async function readTextOp(path, exec) {
    if (typeof path !== 'string' || path.length === 0) throw new Error('readText 路径异常：' + JSON.stringify(path))
    const fs = ctx.get('fs')
    if (!fs) throw new Error('文件服务不可用')
    return await fs.readText(await fs.resolve(path), exec.signal)
  }
  async function listDirOp(path, exec) {
    if (typeof path !== 'string' || path.length === 0) throw new Error('listDir 路径异常：' + JSON.stringify(path))
    const fs = ctx.get('fs')
    if (!fs) throw new Error('文件服务不可用')
    return await fs.listDir(await fs.resolve(path), exec.signal)
  }
  async function searchOp(query, exec) {
    const web = ctx.get('web')
    if (!web) throw new Error('联网服务不可用')
    return await web.search({ query }, exec.signal)
  }
  async function fetchOp(url, exec) {
    const web = ctx.get('web')
    if (!web) throw new Error('联网服务不可用')
    return await web.fetch({ url }, exec.signal)
  }
  async function confirmOp(reason, exec) {
    // fail closed：没有确认服务或没有 Agent 上下文时一律拒绝
    const approval = ctx.get('approval')
    if (!approval) return 'rejected'
    if (!exec.agent) throw new Error('当前调用缺少 Agent 上下文，无法请求确认')
    return await approval.request({ agent: exec.agent, toolName, reason, signal: exec.signal })
  }
  async function writeTextOp(path, content, exec) {
    if (typeof path !== 'string' || path.length === 0) throw new Error('writeText 路径异常：' + JSON.stringify(path))
    const fs = ctx.get('fs')
    if (!fs) throw new Error('文件服务不可用')
    // 按当前会话的沙箱策略执行写入：越界写入会被拒绝
    const sandboxPolicy = ctx.get('sandboxPolicy')
    const policy = sandboxPolicy
      ? sandboxPolicy.resolve({ session: exec.agent ? exec.agent.session : undefined })
      : undefined
    return await fs.writeText(await fs.resolve(path), content, undefined, exec.signal, policy)
  }

  async function runWorkflow(args, exec) {
    if (args === null || typeof args !== 'object') throw new Error('工具参数异常：' + String(args))
    const scope = { args, steps: {} }
    let confirmed = false
    for (const step of steps) {
      if (step.action === 'listDir') {
        scope.steps[step.as] = await listDirOp(resolveTemplate(step.path, scope), exec)
      } else if (step.action === 'readText') {
        scope.steps[step.as] = await readTextOp(resolveTemplate(step.path, scope), exec)
      } else if (step.action === 'searchWeb') {
        scope.steps[step.as] = await searchOp(resolveTemplate(step.query, scope), exec)
      } else if (step.action === 'fetchWeb') {
        scope.steps[step.as] = await fetchOp(resolveTemplate(step.url, scope), exec)
      } else if (step.action === 'confirm') {
        const outcome = await confirmOp(resolveTemplate(step.reason, scope), exec)
        if (outcome !== 'allowed-once') throw new Error('用户未确认该操作，已停止执行')
        confirmed = true
      } else if (step.action === 'writeText') {
        if (!confirmed) throw new Error('写入步骤需要先通过用户确认')
        const content = step.content !== null && typeof step.content === 'object' && step.content.$compute === true
          ? String(await computeInSandbox(scope))
          : resolveTemplate(step.content, scope)
        await writeTextOp(resolveTemplate(step.path, scope), content, exec)
      } else {
        throw new Error('未知步骤：' + String(step.action))
      }
    }
    return await computeInSandbox(scope)
  }

  const parameterSpec = __PARAMETERS__
  const specEntries = Object.entries(parameterSpec)
  const parameters = specEntries.length === 0
    ? {}
    : {
        type: 'object',
        properties: Object.fromEntries(specEntries.map(([key, spec]) => [
          key,
          { type: spec.type === 'json' ? undefined : spec.type, description: spec.description },
        ])),
        required: specEntries.filter(([, spec]) => spec.required === true).map(([key]) => key),
      }

  ctx.effect(() => ctx.tools.register({
    name: toolName,
    description: __DESCRIPTION__,
    parameters,
    output: {
      schema: {},
      render: (args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }],
    },
    async execute(args, exec) {
      return await runWorkflow(args, exec)
    },
  }))
}
`

function jsonLiteral(value) {
  return JSON.stringify(value, null, 2)
}

/** Assemble the generated plugin file from a checked, sanitized design. */
export function assemblePluginCode(design) {
  const code = TEMPLATE
    .replace('__STEPS__', jsonLiteral(design.steps))
    .replace('__COMPUTE__', jsonLiteral(design.compute))
    .replace('__WORKER_SOURCE__', jsonLiteral(WORKER_SOURCE))
    .replace('__TOOL_NAME__', jsonLiteral(design.callName))
    .replace('__DESCRIPTION__', jsonLiteral(design.description))
    .replace('__PARAMETERS__', jsonLiteral(design.parameters))
  if (/__[A-Z_]+__/.test(code)) {
    throw new Error('模板占位符未完全填充')
  }
  return code
}
