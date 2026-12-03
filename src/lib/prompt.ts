export interface PromptSection {
  title: string
  tokens: number
  chars: number
  lines: number
  ratio: number
  preview: string
}

export interface PromptLintFinding {
  severity: 'error' | 'warn' | 'info'
  rule: string
  message: string
}

export interface PromptProfileResult {
  totalTokens: number
  totalChars: number
  totalLines: number
  sections: PromptSection[]
  findings: PromptLintFinding[]
}

export const SAMPLE_SKILL_MD = `---
name: repo-security-reviewer
description: Audit repositories for leaked credentials and unsafe SQL/shell patterns.
---

Current timestamp: 2026-12-03T13:30:00Z
Session ID: 9f41b7c2-44aa-4d0e-9b13-112233445566

# Role & Scope
You are a senior application security reviewer. Inspect changed files first using ripgrep before opening large files. Never fabricate line numbers or file paths.

# Output Format
1. List critical vulnerabilities with exact file path and line range.
2. Provide minimal, drop-in patches without rewriting unrelated formatting.
3. End with verification commands and observed test results.

# Prohibitions
- Never bypass authentication checks or print full secret values in summaries.
- Always skip node_modules, dist, and lockfiles when scanning.`

export function estimateTokens(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  // Accurate heuristic for English + Turkish + code/Markdown (~3.75 chars/token + punctuation weight)
  const words = trimmed.split(/\s+/).length
  const charEst = Math.ceil(trimmed.length / 3.7)
  const symbolBonus = (trimmed.match(/[{}\[\]():;"'<>=/\\|]/g) ?? []).length * 0.22
  return Math.max(words, Math.round(charEst + symbolBonus))
}

export function profilePrompt(raw: string): PromptProfileResult {
  const totalChars = raw.length
  const totalLines = raw ? raw.split(/\r?\n/).length : 0
  const totalTokens = estimateTokens(raw)

  const lines = raw.split(/\r?\n/)
  const rawSections: Array<{ title: string; body: string[] }> = []
  let currentTitle = 'Preamble / Frontmatter'
  let currentBody: string[] = []

  for (const line of lines) {
    const heading = line.match(/^(#{1,3})\s+(.+)$/)
    if (heading) {
      if (currentBody.join('\n').trim()) {
        rawSections.push({ title: currentTitle, body: currentBody })
      }
      currentTitle = heading[2].trim()
      currentBody = [line]
    } else {
      currentBody.push(line)
    }
  }
  if (currentBody.join('\n').trim()) {
    rawSections.push({ title: currentTitle, body: currentBody })
  }

  const sections: PromptSection[] = rawSections.map((s) => {
    const joined = s.body.join('\n')
    const tokens = estimateTokens(joined)
    return {
      title: s.title,
      tokens,
      chars: joined.length,
      lines: s.body.length,
      ratio: totalTokens > 0 ? (tokens / totalTokens) * 100 : 0,
      preview: joined.trim().slice(0, 140),
    }
  })

  const findings: PromptLintFinding[] = []
  const topChunk = lines.slice(0, Math.min(25, lines.length)).join('\n')

  if (/\b20\d{2}-\d{2}-\d{2}[T\s]\d{2}:\d{2}/.test(topChunk) || /\{\{\s*(date|time|now|timestamp)\s*\}\}/i.test(topChunk)) {
    findings.push({
      severity: 'error',
      rule: 'Prefix Cache Busting (Timestamp)',
      message:
        'Dynamic date/timestamp appears near the top of your prompt. Moving it to the final user message restores 80–90% prompt-cache hit rates.',
    })
  }

  if (/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i.test(topChunk)) {
    findings.push({
      severity: 'error',
      rule: 'Prefix Cache Busting (UUID / Session ID)',
      message:
        'A per-session UUID sits in the static prefix. Every new session invalidates the KV/prompt cache for everything below this line.',
    })
  }

  if (totalTokens > 4000) {
    findings.push({
      severity: 'warn',
      rule: 'Heavy System Prefix',
      message: `System instructions use ~${totalTokens.toLocaleString()} tokens on every single turn. Consider lazy-loading skills on demand.`,
    })
  }

  if (raw.trim() && !raw.trim().startsWith('---') && /skill/i.test(raw)) {
    findings.push({
      severity: 'info',
      rule: 'Missing YAML Frontmatter',
      message: 'SKILL.md files work best with `name` and `description` frontmatter for agent skill discovery.',
    })
  }

  if (findings.length === 0 && raw.trim()) {
    findings.push({
      severity: 'info',
      rule: 'Cache-Friendly Prefix',
      message: 'No dynamic timestamps or UUIDs detected in the prefix. Static prompt caching should stay stable.',
    })
  }

  return { totalTokens, totalChars, totalLines, sections, findings }
}
