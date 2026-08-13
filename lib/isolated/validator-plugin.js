// 受信验证器：运行在隔离的 Harness 进程中，验证 Metaplugin 生成/管理的插件条目。
// 报告是分阶段的：每次实例把当前阶段结果追加进 report.json 的 phases 数组。
// disposeCheck 会把"去掉目标条目"的补丁写回配置——这同时替换验证器自身的配置并重启它，
// 所以第二阶段由重启后的验证器实例（expect: 'absent'）完成并汇总 ok。
// 通过条目 config 传入：entryId、toolName（空则不查工具）、expect（active|disabled|absent）、
// behavior（真实执行工具：{ kind: execute|success|reject, sampleArgs, expectNoWrite }）、
// reportPath、patchPath、patchWithoutTargetPath、timeoutMs。
import { readFileSync, writeFileSync } from 'node:fs'

export const name = 'metaplugin-isolated-validator'
export const inject = ['loader', 'tools', 'timer']

function readReport(reportPath) {
  try {
    const parsed = JSON.parse(readFileSync(reportPath, 'utf8'))
    return Array.isArray(parsed.phases) ? parsed : { phases: [] }
  } catch {
    return { phases: [] }
  }
}

function computeOk(phases) {
  let ok = true
  const active = phases.find((phase) => phase.name === 'active')
  if (active !== undefined) {
    ok = ok && active.active === true && active.toolRegistered === true
    if (active.behavior !== undefined) {
      const behavior = active.behavior
      ok = ok && behavior.settled === true
      if (behavior.kind === 'success') ok = ok && behavior.outcome === 'resolved'
      if (behavior.kind === 'reject') ok = ok && behavior.outcome === 'rejected'
      if (behavior.expectNoWrite === true) ok = ok && behavior.noWriteAbsent === true
    }
  }
  const absent = phases.find((phase) => phase.name === 'absent')
  if (absent !== undefined) {
    ok = ok && absent.targetGone === true
    if (absent.toolAfterRemove !== undefined) ok = ok && absent.toolAfterRemove === false
  }
  const disabled = phases.find((phase) => phase.name === 'disabled')
  if (disabled !== undefined) {
    ok = ok && disabled.disabledSeen === true
  }
  return ok
}

