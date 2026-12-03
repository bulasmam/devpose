import { estimateTokens } from './prompt'

export type RuleFormat = 'claude' | 'cursor-mdc' | 'agents' | 'windsurf' | 'copilot'

export interface RuleMeta {
  description: string
  globs: string
  alwaysApply: boolean
}

export interface RuleLintItem {
  severity: 'warn' | 'info' | 'ok'
  rule: string
  message: string
}

export interface RuleConversionResult {
  detectedFormat: RuleFormat
  targetFormat: RuleFormat
  filename: string
  output: string
  tokens: number
  lines: number
  lint: RuleLintItem[]
}

export const RULE_FORMAT_INFO: Record<
  RuleFormat,
  { label: string; filename: string; badge: string }
> = {
  claude: {
    label: 'CLAUDE.md',
    filename: 'CLAUDE.md',
    badge: 'Claude Code',
  },
  'cursor-mdc': {
    label: 'cursor .mdc',
    filename: '.cursor/rules/project.mdc',
    badge: 'Cursor Rules',
  },
  agents: {
    label: 'AGENTS.md',
    filename: 'AGENTS.md',
    badge: 'Codex / OpenCode',
  },
  windsurf: {
    label: '.windsurfrules',
    filename: '.windsurfrules',
    badge: 'Windsurf',
  },
  copilot: {
    label: 'copilot',
    filename: '.github/copilot-instructions.md',
    badge: 'GitHub Copilot',
  },
}

const TARGET_BANNER_HEADINGS: Record<Exclude<RuleFormat, 'cursor-mdc'>, string> = {
  claude: '# CLAUDE.md — Project Coding & Agent Instructions',
  agents: '# AGENTS.md — Repository Agent Instructions',
  windsurf: '# .windsurfrules — Project Guidelines',
  copilot: '# Copilot Repository Instructions',
}

export const SAMPLE_AGENT_RULES = `# CLAUDE.md — Project Coding & Agent Instructions

## Build & Verification Commands
- Install deps: \`npm ci\`
- Type-check: \`npx tsc --noEmit\`
- Production build: \`npm run build\`
- Unit tests: \`npm test -- --run\`

## Architecture & Conventions
- Keep parsers and transformers pure under \`src/lib/\` with zero network side effects.
- Validate all external payloads at module boundaries before passing data to UI state.
- Use named exports for shared helpers and avoid duplicating logic across tool modules.

## Prohibitions
- Never hardcode API keys, bearer tokens, or private infrastructure hosts in tracked files.
- Never silently swallow errors or skip failing checks in test output.`

export const SAMPLE_CURSOR_MDC = `---
description: TypeScript + React workspace conventions and verification commands
globs: src/**/*.ts, src/**/*.tsx
alwaysApply: true
---

# Project Rules

## Commands
- Typecheck: \`npx tsc --noEmit\`
- Build: \`npm run build\`

## Rules
- Keep utility modules stateless and pure under \`src/lib/\`.
- Never disable strict TypeScript compiler checks or suppress lint failures.`

export function detectRuleFormat(raw: string): RuleFormat {
  const trimmed = raw.trim()
  if (/^---\r?\n[\s\S]*?(?:globs|alwaysApply|description)\s*:/m.test(trimmed)) {
    return 'cursor-mdc'
  }
  const head = trimmed.slice(0, 320)
  if (/^#\s*AGENTS(\.md)?\b/im.test(head) || /\bAGENTS\.md\b/i.test(head)) {
    return 'agents'
  }
  if (/windsurf|\.windsurfrules/i.test(head)) {
    return 'windsurf'
  }
  if (/copilot/i.test(head)) {
    return 'copilot'
  }
  return 'claude'
}

