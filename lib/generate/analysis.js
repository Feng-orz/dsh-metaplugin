const clean = (value, fallback = '') => {
  const text = typeof value === 'string' ? value.trim() : ''
  return text === '' ? fallback : text
}

const shortList = (value) => Array.isArray(value)
  ? value.map((item) => clean(item)).filter(Boolean).slice(0, 6)
  : []

export const ANALYSIS_SYSTEM = `你负责判断一段 DeepSeek Harness 对话是否包含值得复用的插件能力。
只做检测和提炼建议，不生成代码，不设计实现细节。
只输出 JSON，不要 Markdown 或额外说明。`

// Reasoning tokens share the output budget. Keep detection light, but leave
// enough room for the model to finish its short JSON answer.
export const ANALYSIS_CALL_OPTIONS = {
  maxTokens: 8192,
  reasoningEffort: undefined,
}

export async function collectModelOutput(chunks) {
  let text = ''
  let reasoning = ''
  for await (const chunk of chunks) {
    if (chunk.type === 'text-delta') text += chunk.text
    else if (chunk.type === 'reasoning-delta') reasoning += chunk.text
    else if (chunk.type === 'block-end' && chunk.block?.type === 'text' && text === '') text += chunk.block.text ?? ''
    else if (chunk.type === 'block-end' && chunk.block?.type === 'reasoning' && reasoning === '') reasoning += chunk.block.text ?? ''
    else if (chunk.type === 'finish' && (chunk.reason === 'error' || chunk.reason === 'aborted')) {
      throw new Error(`模型请求未正常完成：${chunk.reason}`)
    }
  }
  return text.trim() === '' ? reasoning : text
}

export function buildDistillAnalysisUser(transcript) {
  return `请先判断下面的对话是否适合提炼成可重复使用的 DSH 插件。

适合时输出：
{"suitable":true,"name":"简短名称","description":"一句话用途","capability":"真正可复用的能力","inputs":["运行时需要用户提供的内容"],"permissions":["可能需要的权限"],"riskNotes":["需要注意的风险"]}

不适合时输出：
{"suitable":false,"reason":"简短、具体的原因"}

判断原则：必须存在可重复执行的操作逻辑；忽略失败尝试和闲聊；固定路径、对象和日期应视为未来输入。不要生成插件代码。

当前版本只能生成由文本文件读写、目录扫描、网页搜索/抓取、用户确认和纯计算组成的插件。如果核心能力依赖二进制文件解析、命令或脚本执行、浏览器自动化、长期后台监听，应直接判定为不适合，并在 reason 中说明是“当前版本暂不支持”，不要先建议生成再让后续流程失败。

对话记录：
${String(transcript)}`
}

export function normalizeDistillAnalysis(raw) {
  if (raw?.suitable !== true) {
    return { suitable: false, reason: clean(raw?.reason, '这段对话没有形成可重复执行的插件能力') }
  }
  return {
    suitable: true,
    name: clean(raw.name, '未命名插件'),
    description: clean(raw.description, '从当前对话提炼的可复用能力'),
    capability: clean(raw.capability, clean(raw.description, '复用当前对话中的处理流程')),
    inputs: shortList(raw.inputs),
    permissions: shortList(raw.permissions),
    riskNotes: shortList(raw.riskNotes),
  }
}

export function buildDistillGenerationUser(proposal) {
  return `用户已经确认要根据下面的提炼方案生成 DSH 工具插件。

提炼方案：
${JSON.stringify(proposal)}

请把它设计成可重复运行的插件。名称优先使用方案中的名称；所有具体路径、对象和规则都改为运行时参数。直接输出设计 JSON。`
}
