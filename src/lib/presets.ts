import { AgentFormat, SAMPLE_CODEX_TOML, SAMPLE_MCP_INPUT } from './mcp'
import { SimulationParams } from './pricing'
import { SAMPLE_SKILL_MD } from './prompt'
import { SchemaTarget } from './schema'

export type ToolId = 'mcp' | 'cost' | 'schema' | 'prompt'

export interface WorkflowPreset {
  key: string
  tool: ToolId
  badge: string
  title: string
  description: string
  accent: 'amber' | 'emerald' | 'sky' | 'rose'
  mcp?: {
    rawInput: string
    target: AgentFormat
  }
  cost?: {
    params: Partial<SimulationParams>
  }
  schema?: {
    rawInput: string
    target: SchemaTarget
    autoFix?: boolean
  }
  prompt?: {
    text: string
  }
}

export const WORKFLOW_PRESETS: WorkflowPreset[] = [
  {
    key: 'claude-to-hermes',
    tool: 'mcp',
    badge: 'MCP Config',
    title: 'Claude .mcp.json -> Hermes YAML',
    description: 'Convert multi-server Claude configs to Hermes YAML and redact leaked tokens.',
    accent: 'amber',
    mcp: {
      rawInput: SAMPLE_MCP_INPUT,
      target: 'hermes',
    },
  },
  {
    key: 'codex-to-cursor',
    tool: 'mcp',
    badge: 'TOML -> JSON',
    title: 'Codex config.toml -> Cursor MCP',
    description: 'Migrate [mcp_servers.*] TOML blocks cleanly into Cursor JSON and inspect context bloat.',
    accent: 'sky',
    mcp: {
      rawInput: SAMPLE_CODEX_TOML,
      target: 'cursor',
    },
  },
  {
    key: 'cache-audit-25',
    tool: 'cost',
    badge: 'Cache ROI',
    title: '25-Turn Agent Cache Audit',
    description: 'Model 14k system prefix, 90% KV cache hit rate, and 2x reasoning overhead across models.',
    accent: 'emerald',
    cost: {
      params: {
        turns: 25,
        prefixTokens: 14000,
        growthPerTurn: 1400,
        outputPerTurn: 500,
        thinkingMultiplier: 2,
        cacheHitRate: 0.9,
        sessionsPerDay: 30,
      },
    },
  },
  {
    key: 'ts-to-openai-strict',
    tool: 'schema',
    badge: 'Schema Fixer',
    title: 'TS Interface -> OpenAI Strict Tool',
    description: 'Auto-fix nullable optional fields and additionalProperties: false for strict structured outputs.',
    accent: 'amber',
    schema: {
      rawInput: `export interface CreateDeploymentArgs {\n  service: string;\n  environment: 'staging' | 'production';\n  dryRun?: boolean;\n  rolloutPercent?: number;\n  notifyChannels?: string[];\n}`,
      target: 'openai-strict',
      autoFix: true,
    },
  },
  {
    key: 'skill-cache-lint',
    tool: 'prompt',
    badge: 'KV Linter',
    title: 'Catch Cache-Busting SKILL.md Lines',
    description: 'Spot dynamic timestamps and session UUIDs that silently destroy 80-90% prompt caching.',
    accent: 'rose',
    prompt: {
      text: SAMPLE_SKILL_MD,
    },
  },
]
