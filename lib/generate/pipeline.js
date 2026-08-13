/**
 * Generation pipeline shared by both creation paths:
 *   - distill: full session transcript → reusable design
 *   - generate: plain requirement → design
 * Both produce a verified design plus the assembled plugin code. The design
 * is checked structurally, scanned for secrets (generic patterns plus exact
 * fragments from the source transcript), and validated in an isolated
 * Harness process where the tool is loaded, registered, and unloaded before
 * the user ever sees a draft. Real task behavior remains user-tested because
 * the generator does not have representative inputs or external state.
 */
import { renderTranscript } from '../transcript.js'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { runIsolatedLoadTest } from '../isolated/run.js'
import { assemblePluginCode, checkDesign, sanitizeDesign, derivePermissions, deriveRiskNotes } from './template.js'
import { buildFixUser, buildGenerateUser, DESIGN_SYSTEM } from './prompts.js'
import { buildGeneratedPluginValidation } from './validation.js'
import {
  ANALYSIS_SYSTEM,
  ANALYSIS_CALL_OPTIONS,
  buildDistillAnalysisUser,
  buildDistillGenerationUser,
  normalizeDistillAnalysis,
  collectModelOutput,
} from './analysis.js'
import { artifactSecretViolations, collectTranscriptCandidates } from '../secrets.js'

export class UnsuitableError extends Error {
  constructor(reason) {
    super(reason)
    this.name = 'UnsuitableError'
  }
}

export class DesignError extends Error {
  constructor(errors) {
    super(Array.isArray(errors) ? errors.join('；') : String(errors))
    this.name = 'DesignError'
    this.errors = Array.isArray(errors) ? errors : [String(errors)]
  }
}

const MAX_FIX_ROUNDS = 2
const MAX_TOKENS = 8192

async function streamText(ctx, options) {
  const llm = ctx.get('llm')
  if (llm === undefined) throw new Error('当前组合缺少模型服务（llm），无法生成插件。')
  return collectModelOutput(llm.stream(options))
}

function extractJson(text) {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/)
  const body = fenced ? fenced[1] : text
  const start = body.indexOf('{')
  const end = body.lastIndexOf('}')
  if (start === -1 || end === -1 || end <= start) {
    const preview = String(text).trim().slice(0, 160)
    throw new DesignError([preview === '' ? '模型没有返回可用内容' : `模型输出中没有 JSON 对象（${preview}）`])
  }
  return JSON.parse(body.slice(start, end + 1))
}

function resolveModel(ctx) {
  const agentDefaultModel = ctx.get('agentDefaultModel')
  const selection = agentDefaultModel ? agentDefaultModel.currentSelection() : undefined
  if (!selection || !selection.provider || !selection.model) {
    throw new Error('未配置默认模型，无法生成插件。请先在设置中配置模型。')
  }
  return selection
}

async function userMessage(text) {
  return createUserMessage({
    content: [{ type: 'text', text }],
    source: { kind: 'plugin', plugin: 'dsh-metaplugin' },
  })
}

async function callModel(ctx, userText, signal, options = {}) {
  const selection = resolveModel(ctx)
  const message = await userMessage(userText)
  return await streamText(ctx, {
    provider: selection.provider,
    model: selection.model,
    reasoningEffort: options.reasoningEffort ?? selection.reasoningEffort,
    system: options.system ?? DESIGN_SYSTEM,
    messages: [message],
    maxTokens: options.maxTokens ?? MAX_TOKENS,
    signal,
  })
}

function prepareDesign(rawDesign) {
  if (rawDesign?.unsuitable === true) {
    throw new UnsuitableError(String(rawDesign.reason ?? '这段内容不适合做成插件'))
  }
  const errors = checkDesign(rawDesign)
  if (errors.length > 0) throw new DesignError(errors)
  return sanitizeDesign(rawDesign)
}

/**
 * Design with repair rounds for model, structural, secret, and isolated-test
 * failures. Every round re-validates the whole artifact.
 */
async function designWithFixes(ctx, userText, candidates, signal) {
  let lastError = null
  let previousDesign = null
  for (let round = 0; round <= MAX_FIX_ROUNDS; round += 1) {
    const prompt = previousDesign === null ? userText : buildFixUser(previousDesign, lastError)
    let rawDesign
    try {
      rawDesign = extractJson(await callModel(ctx, prompt, signal))
    } catch (error) {
      lastError = error instanceof DesignError ? error.errors.join('；') : String(error?.message ?? error)
      previousDesign = null
      continue
    }
    try {
      const design = prepareDesign(rawDesign)
      const code = assemblePluginCode(design)
      const violations = artifactSecretViolations(code, candidates)
      if (violations.length > 0) throw new DesignError(violations)
      await validateIsolated(code, design.callName, signal)
      return { design, code }
    } catch (error) {
      if (error instanceof UnsuitableError) throw error
      lastError = error instanceof DesignError ? error.errors.join('；') : String(error?.message ?? error)
      previousDesign = rawDesign
    }
  }
  throw new DesignError([`多次修正后仍未通过检查：${lastError}`])
}

async function validateIsolated(code, toolName, signal) {
  const bin = process.argv[1]
  const result = await runIsolatedLoadTest(buildGeneratedPluginValidation({
    code,
    toolName,
    harnessBin: bin,
  }))
  if (result.ok) return
  const report = result.report ?? {}
  const detail = report.error ?? (report.timeout ? '隔离测试超时' : '隔离测试未通过')
  throw new DesignError([`隔离加载测试未通过：${detail}`])
}

async function produce(ctx, userText, candidates, signal) {
  const { design, code } = await designWithFixes(ctx, userText, candidates, signal)
  return {
    name: design.name,
    description: design.description,
    callName: design.callName,
    permissions: derivePermissions(design.steps),
    riskNotes: deriveRiskNotes(design.steps),
    parameters: design.parameters,
    code,
  }
}

/** 快速检测当前对话，只返回提炼建议，不生成任何插件代码。 */
export async function analyzeDistill(ctx, sessionId, signal) {
  const sessionQuery = ctx.get('sessionQuery')
  if (sessionQuery === undefined) {
    throw new Error('当前组合缺少会话查询服务（sessionQuery），无法读取对话。')
  }
  const snapshot = await sessionQuery.readSession(sessionId)
  const transcript = renderTranscript(snapshot.events ?? [])
  const candidates = collectTranscriptCandidates(transcript)
  const raw = extractJson(await callModel(ctx, buildDistillAnalysisUser(transcript), signal, {
    system: ANALYSIS_SYSTEM,
    ...ANALYSIS_CALL_OPTIONS,
  }))
  return { proposal: normalizeDistillAnalysis(raw), candidates }
}

/** 用户确认提炼建议后，再生成并隔离验证插件草稿。 */
export async function generateDistilled(ctx, proposal, candidates, signal) {
  if (proposal?.suitable !== true) throw new UnsuitableError(proposal?.reason ?? '这段对话不适合做成插件')
  return await produce(ctx, buildDistillGenerationUser(proposal), candidates ?? [], signal)
}

/** 一键生成：从一段新需求直接设计并生成经过验证的插件草稿。 */
export async function generate(ctx, requirement, signal) {
  return await produce(ctx, buildGenerateUser(requirement), [], signal)
}
