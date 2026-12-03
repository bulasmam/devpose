import { describe, expect, it } from 'vitest'
import { analyzeBpeText, countExactBpeTokens, loadBpeEncoder } from '../bpe'
import {
  SAMPLE_CACHE_CLEAN_APPEND,
  SAMPLE_CACHE_TIMESTAMP_BREAK,
  analyzeCachePrefixDiff,
} from '../cacheDiff'
import { SAMPLE_MCP_INPUT, formatMcpConfig, parseMcpConfig, sanitizeServers } from '../mcp'
import {
  SAMPLE_DEMO_REPO_FILES,
  buildPackedPrompt,
  createPackedFile,
  shouldIgnorePath,
} from '../repoPacker'
import { repairAndConvertJson } from '../repair'
import { SAMPLE_AGENT_RULES, SAMPLE_CURSOR_MDC, convertAgentRules } from '../rules'
import { convertAndLintSchema } from '../schema'
import { decodeShareHash, encodeShareHash } from '../share'
import { SAMPLE_ANTHROPIC_SSE, SAMPLE_OPENAI_SSE, inspectSseStream } from '../sse'
import { convertToonAndMeasure, decodeFromToon, encodeToToon } from '../toon'

describe('MCP Studio parser & sanitizer', () => {
  it('parses Claude JSON, detects leaked secrets, redacts env vars, and exports Codex TOML + Hermes YAML', () => {
    const parsed = parseMcpConfig(SAMPLE_MCP_INPUT)
    expect(parsed.detectedFormat).toBe('claude')
    expect(parsed.servers.length).toBeGreaterThanOrEqual(4)
    expect(parsed.secrets.length).toBeGreaterThanOrEqual(2)

    const clean = sanitizeServers(parsed.servers)
    const reParsed = parseMcpConfig(formatMcpConfig(clean, 'claude'))
    expect(reParsed.secrets.length).toBe(0)

    const toml = formatMcpConfig(clean, 'codex')
    expect(toml).toContain('[mcp_servers.github]')
    const yamlOut = formatMcpConfig(clean, 'hermes')
    expect(yamlOut).toContain('mcp_servers:')
  })
})

describe('TOON encoder / decoder', () => {
  it('round-trips uniform arrays cleanly and reduces token count vs JSON', () => {
    const data = {
      cluster: 'prod-eu',
      traces: [
        { id: 't1', agent: 'planner', ok: true, latencyMs: 120 },
        { id: 't2', agent: 'coder', ok: true, latencyMs: 340 },
        { id: 't3', agent: 'reviewer', ok: false, latencyMs: 210 },
      ],
    }
    const toon = encodeToToon(data)
    expect(toon).toContain('traces[3]{')
    const decoded = decodeFromToon(toon)
    expect(decoded).toEqual(data)

    const measured = convertToonAndMeasure(JSON.stringify(data, null, 2), 'json-to-toon')
    expect(measured.toonTokens).toBeLessThan(measured.jsonTokens)
  })
})

describe('LLM JSON repair & schema emitters', () => {
  it('repairs prose, fences, single quotes, Python literals, trailing commas, and unclosed braces', () => {
    const broken = `Here you go:\n\`\`\`json\n{\n  service: 'devpose',\n  active: True,\n  backup: None,\n  items: ['a', 'b',],\n  limits: {\n    maxTokens: 4096,`
    const res = repairAndConvertJson(broken, 'zod')
    expect(res.error).toBeUndefined()
    expect(res.parsedValue).toEqual({
      service: 'devpose',
      active: true,
      backup: null,
      items: ['a', 'b'],
      limits: { maxTokens: 4096 },
    })
    expect(res.codeOutput).toContain('z.object')
  })
})

describe('Tool Schema Fixer', () => {
  it('enforces OpenAI Strict Mode and strips unsupported Gemini keywords', () => {
    const tsInput = `export interface SearchArgs {\n  query: string;\n  limit?: number;\n}`
    const strictRes = convertAndLintSchema(tsInput, 'openai-strict', true)
    const fn = strictRes.outputSchema.function as {
      strict: boolean
      parameters: { additionalProperties: boolean; required: string[] }
    }
    expect(fn.strict).toBe(true)
    expect(fn.parameters.additionalProperties).toBe(false)
    expect(fn.parameters.required).toEqual(['query', 'limit'])

    const geminiInput = JSON.stringify({
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'object',
      additionalProperties: false,
      properties: { mode: { const: 'fast', default: 'fast' } },
      required: ['mode'],
    })
    const geminiRes = convertAndLintSchema(geminiInput, 'gemini', true)
    const decls = geminiRes.outputSchema.functionDeclarations as Array<{
      parameters: Record<string, unknown>
    }>
    expect(decls[0].parameters.$schema).toBeUndefined()
    expect(decls[0].parameters.additionalProperties).toBeUndefined()
  })
})