export function parseRuleInput(raw: string): {
  body: string
  meta: Partial<RuleMeta>
  detected: RuleFormat
} {
  const detected = detectRuleFormat(raw)
  const trimmed = raw.trim()
  const fmMatch = trimmed.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/)

  if (!fmMatch) {
    return { body: trimmed, meta: {}, detected }
  }

  const fmBlock = fmMatch[1]
  const body = fmMatch[2].trim()
  const meta: Partial<RuleMeta> = {}

  const descMatch = fmBlock.match(/^description:\s*(.+)$/m)
  if (descMatch) meta.description = descMatch[1].trim().replace(/^["']|["']$/g, '')

  const globsMatch = fmBlock.match(/^globs:\s*(.+)$/m)
  if (globsMatch) meta.globs = globsMatch[1].trim().replace(/^["']|["']$/g, '')

  const alwaysMatch = fmBlock.match(/^alwaysApply:\s*(true|false)$/im)
  if (alwaysMatch) meta.alwaysApply = alwaysMatch[1].toLowerCase() === 'true'

  return { body, meta, detected }
}

const VAGUE_FILLER_PATTERNS: Array<{ re: RegExp; phrase: string }> = [
  { re: /\bwrite clean code\b/i, phrase: '"write clean code"' },
  { re: /\bfollow best practices\b/i, phrase: '"follow best practices"' },
  { re: /\bbe helpful\b/i, phrase: '"be helpful"' },
  { re: /\bmake sure it works\b/i, phrase: '"make sure it works"' },
]

export function lintAgentRules(body: string, tokens: number): RuleLintItem[] {
  const items: RuleLintItem[] = []

  if (!body.trim()) {
    return [
      {
        severity: 'warn',
        rule: 'empty-rules',
        message: 'Input is empty. Paste CLAUDE.md, .cursorrules/.mdc, AGENTS.md, or Copilot rules.',
      },
    ]
  }

  if (tokens > 2500) {
    items.push({
      severity: 'warn',
      rule: 'token-budget',
      message: `~${tokens} tokens exceeds 2,500-token threshold. Split path-specific guidance into scoped .cursor/rules/*.mdc files.`,
    })
  }

  const matchedVague = VAGUE_FILLER_PATTERNS.filter((p) => p.re.test(body)).map((p) => p.phrase)
  if (matchedVague.length > 0) {
    items.push({
      severity: 'warn',
      rule: 'vague-instructions',
      message: `Avoid generic filler (${matchedVague.join(', ')}). Replace with verifiable file paths and concrete rules.`,
    })
  }

  const hasCommands = /\b(npm|pnpm|yarn|bun|pytest|cargo|go test|tsc|make|vitest|jest|ruff)\b/i.test(
    body
  )
  if (!hasCommands) {
    items.push({
      severity: 'info',
      rule: 'missing-verification-cmd',
      message: 'No explicit test/build/typecheck CLI command found (e.g. npx tsc --noEmit, pytest).',
    })
  }

  const hasBoundaries = /\b(never|do not|don't|avoid|prohibit|forbidden|must not)\b/i.test(body)
  if (!hasBoundaries) {
    items.push({
      severity: 'info',
      rule: 'missing-boundaries',
      message: 'Consider adding explicit Prohibitions (Never / Do not) so agents avoid unsafe edits.',
    })
  }

  if (items.length === 0) {
    items.push({
      severity: 'ok',
      rule: 'concise-actionable',
      message: 'Concise, specific rule set with concrete commands and clear agent boundaries.',
    })
  }

  return items
}

function normalizeLeadingTitle(
  body: string,
  target: Exclude<RuleFormat, 'cursor-mdc'>
): string {
  const lines = body.split(/\r?\n/)
  const targetHeading = TARGET_BANNER_HEADINGS[target]
  if (lines.length === 0) return targetHeading

  const first = lines[0].trim()
  const isKnownFormatHeading =
    /^#\s*(CLAUDE\.md|AGENTS\.md|\.windsurfrules|Copilot\b|Project Rules\b)/i.test(first)

  if (isKnownFormatHeading) {
    lines[0] = targetHeading
    return lines.join('\n').trim()
  }

  return `${targetHeading}\n\n${body.trim()}`.trim()
}

export function convertAgentRules(
  raw: string,
  target: RuleFormat,
  metaOverride: RuleMeta
): RuleConversionResult {
  const parsed = parseRuleInput(raw)
  const cleanBody = parsed.body
  const effectiveMeta: RuleMeta = {
    description:
      metaOverride.description.trim() ||
      parsed.meta.description ||
      'Project coding and verification instructions',
    globs: metaOverride.globs.trim() || parsed.meta.globs || '**/*',
    alwaysApply:
      typeof metaOverride.alwaysApply === 'boolean'
        ? metaOverride.alwaysApply
        : (parsed.meta.alwaysApply ?? true),
  }

  let output = ''
  if (target === 'cursor-mdc') {
    const frontmatter = [
      '---',
      `description: ${effectiveMeta.description}`,
      `globs: ${effectiveMeta.globs}`,
      `alwaysApply: ${effectiveMeta.alwaysApply}`,
      '---',
    ].join('\n')
    const strippedHeadingBody = cleanBody
      .replace(/^#\s*(CLAUDE\.md|AGENTS\.md|\.windsurfrules|Copilot[^\r\n]*)\s*\r?\n+/i, '')
      .trim()
    output = `${frontmatter}\n\n${strippedHeadingBody}`.trim()
  } else {
    output = normalizeLeadingTitle(cleanBody, target)
  }

  const tokens = estimateTokens(output)
  const lines = output ? output.split(/\r?\n/).length : 0
  const lint = lintAgentRules(cleanBody, tokens)

  return {
    detectedFormat: parsed.detected,
    targetFormat: target,
    filename: RULE_FORMAT_INFO[target].filename,
    output,
    tokens,
    lines,
    lint,
  }
}
