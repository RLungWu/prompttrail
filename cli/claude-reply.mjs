// Treat the CLI's reminder envelope as an unreliable answer, even when a
// successful result event contains it. Never infer a reply from reasoning.
export const hasReminder = text => /<\/?system-reminder\b/i.test(text)

export function claudeReply(emit) {
  let assistant = '', streamed = '', held = '', blocked = false
  function accept(e) {
    if (e.parent_tool_use_id) return
    if (e.type === 'assistant' && e.message?.role === 'assistant') {
      const text = e.message.content.filter(b => b.type === 'text').map(b => b.text).join('')
      if (text.trim()) assistant = text
      return
    }
    if (e.type !== 'stream_event' || e.event?.type !== 'content_block_delta' ||
        e.event.delta?.type !== 'text_delta' || blocked) return
    const text = e.event.delta.text
    streamed += text
    held += text
    if (hasReminder(held)) {
      blocked = true
      return
    }
    // Keep a possible opening or closing tag across arbitrary chunk boundaries.
    const tail = held.slice(held.lastIndexOf('<')).toLowerCase()
    const keep = held.includes('<') && ['<system-reminder','</system-reminder'].some(tag => tag.startsWith(tail))
    const visible = keep ? held.slice(0,-tail.length) : held
    held = keep ? tail : ''
    if (visible) emit(visible)
  }
  function finish(result) {
    const valid = text => typeof text === 'string' && text.trim() && !hasReminder(text)
    if (valid(assistant)) return assistant
    if (valid(result)) return result
    if (!blocked && valid(streamed) && !assistant && !result?.trim()) return streamed
    if (blocked || hasReminder(assistant) || hasReminder(result)) throw Error('Claude reminder in reply')
    throw Error('empty reply')
  }
  return {accept,finish}
}