describe('Agent Rules Sync', () => {
  it('converts CLAUDE.md <-> Cursor .mdc frontmatter and lints vague rules', () => {
    const mdc = convertAgentRules(SAMPLE_AGENT_RULES, 'cursor-mdc', {
      description: 'Core rules',
      globs: 'src/**/*.ts',
      alwaysApply: true,
    })
    expect(mdc.detectedFormat).toBe('claude')
    expect(mdc.output).toContain('globs: src/**/*.ts')
    expect(mdc.output).toContain('alwaysApply: true')

    const backToAgents = convertAgentRules(SAMPLE_CURSOR_MDC, 'agents', {
      description: '',
      globs: '',
      alwaysApply: true,
    })
    expect(backToAgents.detectedFormat).toBe('cursor-mdc')
    expect(backToAgents.output.startsWith('# AGENTS.md')).toBe(true)

    const vague = convertAgentRules('Please write clean code and be helpful.', 'claude', {
      description: '',
      globs: '',
      alwaysApply: false,
    })
    expect(vague.lint.some((l) => l.rule === 'vague-instructions')).toBe(true)
  })
})

describe('AI SSE Stream Inspector', () => {
  it('reassembles OpenAI and Anthropic tool calls and thinking deltas cleanly', () => {
    const oai = inspectSseStream(SAMPLE_OPENAI_SSE)
    expect(oai.provider).toBe('openai')
    expect(oai.text).toBe('Let me inspect the MCP configuration file first.')
    expect(oai.toolCalls.length).toBe(1)
    expect(oai.toolCalls[0].name).toBe('read_file')
    expect(oai.toolCalls[0].validJson).toBe(true)
    expect(oai.toolCalls[0].parsedArgs).toEqual({ path: '.mcp.json', maxLines: 120 })

    const ant = inspectSseStream(SAMPLE_ANTHROPIC_SSE)
    expect(ant.provider).toBe('anthropic')
    expect(ant.reasoning).toContain('additionalProperties')
    expect(ant.toolCalls[0].name).toBe('update_deployment')
    expect(ant.toolCalls[0].validJson).toBe(true)
  })
})

describe('Exact BPE engine & KV Cache Prefix Diff Debugger', () => {
  it('encodes & losslessly decodes exact o200k_base and cl100k_base tokens', async () => {
    const sample = 'DevPose KV cache test — Türkçe + JSON {"ok":true}'
    const mod = await loadBpeEncoder('o200k_base')
    const ids = mod.encode(sample)
    expect(mod.decode(ids)).toBe(sample)

    const o200k = await analyzeBpeText(sample, 'o200k_base')
    const cl100kCount = await countExactBpeTokens(sample, 'cl100k_base')
    expect(o200k.tokenCount).toBe(ids.length)
    expect(cl100kCount).toBeGreaterThan(0)
  })

  it('pinpoints exact break line on timestamp break and reports 100% hit on clean append', async () => {
    const broken = await analyzeCachePrefixDiff(
      SAMPLE_CACHE_TIMESTAMP_BREAK.turnA,
      SAMPLE_CACHE_TIMESTAMP_BREAK.turnB,
      'o200k_base'
    )
    expect(broken.breakTokenIndex).not.toBeNull()
    expect(broken.hitRatePct).toBeLessThan(100)
    expect(broken.diagnoses.some((d) => d.cause.includes('Timestamp'))).toBe(true)

    const healthy = await analyzeCachePrefixDiff(
      SAMPLE_CACHE_CLEAN_APPEND.turnA,
      SAMPLE_CACHE_CLEAN_APPEND.turnB,
      'o200k_base'
    )
    expect(healthy.breakTokenIndex).toBeNull()
    expect(healthy.hitRatePct).toBe(100)
    expect(healthy.missedTokens).toBe(0)
  })
})

describe('Repo Packer & Zero-Server Share Hash', () => {
  it('skips node_modules, binaries, and .env secrets while packing valid XML', () => {
    expect(shouldIgnorePath('node_modules/react/index.js', true)).toBe(true)
    expect(shouldIgnorePath('.env.production', true)).toBe(true)
    expect(shouldIgnorePath('assets/logo.png', true)).toBe(true)
    expect(shouldIgnorePath('src/index.ts', true)).toBe(false)

    const packedFiles = SAMPLE_DEMO_REPO_FILES.map((f) => createPackedFile(f.path, f.content))
    const xml = buildPackedPrompt(packedFiles, 'xml', 'agent-gateway')
    expect(xml).toContain('<repository name="agent-gateway"')
    expect(xml).toContain('<file path="src/index.ts"')
  })

  it('encodes and decodes URL #s= snapshots cleanly', async () => {
    const hash = await encodeShareHash({
      v: 2,
      tool: 'bpe',
      payload: 'hello devpose',
      meta: { encoding: 'o200k_base' },
    })
    expect(hash.startsWith('#s=')).toBe(true)
    const decoded = await decodeShareHash(hash)
    expect(decoded).toEqual({
      v: 2,
      tool: 'bpe',
      payload: 'hello devpose',
      meta: { encoding: 'o200k_base' },
    })
  })
})
