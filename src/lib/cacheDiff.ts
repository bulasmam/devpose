import { BpeEncodingId, loadBpeEncoder } from './bpe'

export interface CacheBreakDiagnosis {
  cause: string
  advice: string
}

export interface CacheDiffResult {
  encoding: BpeEncodingId
  turnATokens: number
  turnBTokens: number
  cachedPrefixTokens: number
  missedTokens: number
  hitRatePct: number
  breakTokenIndex: number | null
  breakLine: number | null
  breakColumn: number | null
  cachedPrefixText: string
  divergentAText: string
  divergentBText: string
  diagnoses: CacheBreakDiagnosis[]
  wastedUsdPer10kTurns: Array<{ model: string; extraUsd: number }>
}

export const SAMPLE_CACHE_TIMESTAMP_BREAK = {
  turnA: `# System Architecture & Coding Rules
You are a deterministic code reviewer. Always run npx tsc --noEmit and unit tests before reporting completion.

# Runtime Telemetry Header
Current UTC Timestamp: 2026-12-03T15:10:12Z
Trace Session ID: fadb9ad4-1828-4c05-bc2f-65ba4fef3868

# Repository Tools Schema
{"tools":[{"name":"read_file","strict":true},{"name":"rg_search","strict":true},{"name":"run_tests","strict":true}]}`,
  turnB: `# System Architecture & Coding Rules
You are a deterministic code reviewer. Always run npx tsc --noEmit and unit tests before reporting completion.

# Runtime Telemetry Header
Current UTC Timestamp: 2026-12-03T15:10:49Z
Trace Session ID: 9c80112a-491b-41f0-8a72-001928374655

# Repository Tools Schema
{"tools":[{"name":"read_file","strict":true},{"name":"rg_search","strict":true},{"name":"run_tests","strict":true}]}`,
}

export const SAMPLE_CACHE_TOOL_SHUFFLE = {
  turnA: `SYSTEM: Follow strict TypeScript rules. Never fabricate tool output.
TOOLS: [{"name":"git_status","params":["path"]},{"name":"read_file","params":["path","startLine"]},{"name":"run_command","params":["cmd"]}]
CONTEXT: Repository root is /opt/devpose.`,
  turnB: `SYSTEM: Follow strict TypeScript rules. Never fabricate tool output.
TOOLS: [{"name":"read_file","params":["path","startLine"]},{"name":"git_status","params":["path"]},{"name":"run_command","params":["cmd"]}]
CONTEXT: Repository root is /opt/devpose.`,
}

export const SAMPLE_CACHE_CLEAN_APPEND = {
  turnA: `SYSTEM: Follow strict TypeScript rules. Never fabricate tool output.
TOOLS: [{"name":"git_status"},{"name":"read_file"},{"name":"run_command"}]
USER TURN 1: Check routes.ts and list exported ToolId values.
`,
  turnB: `SYSTEM: Follow strict TypeScript rules. Never fabricate tool output.
TOOLS: [{"name":"git_status"},{"name":"read_file"},{"name":"run_command"}]
USER TURN 1: Check routes.ts and list exported ToolId values.
ASSISTANT: Found 11 ToolId entries in src/lib/routes.ts.
USER TURN 2: Add Vitest unit tests for the new modules.
`,
}

function turnBStartsWithTurnA(_tail: string, divA: string, divB: string): boolean {
  return Boolean(divA) && divB.startsWith(divA)
}