export function apply(ctx, config) {
  const {
    entryId,
    toolName,
    expect = 'active',
    behavior,
    reportPath,
    patchPath,
    patchWithoutTargetPath,
    timeoutMs = 45000,
  } = config ?? {}
  const meta = {
    entryId,
    toolName,
    expect,
    startedAt: new Date().toISOString(),
    polls: 0,
    lastState: null,
  }
  const appendPhase = (phase) => {
    const report = readReport(reportPath)
    report.phases.push(phase)
    report.ok = computeOk(report.phases)
    report.meta = {
      ...meta,
      metapluginService: ctx.get('metaplugin') !== undefined,
      metapluginEntries: Array.from(ctx.loader.entries(), (item) =>
        String(item.options.name).includes('metaplugin')
          ? { id: item.id, name: item.options.name, state: item.fiber ? item.fiber.state : null, disabled: item.disabled }
          : null,
      ).filter(Boolean),
    }
    writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf8')
    return report
  }
  const finish = (phase) => {
    // 等待 loader 任务静默后再落盘：boot 并发挂载期间读取服务会误报缺席
    waitFor(() => ctx.loader.getTasks().length === 0, 200, 15000, (settled) => {
      const report = appendPhase(phase)
      report.settled = settled
      writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf8')
      process.exit(report.ok === true ? 0 : 1)
    })
  }
  const findTarget = () => {
    for (const item of ctx.loader.entries()) {
      if (item.options.id === entryId) return item
    }
    return undefined
  }
  const checkTool = typeof toolName === 'string' && toolName !== ''
  const toolGone = () => !checkTool || ctx.tools.get(toolName) === undefined
  const waitFor = (predicate, delayMs, remainingMs, done) => {
    if (predicate()) return done(true)
    if (remainingMs <= 0) return done(false)
    ctx.setTimeout(() => waitFor(predicate, delayMs, remainingMs - delayMs, done), delayMs)
  }

  if (expect === 'absent') {
    waitFor(() => findTarget() === undefined && toolGone(), 300, 20000, () => {
      const toolAfterRemove = checkTool ? ctx.tools.get(toolName) !== undefined : undefined
      finish({
        name: 'absent',
        targetGone: findTarget() === undefined,
        ...(toolAfterRemove !== undefined ? { toolAfterRemove } : {}),
      })
    })
    return
  }

  /** 真实执行工具行为：返回 { settled, outcome, error, noWriteAbsent }。 */
  async function runBehavior() {
    const definition = ctx.tools.get(toolName)
    if (definition === undefined) return { settled: false, error: '工具未注册，无法执行行为测试' }
    const sampleArgs = behavior?.sampleArgs ?? {}
    const exec = {
      name: toolName,
      callId: 'metaplugin-test-call',
      rootCallId: 'metaplugin-test-call',
      arguments: sampleArgs,
      agent: null,
      signal: new AbortController().signal,
    }
    let outcome = 'resolved'
    let error = null
    let value = null
    try {
      value = await definition.execute(sampleArgs, exec)
    } catch (caught) {
      outcome = 'rejected'
      error = String(caught && caught.message ? caught.message : caught)
    }
    let noWriteAbsent = undefined
    if (typeof behavior?.expectNoWrite === 'string') {
      try {
        readFileSync(behavior.expectNoWrite)
        noWriteAbsent = false
      } catch {
        noWriteAbsent = true
      }
    }
    return {
      settled: true,
      kind: behavior?.kind ?? 'execute',
      outcome,
      error,
      value: value === undefined ? null : JSON.stringify(value).slice(0, 500),
      argsSnapshot: JSON.stringify(sampleArgs).slice(0, 300),
      ...(noWriteAbsent !== undefined ? { expectNoWrite: true, noWriteAbsent } : {}),
    }
  }

  const poll = () => {
    meta.polls += 1
    const entry = findTarget()
    if (entry === undefined) {
      ctx.setTimeout(poll, 200)
      return
    }
    if (entry.fiber === undefined) {
      if (expect === 'disabled') {
        finish({ name: 'disabled', disabledSeen: true })
        return
      }
      meta.lastState = 'no-fiber'
      ctx.setTimeout(poll, 200)
      return
    }
    meta.lastState = entry.fiber.state
    if (entry.fiber.state === 2) {
      if (expect === 'disabled') {
        finish({ name: 'disabled', disabledSeen: false, unexpectedActive: true })
        return
      }
      const toolRegistered = checkTool ? ctx.tools.get(toolName) !== undefined : true
      const phase = { name: 'active', active: true, toolRegistered }
      const proceed = () => {
        if (patchPath !== undefined && patchWithoutTargetPath !== undefined) {
          try {
            const without = readFileSync(patchWithoutTargetPath, 'utf8')
            writeFileSync(patchPath, without, 'utf8')
          } catch (error) {
            finish({ name: 'active', active: true, toolRegistered, rewriteError: String(error && error.stack ? error.stack : error) })
            return
          }
        } else {
          finish({ name: 'active', active: true, toolRegistered })
        }
      }
      if (behavior !== undefined && checkTool && toolRegistered) {
        runBehavior().then((result) => {
          appendPhase({ ...phase, behavior: result })
          proceed()
        })
        return
      }
      appendPhase(phase)
      proceed()
      return
    }
    if (entry.fiber.state === 3) {
      entry.fiber.await().then(
        () => finish({ name: 'active', active: false, failed: true }),
        (error) => finish({ name: 'active', active: false, failed: true, error: String(error && error.stack ? error.stack : error) }),
      )
      return
    }
    ctx.setTimeout(poll, 200)
  }
  ctx.setTimeout(() => finish({ name: 'timeout', timeout: true }), timeoutMs)
  poll()
}
