import { estimateTokens } from './prompt'

export type SseProvider = 'openai' | 'anthropic' | 'gemini' | 'unknown'

export interface ReassembledToolCall {
  id: string
  name: string
  rawArgs: string
  parsedArgs: unknown | null
  validJson: boolean
}

export interface SseEventSummary {
  index: number
  eventType: string
  deltaType: string
  preview: string
}

export interface SseInspectResult {
  provider: SseProvider
  eventCount: number
  text: string
  reasoning: string
  toolCalls: ReassembledToolCall[]
  finishReason: string | null
  model: string | null
  usage: {
    inputTokens?: number
    outputTokens?: number
    cachedTokens?: number
    totalTokens?: number
  }
  events: SseEventSummary[]
  errors: string[]
}

export const SAMPLE_OPENAI_SSE = `data: {"id":"chatcmpl-9x1","model":"gpt-4.1","choices":[{"index":0,"delta":{"role":"assistant","reasoning_content":"Inspect config before writing patch."},"finish_reason":null}]}

data: {"id":"chatcmpl-9x1","model":"gpt-4.1","choices":[{"index":0,"delta":{"content":"Let me inspect "},"finish_reason":null}]}

data: {"id":"chatcmpl-9x1","model":"gpt-4.1","choices":[{"index":0,"delta":{"content":"the MCP configuration file first."},"finish_reason":null}]}

data: {"id":"chatcmpl-9x1","model":"gpt-4.1","choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"id":"call_read_01","type":"function","function":{"name":"read_file","arguments":""}}]},"finish_reason":null}]}

data: {"id":"chatcmpl-9x1","model":"gpt-4.1","choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"function":{"arguments":"{\\"path\\":\\".mcp"}}]},"finish_reason":null}]}

data: {"id":"chatcmpl-9x1","model":"gpt-4.1","choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"function":{"arguments":".json\\",\\"maxLines\\":120}"}}]},"finish_reason":null}]}

data: {"id":"chatcmpl-9x1","model":"gpt-4.1","choices":[{"index":0,"delta":{},"finish_reason":"tool_calls"}],"usage":{"prompt_tokens":1840,"completion_tokens":34,"total_tokens":1874,"prompt_tokens_details":{"cached_tokens":1536}}}

data: [DONE]`

export const SAMPLE_ANTHROPIC_SSE = `event: message_start
data: {"type":"message_start","message":{"id":"msg_01A","model":"claude-sonnet-4-6","usage":{"input_tokens":2410,"cache_read_input_tokens":2048,"output_tokens":1}}}

event: content_block_start
data: {"type":"content_block_start","index":0,"content_block":{"type":"thinking","thinking":""}}

event: content_block_delta
data: {"type":"content_block_delta","index":0,"delta":{"type":"thinking_delta","thinking":"Check schema required keys and strict additionalProperties constraints."}}

event: content_block_start
data: {"type":"content_block_start","index":1,"content_block":{"type":"text","text":""}}

event: content_block_delta
data: {"type":"content_block_delta","index":1,"delta":{"type":"text_delta","text":"Patching deployment schema and applying strict mode."}}

event: content_block_start
data: {"type":"content_block_start","index":2,"content_block":{"type":"tool_use","id":"toolu_01Deploy","name":"update_deployment","input":{}}}

event: content_block_delta
data: {"type":"content_block_delta","index":2,"delta":{"type":"input_json_delta","partial_json":"{\\"service\\":\\"devpose\\","}}

event: content_block_delta
data: {"type":"content_block_delta","index":2,"delta":{"type":"input_json_delta","partial_json":"\\"replicas\\":3,\\"strict\\":true}"}}

event: message_delta
data: {"type":"message_delta","delta":{"stop_reason":"tool_use"},"usage":{"output_tokens":68}}

event: message_stop
data: {"type":"message_stop"}`

export const SAMPLE_GEMINI_SSE = `data: {"candidates":[{"content":{"role":"model","parts":[{"thought":true,"text":"Evaluating TOON table savings on trace array."}]}}],"modelVersion":"gemini-3-flash"}

data: {"candidates":[{"content":{"role":"model","parts":[{"text":"Switching payload format to TOON saves 48% input tokens."}]}}],"modelVersion":"gemini-3-flash"}

data: {"candidates":[{"content":{"role":"model","parts":[{"functionCall":{"name":"export_toon","args":{"tabular":true,"indent":2}}}]},"finishReason":"STOP"}],"usageMetadata":{"promptTokenCount":920,"candidatesTokenCount":41,"cachedContentTokenCount":640,"totalTokenCount":961},"modelVersion":"gemini-3-flash"}`

