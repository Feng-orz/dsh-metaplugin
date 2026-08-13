/**
 * Renders a session event log into a bounded plain-text transcript for the
 * distillation prompt. Pure functions over plain JSON — the caller supplies
 * detached event data, never live session objects.
 */

const MAX_TRANSCRIPT_CHARS = 32000
const TRANSCRIPT_HEAD_CHARS = 8000
const MAX_TOOL_RESULT_CHARS = 2000

function textOf(content) {
  if (!Array.isArray(content)) return ''
  return content
    .filter((block) => block && typeof block === 'object' && block.type === 'text')
    .map((block) => String(block.text ?? ''))
    .join('\n')
}

function truncated(value, max) {
  const text = String(value)
  if (text.length <= max) return text
  return text.slice(0, max) + `\n…（截断，原文共 ${text.length} 字符）`
}

/** One event → transcript lines, or '' when the event carries no message. */
export function renderEvent(event) {
  const type = event?.type
  const data = event?.data
  if (type === 'user/message') {
    return `用户：${truncated(textOf(data?.message?.content), 8000)}`
  }
  if (type === 'assistant/message') {
    return `助手：${truncated(textOf(data?.message?.content), 8000)}`
  }
  if (type === 'tool/call') {
    return `[调用工具 ${String(data?.name ?? '?')}] 参数：${truncated(data?.arguments ?? '', 1500)}`
  }
  if (type === 'tool/result') {
    const outcome = data?.error ? `失败(${String(data.error.name ?? '')})` : '完成'
    return `[工具结果：${outcome}] ${truncated(textOf(data?.message?.content), MAX_TOOL_RESULT_CHARS)}`
  }
  return ''
}

/**
 * Bounded transcript for a fast suitability pass. The initial goal and the
 * final outcome carry more signal than a long middle full of retries, so both
 * ends are retained when the session is large.
 */
export function renderTranscript(events) {
  const lines = []
  let chars = 0
  for (const event of events ?? []) {
    const line = renderEvent(event)
    if (line === '') continue
    lines.push(line)
    chars += line.length + 1
  }
  let text = lines.join('\n')
  if (chars > MAX_TRANSCRIPT_CHARS) {
    const marker = `\n\n（对话过长，已省略中间过程；保留最初目标与最终结果）\n\n`
    const tailChars = MAX_TRANSCRIPT_CHARS - TRANSCRIPT_HEAD_CHARS - marker.length
    text = text.slice(0, TRANSCRIPT_HEAD_CHARS) + marker + text.slice(-tailChars)
  }
  return text
}
