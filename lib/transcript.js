/**
 * Renders a session event log into a bounded plain-text transcript for the
 * distillation prompt. Pure functions over plain JSON — the caller supplies
 * detached event data, never live session objects.
 */

const MAX_TRANSCRIPT_CHARS = 200000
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
 * Full-log transcript. Capped at MAX_TRANSCRIPT_CHARS; when capped, the
 * head is dropped (the tail holds the final, successful part of the work)
 * and a truncation marker is prepended.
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
    text = text.slice(text.length - MAX_TRANSCRIPT_CHARS)
    const marker = `（对话过长，已截断前部；保留最后的成功部分）\n\n`
    text = marker + text
  }
  return text
}