function clipPreview(str: string, maxLen = 68): string {
  const oneLine = str.replace(/\s+/g, ' ').trim()
  if (oneLine.length <= maxLen) return oneLine
  return `${oneLine.slice(0, maxLen - 3)}...`
}

interface Frame {
  eventName: string
  dataRaw: string
}

function parseFrames(raw: string): Frame[] {
  const frames: Frame[] = []
  const lines = raw.split(/\r?\n/)
  let currentEvent = ''
  let dataLines: string[] = []

  const flush = () => {
    if (dataLines.length > 0) {
      frames.push({
        eventName: currentEvent || 'message',
        dataRaw: dataLines.join('\n').trim(),
      })
    }
    currentEvent = ''
    dataLines = []
  }

  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) {
      flush()
      continue
    }
    if (trimmed.startsWith(':')) continue
    if (trimmed.startsWith('event:')) {
      currentEvent = trimmed.slice(6).trim()
    } else if (trimmed.startsWith('data:')) {
      dataLines.push(trimmed.slice(5).trim())
    } else if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      // Tolerate NDJSON streams without "data:" prefix
      flush()
      frames.push({ eventName: 'ndjson', dataRaw: trimmed })
    }
  }
  flush()

  return frames
}

export function inspectSseStream(raw: string): SseInspectResult {
  const frames = parseFrames(raw)
  let provider: SseProvider = 'unknown'
  let text = ''
  let reasoning = ''
  let finishReason: string | null = null
  let model: string | null = null
  const usage: SseInspectResult['usage'] = {}
  const events: SseEventSummary[] = []
  const errors: string[] = []

  const toolCallMap = new Map<
    string,
    { id: string; name: string; rawArgs: string; directArgs?: unknown }
  >()
  const anthropicBlockToolId = new Map<number, string>()

  let eventIdx = 0
  for (const frame of frames) {
    if (!frame.dataRaw || frame.dataRaw === '[DONE]') {
      events.push({
        index: ++eventIdx,
        eventType: frame.eventName,
        deltaType: 'done',
        preview: '[DONE]',
      })
      continue
    }

    let obj: Record<string, unknown>
    try {
      const parsed = JSON.parse(frame.dataRaw)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        errors.push(`Frame ${eventIdx + 1}: JSON payload is not an object`)
        continue
      }
      obj = parsed as Record<string, unknown>
    } catch (err) {
      errors.push(
        `Frame ${eventIdx + 1}: ${(err as Error).message}`
      )
      continue
    }

    eventIdx++
    const topType = typeof obj.type === 'string' ? obj.type : frame.eventName

    // 1. Anthropic Messages SSE
    if (
      topType === 'message_start' ||
      topType === 'content_block_start' ||
      topType === 'content_block_delta' ||
      topType === 'content_block_stop' ||
      topType === 'message_delta' ||
      topType === 'message_stop'
    ) {
      provider = 'anthropic'

      if (topType === 'message_start' && obj.message && typeof obj.message === 'object') {
        const msg = obj.message as Record<string, unknown>
        if (typeof msg.model === 'string') model = msg.model
        if (msg.usage && typeof msg.usage === 'object') {
          const u = msg.usage as Record<string, unknown>
          if (typeof u.input_tokens === 'number') usage.inputTokens = u.input_tokens
          if (typeof u.cache_read_input_tokens === 'number') {
            usage.cachedTokens = u.cache_read_input_tokens
          }
          if (typeof u.output_tokens === 'number') usage.outputTokens = u.output_tokens
        }
        events.push({
          index: eventIdx,
          eventType: topType,
          deltaType: 'message_init',
          preview: model ? `model=${model}` : 'message started',
        })
        continue
      }

      if (topType === 'content_block_start') {
        const blockIdx = typeof obj.index === 'number' ? obj.index : 0
        const block = (obj.content_block ?? {}) as Record<string, unknown>
        const bType = String(block.type ?? 'block')
        if (bType === 'tool_use') {
          const callId = String(block.id ?? `tool_${blockIdx}`)
          const callName = String(block.name ?? 'tool')
          anthropicBlockToolId.set(blockIdx, callId)
          toolCallMap.set(callId, { id: callId, name: callName, rawArgs: '' })
          events.push({
            index: eventIdx,
            eventType: topType,
            deltaType: 'tool_use',
            preview: `${callName}(...) [${callId}]`,
          })
        } else {
          events.push({
            index: eventIdx,
            eventType: topType,
            deltaType: bType,
            preview: `block #${blockIdx} start`,
          })
        }
        continue
      }

      if (topType === 'content_block_delta') {
        const blockIdx = typeof obj.index === 'number' ? obj.index : 0
        const delta = (obj.delta ?? {}) as Record<string, unknown>
        const dType = String(delta.type ?? 'delta')
        if (dType === 'text_delta' && typeof delta.text === 'string') {
          text += delta.text
          events.push({
            index: eventIdx,
            eventType: topType,
            deltaType: dType,
            preview: clipPreview(delta.text),
          })
        } else if (dType === 'thinking_delta' && typeof delta.thinking === 'string') {
          reasoning += delta.thinking
          events.push({
            index: eventIdx,
            eventType: topType,
            deltaType: dType,
            preview: clipPreview(delta.thinking),
          })
        } else if (dType === 'input_json_delta' && typeof delta.partial_json === 'string') {
          const callId = anthropicBlockToolId.get(blockIdx) ?? `tool_${blockIdx}`
          const existing = toolCallMap.get(callId) ?? {
            id: callId,
            name: 'tool_use',
            rawArgs: '',
          }
          existing.rawArgs += delta.partial_json
          toolCallMap.set(callId, existing)
          events.push({
            index: eventIdx,
            eventType: topType,
            deltaType: dType,
            preview: clipPreview(delta.partial_json),
          })
        } else {
          events.push({
            index: eventIdx,
            eventType: topType,
            deltaType: dType,
            preview: clipPreview(JSON.stringify(delta)),
          })
        }
        continue
      }

      if (topType === 'message_delta') {
        const delta = (obj.delta ?? {}) as Record<string, unknown>
        if (typeof delta.stop_reason === 'string') finishReason = delta.stop_reason
        if (obj.usage && typeof obj.usage === 'object') {
          const u = obj.usage as Record<string, unknown>
          if (typeof u.output_tokens === 'number') usage.outputTokens = u.output_tokens
        }
        events.push({
          index: eventIdx,
          eventType: topType,
          deltaType: 'stop',
          preview: finishReason ? `stop_reason=${finishReason}` : 'message_delta',
        })
        continue
      }

      events.push({
        index: eventIdx,
        eventType: topType,
        deltaType: 'control',
        preview: topType,
      })
      continue
    }

    // 2. Gemini SSE
    if (Array.isArray(obj.candidates)) {
      provider = 'gemini'
      if (typeof obj.modelVersion === 'string') model = obj.modelVersion
      const cand = obj.candidates[0] as Record<string, unknown> | undefined
      if (cand && typeof cand.finishReason === 'string') finishReason = cand.finishReason

      const content = (cand?.content ?? {}) as Record<string, unknown>
      const parts = Array.isArray(content.parts)
        ? (content.parts as Array<Record<string, unknown>>)
        : []

      let dType = 'part'
      let prev = 'candidate update'
      for (const part of parts) {
        if (typeof part.text === 'string') {
          if (part.thought === true) {
            reasoning += part.text
            dType = 'thought'
          } else {
            text += part.text
            dType = 'text'
          }
          prev = clipPreview(part.text)
        } else if (part.functionCall && typeof part.functionCall === 'object') {
          const fc = part.functionCall as Record<string, unknown>
          const name = String(fc.name ?? 'functionCall')
          const callId = `gemini_${toolCallMap.size + 1}`
          const argsStr = JSON.stringify(fc.args ?? {}, null, 2)
          toolCallMap.set(callId, {
            id: callId,
            name,
            rawArgs: argsStr,
            directArgs: fc.args ?? {},
          })
          dType = 'functionCall'
          prev = `${name}(...)`
        }
      }

      if (obj.usageMetadata && typeof obj.usageMetadata === 'object') {
        const u = obj.usageMetadata as Record<string, unknown>
        if (typeof u.promptTokenCount === 'number') usage.inputTokens = u.promptTokenCount
        if (typeof u.candidatesTokenCount === 'number') usage.outputTokens = u.candidatesTokenCount
        if (typeof u.cachedContentTokenCount === 'number') usage.cachedTokens = u.cachedContentTokenCount
        if (typeof u.totalTokenCount === 'number') usage.totalTokens = u.totalTokenCount
      }

      events.push({ index: eventIdx, eventType: 'gemini.chunk', deltaType: dType, preview: prev })
      continue
    }

    // 3. OpenAI Responses API
    if (topType.startsWith('response.')) {
      provider = 'openai'
      if (topType === 'response.output_text.delta' && typeof obj.delta === 'string') {
        text += obj.delta
        events.push({
          index: eventIdx,
          eventType: topType,
          deltaType: 'output_text',
          preview: clipPreview(obj.delta),
        })
      } else if (
        topType === 'response.function_call_arguments.delta' &&
        typeof obj.delta === 'string'
      ) {
        const callId = String(obj.item_id ?? 'resp_call_0')
        const existing = toolCallMap.get(callId) ?? {
          id: callId,
          name: String(obj.name ?? 'function_call'),
          rawArgs: '',
        }
        existing.rawArgs += obj.delta
        toolCallMap.set(callId, existing)
        events.push({
          index: eventIdx,
          eventType: topType,
          deltaType: 'tool_args',
          preview: clipPreview(obj.delta),
        })
      } else {
        events.push({
          index: eventIdx,
          eventType: topType,
          deltaType: 'lifecycle',
          preview: topType,
        })
      }
      continue
    }

    // 4. OpenAI Chat Completions / OpenRouter SSE
    if (Array.isArray(obj.choices)) {
      provider = 'openai'
      if (typeof obj.model === 'string') model = obj.model

      const choice = obj.choices[0] as Record<string, unknown> | undefined
      if (choice && typeof choice.finish_reason === 'string') {
        finishReason = choice.finish_reason
      }

      const delta = (choice?.delta ?? choice?.message ?? {}) as Record<string, unknown>
      let deltaType = 'chunk'
      let preview = ''

      const reasonChunk =
        typeof delta.reasoning_content === 'string'
          ? delta.reasoning_content
          : typeof delta.reasoning === 'string'
            ? delta.reasoning
            : ''
      if (reasonChunk) {
        reasoning += reasonChunk
        deltaType = 'reasoning'
        preview = clipPreview(reasonChunk)
      }

      if (typeof delta.content === 'string') {
        text += delta.content
        deltaType = 'content'
        preview = clipPreview(delta.content)
      }

      if (Array.isArray(delta.tool_calls)) {
        deltaType = 'tool_calls'
        for (const tcRaw of delta.tool_calls as Array<Record<string, unknown>>) {
          const idxKey = `oai_${typeof tcRaw.index === 'number' ? tcRaw.index : 0}`
          const fn = (tcRaw.function ?? {}) as Record<string, unknown>
          const existing = toolCallMap.get(idxKey) ?? {
            id: typeof tcRaw.id === 'string' ? tcRaw.id : idxKey,
            name: typeof fn.name === 'string' ? fn.name : 'function',
            rawArgs: '',
          }
          if (typeof tcRaw.id === 'string' && tcRaw.id) existing.id = tcRaw.id
          if (typeof fn.name === 'string' && fn.name) existing.name = fn.name
          if (typeof fn.arguments === 'string') {
            existing.rawArgs += fn.arguments
            preview = clipPreview(fn.arguments || existing.name)
          }
          toolCallMap.set(idxKey, existing)
        }
      }

      if (obj.usage && typeof obj.usage === 'object') {
        const u = obj.usage as Record<string, unknown>
        if (typeof u.prompt_tokens === 'number') usage.inputTokens = u.prompt_tokens
        if (typeof u.completion_tokens === 'number') usage.outputTokens = u.completion_tokens
        if (typeof u.total_tokens === 'number') usage.totalTokens = u.total_tokens
        const details = u.prompt_tokens_details as Record<string, unknown> | undefined
        if (details && typeof details.cached_tokens === 'number') {
          usage.cachedTokens = details.cached_tokens
        }
        if (!preview) preview = `usage total=${usage.totalTokens ?? '-'}`
      }

      if (!preview) {
        preview = finishReason ? `finish_reason=${finishReason}` : 'empty delta'
      }

      events.push({
        index: eventIdx,
        eventType: frame.eventName,
        deltaType,
        preview,
      })
      continue
    }

    events.push({
      index: eventIdx,
      eventType: frame.eventName,
      deltaType: topType,
      preview: clipPreview(frame.dataRaw),
    })
  }

  const toolCalls: ReassembledToolCall[] = Array.from(toolCallMap.values()).map((tc) => {
    if (tc.directArgs !== undefined) {
      return {
        id: tc.id,
        name: tc.name,
        rawArgs: tc.rawArgs,
        parsedArgs: tc.directArgs,
        validJson: true,
      }
    }
    try {
      const parsed = JSON.parse(tc.rawArgs || '{}')
      return {
        id: tc.id,
        name: tc.name,
        rawArgs: tc.rawArgs,
        parsedArgs: parsed,
        validJson: true,
      }
    } catch {
      return {
        id: tc.id,
        name: tc.name,
        rawArgs: tc.rawArgs,
        parsedArgs: null,
        validJson: false,
      }
    }
  })

  if (usage.outputTokens === undefined && (text || reasoning)) {
    usage.outputTokens = estimateTokens(`${text}\n${reasoning}`)
  }

  return {
    provider,
    eventCount: eventIdx,
    text,
    reasoning,
    toolCalls,
    finishReason,
    model,
    usage,
    events,
    errors,
  }
}