function diagnoseDivergence(
  lcp: number,
  idsA: number[],
  idsB: number[],
  prefixTail: string,
  divA: string,
  divB: string
): CacheBreakDiagnosis[] {
  if (idsA.length === 0 && idsB.length === 0) {
    return [{ cause: 'Empty Input', advice: 'Paste Turn 1 and Turn 2 prompts to compare exact KV cache boundaries.' }]
  }

  if (lcp === idsA.length && idsB.length >= idsA.length) {
    return [
      {
        cause: '100% Static Prefix Reuse (Healthy KV Append)',
        advice:
          'Turn 2 extends Turn 1 strictly as an append-only suffix with zero prefix mutation. All Turn 1 tokens qualify for KV cache read discounts (75–90% cheaper).',
      },
    ]
  }

  if (turnBStartsWithTurnA(prefixTail, divA, divB) && idsA.length - lcp <= 2) {
    return [
      {
        cause: 'Clean Append (1–2 Token Trailing BPE Merge)',
        advice:
          'Turn 2 did not mutate the prefix text — only the final boundary token merged with the newly appended newline/role delimiter. Add a trailing newline to Turn 1 to achieve 100% BPE prefix alignment.',
      },
    ]
  }

  const windowA = `${prefixTail}${divA.slice(0, 200)}`
  const windowB = `${prefixTail}${divB.slice(0, 200)}`
  const items: CacheBreakDiagnosis[] = []

  if (/\b20\d{2}-\d{2}-\d{2}[T\s]?\d{0,2}:?\d{0,2}/.test(windowA + windowB)) {
    items.push({
      cause: 'Dynamic Timestamp Mutation Inside Prefix',
      advice:
        'A clock/ISO timestamp changed at the break token, invalidating the KV cache for every token below it. Move dynamic date/time fields into the final user message.',
    })
  }

  if (/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i.test(windowA + windowB)) {
    items.push({
      cause: 'Session / Request UUID Rotation',
      advice:
        'A per-request UUID or trace ID sits inside the prefix. Strip session UUIDs from system instructions or inject them via tool metadata after the cached block.',
    })
  }

  if (/("name"\s*:|tools|mcpServers|\[\s*\{)/.test(windowA + windowB)) {
    items.push({
      cause: 'Non-Deterministic Tool / MCP Array Ordering',
      advice:
        'Tool definitions or JSON keys shifted order between turns. Sort MCP server names and object keys deterministically before serializing requests.',
    })
  }

  if (items.length === 0) {
    items.push({
      cause: 'Mid-Prefix String / Whitespace Divergence',
      advice:
        'Even a 1-token whitespace or phrasing edit invalidates downstream KV cache blocks. Freeze everything above the conversation history as byte-identical.',
    })
  }

  return items
}

export async function analyzeCachePrefixDiff(
  turnA: string,
  turnB: string,
  encoding: BpeEncodingId = 'o200k_base'
): Promise<CacheDiffResult> {
  const mod = await loadBpeEncoder(encoding)
  const idsA = turnA ? mod.encode(turnA) : []
  const idsB = turnB ? mod.encode(turnB) : []

  const minLen = Math.min(idsA.length, idsB.length)
  let lcp = 0
  while (lcp < minLen && idsA[lcp] === idsB[lcp]) {
    lcp++
  }

  const cachedPrefixText = lcp > 0 ? mod.decode(idsA.slice(0, lcp)) : ''
  const divergentAText = lcp < idsA.length ? mod.decode(idsA.slice(lcp)) : ''
  const divergentBText = lcp < idsB.length ? mod.decode(idsB.slice(lcp)) : ''

  const hasBreak = lcp < idsA.length
  const missedTokens = Math.max(0, idsA.length - lcp)
  const hitRatePct = idsA.length > 0 ? +((lcp / idsA.length) * 100).toFixed(1) : 100

  let breakLine: number | null = null
  let breakColumn: number | null = null
  if (hasBreak) {
    const lines = cachedPrefixText.split(/\r?\n/)
    breakLine = lines.length
    breakColumn = lines[lines.length - 1].length + 1
  }

  const diagnoses = diagnoseDivergence(
    lcp,
    idsA,
    idsB,
    cachedPrefixText.slice(-48),
    divergentAText,
    divergentBText
  )

  // Extra cost over 10,000 turns caused by uncached input rate minus cache-read rate on missedTokens
  const penaltyPerM: Array<{ model: string; diffPerM: number }> = [
    { model: 'Claude Opus 4.6 ($5.00 vs $0.50 cache)', diffPerM: 4.5 },
    { model: 'Claude Sonnet 4.6 ($3.00 vs $0.30 cache)', diffPerM: 2.7 },
    { model: 'GPT-5.4 Mini ($0.40 vs $0.10 cache)', diffPerM: 0.3 },
    { model: 'DeepSeek V4.1 ($0.30 vs $0.008 cache)', diffPerM: 0.292 },
  ]

  const wastedUsdPer10kTurns = penaltyPerM.map((m) => ({
    model: m.model,
    extraUsd: +((missedTokens * 10_000 / 1_000_000) * m.diffPerM).toFixed(2),
  }))

  return {
    encoding,
    turnATokens: idsA.length,
    turnBTokens: idsB.length,
    cachedPrefixTokens: lcp,
    missedTokens,
    hitRatePct,
    breakTokenIndex: hasBreak ? lcp : null,
    breakLine,
    breakColumn,
    cachedPrefixText,
    divergentAText,
    divergentBText,
    diagnoses,
    wastedUsdPer10kTurns,
  }
}
