export type BpeEncodingId = 'o200k_base' | 'cl100k_base'

export interface BpeTokenSpan {
  index: number
  id: number
  text: string
  bytes: number
}

export interface BpeAnalysisResult {
  encoding: BpeEncodingId
  tokens: BpeTokenSpan[]
  tokenIds: number[]
  tokenCount: number
  charCount: number
  byteCount: number
  charsPerToken: number
  truncatedVisual: boolean
}

interface RawBpeModule {
  encode: (text: string) => number[]
  decode: (tokens: number[]) => string
}

const encoderCache: Partial<Record<BpeEncodingId, Promise<RawBpeModule>>> = {}

export function loadBpeEncoder(encoding: BpeEncodingId): Promise<RawBpeModule> {
  if (!encoderCache[encoding]) {
    encoderCache[encoding] =
      encoding === 'o200k_base'
        ? import('gpt-tokenizer/encoding/o200k_base').then((m) => ({
            encode: m.encode,
            decode: m.decode,
          }))
        : import('gpt-tokenizer/encoding/cl100k_base').then((m) => ({
            encode: m.encode,
            decode: m.decode,
          }))
  }
  return encoderCache[encoding]!
}

const textEncoder = new TextEncoder()

export async function countExactBpeTokens(
  text: string,
  encoding: BpeEncodingId = 'o200k_base'
): Promise<number> {
  if (!text) return 0
  const mod = await loadBpeEncoder(encoding)
  return mod.encode(text).length
}

export async function encodeExactBpeIds(
  text: string,
  encoding: BpeEncodingId = 'o200k_base'
): Promise<number[]> {
  if (!text) return []
  const mod = await loadBpeEncoder(encoding)
  return mod.encode(text)
}

export async function analyzeBpeText(
  text: string,
  encoding: BpeEncodingId = 'o200k_base',
  maxVisualTokens = 2400
): Promise<BpeAnalysisResult> {
  const byteCount = textEncoder.encode(text).length
  if (!text) {
    return {
      encoding,
      tokens: [],
      tokenIds: [],
      tokenCount: 0,
      charCount: 0,
      byteCount: 0,
      charsPerToken: 0,
      truncatedVisual: false,
    }
  }

  const mod = await loadBpeEncoder(encoding)
  const tokenIds = mod.encode(text)
  const limit = Math.min(tokenIds.length, maxVisualTokens)
  const tokens: BpeTokenSpan[] = []

  for (let i = 0; i < limit; i++) {
    const id = tokenIds[i]
    const piece = mod.decode([id])
    tokens.push({
      index: i,
      id,
      text: piece,
      bytes: textEncoder.encode(piece).length,
    })
  }

  return {
    encoding,
    tokens,
    tokenIds,
    tokenCount: tokenIds.length,
    charCount: text.length,
    byteCount,
    charsPerToken: tokenIds.length > 0 ? +(text.length / tokenIds.length).toFixed(2) : 0,
    truncatedVisual: tokenIds.length > maxVisualTokens,
  }
}

export const SAMPLE_BPE_TEXT = `// DevPose exact BPE tokenization demo (o200k_base vs cl100k_base)
export async function invokeAgentTool(toolName: string, payload: Record<string, unknown>) {
  const startedAt = performance.now();
  return {
    tool: toolName,
    cachedPrefix: true,
    note: "Türkçe, 日本語, emojis ⚡ and JSON keys tokenize very differently across vocabularies.",
    elapsedMs: Math.round(performance.now() - startedAt),
    payload,
  };
}`
