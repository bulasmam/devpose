import yaml from 'js-yaml'

export type AgentFormat = 'claude' | 'cursor' | 'windsurf' | 'codex' | 'hermes'

export interface NormalizedMcpServer {
  name: string
  transport: 'stdio' | 'http' | 'sse'
  command?: string
  args?: string[]
  url?: string
  env?: Record<string, string>
  headers?: Record<string, string>
  enabled?: boolean
  estimatedTools: number
}

export interface SecretFinding {
  server: string
  key: string
  preview: string
  rule: string
}

export interface ParsedMcpResult {
  detectedFormat: AgentFormat | 'unknown'
  servers: NormalizedMcpServer[]
  secrets: SecretFinding[]
  estimatedTokens: number
  error?: string
}

export const SAMPLE_MCP_INPUT = `{
  "mcpServers": {
    "github": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-github"],
      "env": {
        "GITHUB_PERSONAL_ACCESS_TOKEN": "ghp_ExampleExposedToken991234567890"
      }
    },
    "postgres-prod": {
      "command": "uvx",
      "args": ["mcp-server-postgres", "postgresql://admin:Sup3rSecretPass@db.internal:5432/app"]
    },
    "experiential-gateway": {
      "url": "https://api.experientiallabs.ai/mcp",
      "headers": {
        "Authorization": "Bearer xpl_demo_00000000000000000000000000000000"
      }
    },
    "playwright": {
      "command": "npx",
      "args": ["@playwright/mcp@latest", "--headless"]
    }
  }
}`

export const SAMPLE_CODEX_TOML = `[mcp_servers.github]
command = "npx"
args = ["-y", "@modelcontextprotocol/server-github"]

[mcp_servers.github.env]
GITHUB_PERSONAL_ACCESS_TOKEN = "ghp_ExampleCodexToken1234567890"

[mcp_servers.linear]
url = "https://mcp.linear.app/mcp"

[mcp_servers.linear.headers]
Authorization = "Bearer lin_api_demo_token_9876543210"

[mcp_servers.postgres-readonly]
command = "uvx"
args = ["mcp-server-postgres", "postgresql://reader:ReadOnlyPass12@db.internal:5432/analytics"]`

export function estimateServerTokens(server: NormalizedMcpServer): number {
  return server.estimatedTools * 145
}

const KNOWN_TOOL_COUNTS: Record<string, number> = {
  github: 26,
  playwright: 22,
  postgres: 8,
  filesystem: 14,
  slack: 18,
  linear: 16,
  notion: 19,
  figma: 24,
  stripe: 18,
  docker: 12,
  brave: 6,
  fetch: 3,
}

const SECRET_PATTERNS: Array<{ rule: string; regex: RegExp }> = [
  { rule: 'OpenAI / Gateway Key', regex: /\bsk-[A-Za-z0-9_-]{12,}/g },
  { rule: 'Experiential Key', regex: /\bxpl_[A-Za-z0-9_-]{12,}/g },
  { rule: 'GitHub Token', regex: /\bgh[pousr]_[A-Za-z0-9_]{12,}/g },
  { rule: 'Google API Key', regex: /\bAIza[0-9A-Za-z_-]{20,}/g },
  { rule: 'Bearer Token', regex: /Bearer\s+[A-Za-z0-9._-]{12,}/gi },
  { rule: 'Connection URI Password', regex: /:\/\/[^:\s/]+:[^@\s]+@/g },
]

const SENSITIVE_KEY_RE = /(token|secret|password|api_?key|auth|credential|private)/i

function estimateToolsForServer(name: string, command?: string): number {
  const hay = `${name} ${command ?? ''}`.toLowerCase()
  for (const [kw, count] of Object.entries(KNOWN_TOOL_COUNTS)) {
    if (hay.includes(kw)) return count
  }
  return 10
}

function maskValue(val: string): string {
  if (val.length <= 10) return '***'
  return `${val.slice(0, 6)}...${val.slice(-4)}`
}

function scanSecrets(servers: NormalizedMcpServer[]): SecretFinding[] {
  const findings: SecretFinding[] = []
  const inspectPair = (server: string, key: string, rawVal: string) => {
    if (!rawVal || rawVal.startsWith('${') || rawVal.startsWith('<') || /\$\{[A-Z0-9_]+\}/.test(rawVal)) return
    let matched = false
    for (const { rule, regex } of SECRET_PATTERNS) {
      regex.lastIndex = 0
      if (regex.test(rawVal)) {
        findings.push({ server, key, preview: maskValue(rawVal), rule })
        matched = true
        break
      }
    }
    if (!matched && SENSITIVE_KEY_RE.test(key) && rawVal.length >= 6) {
      findings.push({ server, key, preview: maskValue(rawVal), rule: 'Sensitive Env/Header Key' })
    }
  }

  for (const s of servers) {
    for (const [k, v] of Object.entries(s.env ?? {})) inspectPair(s.name, `env.${k}`, v)
    for (const [k, v] of Object.entries(s.headers ?? {})) inspectPair(s.name, `headers.${k}`, v)
    for (const [idx, arg] of (s.args ?? []).entries()) inspectPair(s.name, `args[${idx}]`, arg)
  }
  return findings
}

function parseCodexToml(input: string): NormalizedMcpServer[] | null {
  const sectionRe = /^\[mcp_servers\.([A-Za-z0-9_.-]+)(?:\.(env|headers))?\]\s*$/gm
  const matches = [...input.matchAll(sectionRe)]
  if (matches.length === 0) return null

  const map = new Map<string, NormalizedMcpServer>()
  const ensure = (name: string): NormalizedMcpServer => {
    let cur = map.get(name)
    if (!cur) {
      cur = { name, transport: 'stdio', estimatedTools: estimateToolsForServer(name) }
      map.set(name, cur)
    }
    return cur
  }

  for (let i = 0; i < matches.length; i++) {
    const m = matches[i]
    const name = m[1]
    const sub = m[2]
    const start = (m.index ?? 0) + m[0].length
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? input.length) : input.length
    const block = input.slice(start, end)
    const srv = ensure(name)

    for (const rawLine of block.split(/\r?\n/)) {
      const line = rawLine.trim()
      if (!line || line.startsWith('#')) continue
      const eq = line.indexOf('=')
      if (eq === -1) continue
      const k = line.slice(0, eq).trim().replace(/^["']|["']$/g, '')
      const vRaw = line.slice(eq + 1).trim()

      if (sub === 'env') {
        srv.env = srv.env ?? {}
        srv.env[k] = vRaw.replace(/^["']|["']$/g, '')
      } else if (sub === 'headers') {
        srv.headers = srv.headers ?? {}
        srv.headers[k] = vRaw.replace(/^["']|["']$/g, '')
      } else if (k === 'command') {
        srv.command = vRaw.replace(/^["']|["']$/g, '')
      } else if (k === 'url') {
        srv.url = vRaw.replace(/^["']|["']$/g, '')
        srv.transport = 'http'
      } else if (k === 'args' && vRaw.startsWith('[')) {
        try {
          const parsed = JSON.parse(vRaw.replace(/'/g, '"'))
          if (Array.isArray(parsed)) srv.args = parsed.map(String)
        } catch {
          // ignore malformed array
        }
      } else if (k === 'enabled') {
        srv.enabled = vRaw !== 'false'
      }
    }
    srv.estimatedTools = estimateToolsForServer(srv.name, srv.command)
  }
  return [...map.values()]
}

function normalizeServerMap(rawMap: Record<string, unknown>): NormalizedMcpServer[] {
  const out: NormalizedMcpServer[] = []
  for (const [name, rawVal] of Object.entries(rawMap)) {
    if (!rawVal || typeof rawVal !== 'object') continue
    const obj = rawVal as Record<string, unknown>
    const url = typeof obj.url === 'string' ? obj.url : typeof obj.serverUrl === 'string' ? obj.serverUrl : undefined
    const command = typeof obj.command === 'string' ? obj.command : undefined
    const args = Array.isArray(obj.args) ? obj.args.map(String) : undefined
    const env =
      obj.env && typeof obj.env === 'object'
        ? Object.fromEntries(Object.entries(obj.env as Record<string, unknown>).map(([k, v]) => [k, String(v)]))
        : undefined
    const headers =
      obj.headers && typeof obj.headers === 'object'
        ? Object.fromEntries(Object.entries(obj.headers as Record<string, unknown>).map(([k, v]) => [k, String(v)]))
        : undefined
    const transport: 'stdio' | 'http' | 'sse' =
      obj.type === 'sse' ? 'sse' : url ? 'http' : 'stdio'

    out.push({
      name,
      transport,
      command,
      args,
      url,
      env,
      headers,
      enabled: obj.disabled === true ? false : obj.enabled !== false,
      estimatedTools: estimateToolsForServer(name, command),
    })
  }
  return out
}

export function parseMcpConfig(raw: string): ParsedMcpResult {
  const trimmed = raw.trim()
  if (!trimmed) {
    return { detectedFormat: 'unknown', servers: [], secrets: [], estimatedTokens: 0 }
  }

  // Try Codex TOML first if it contains [mcp_servers.
  if (trimmed.includes('[mcp_servers.')) {
    const tomlServers = parseCodexToml(trimmed)
    if (tomlServers && tomlServers.length > 0) {
      const secrets = scanSecrets(tomlServers)
      const estimatedTokens = tomlServers.reduce((acc, s) => acc + s.estimatedTools * 145, 0)
      return { detectedFormat: 'codex', servers: tomlServers, secrets, estimatedTokens }
    }
  }

  try {
    const parsed = yaml.load(trimmed) as Record<string, unknown> | null
    if (!parsed || typeof parsed !== 'object') {
      return {
        detectedFormat: 'unknown',
        servers: [],
        secrets: [],
        estimatedTokens: 0,
        error: 'Input must be a valid JSON, YAML, or Codex TOML config object.',
      }
    }

    let detectedFormat: AgentFormat = 'claude'
    let rawMap: Record<string, unknown> | undefined

    if (parsed.mcpServers && typeof parsed.mcpServers === 'object') {
      rawMap = parsed.mcpServers as Record<string, unknown>
      const firstVal = Object.values(rawMap)[0] as Record<string, unknown> | undefined
      if (firstVal && ('serverUrl' in firstVal || 'disabled' in firstVal)) {
        detectedFormat = 'windsurf'
      } else if (trimmed.startsWith('mcpServers:')) {
        detectedFormat = 'hermes'
      } else {
        detectedFormat = 'claude'
      }
    } else if (parsed.mcp_servers && typeof parsed.mcp_servers === 'object') {
      rawMap = parsed.mcp_servers as Record<string, unknown>
      detectedFormat = 'hermes'
    } else if (parsed.servers && typeof parsed.servers === 'object') {
      rawMap = parsed.servers as Record<string, unknown>
      detectedFormat = 'cursor'
    } else {
      // Assume bare map of servers
      rawMap = parsed
    }

    const servers = normalizeServerMap(rawMap)
    const secrets = scanSecrets(servers)
    const estimatedTokens = servers.reduce((acc, s) => acc + s.estimatedTools * 145, 0)
    return { detectedFormat, servers, secrets, estimatedTokens }
  } catch (err) {
    return {
      detectedFormat: 'unknown',
      servers: [],
      secrets: [],
      estimatedTokens: 0,
      error: err instanceof Error ? err.message : 'Unable to parse config.',
    }
  }
}

export function sanitizeServers(servers: NormalizedMcpServer[]): NormalizedMcpServer[] {
  const redact = (key: string, val: string): string => {
    for (const { regex } of SECRET_PATTERNS) {
      regex.lastIndex = 0
      if (regex.test(val)) {
        if (val.toLowerCase().startsWith('bearer ')) {
          return `Bearer \${${key.replace(/[^A-Za-z0-9_]/g, '_').toUpperCase()}}`
        }
        if (val.includes('://')) {
          return val.replace(/:\/\/([^:\s/]+):[^@\s]+@/, '://$1:${DB_PASSWORD}@')
        }
        return `\${${key.replace(/[^A-Za-z0-9_]/g, '_').toUpperCase()}}`
      }
    }
    if (SENSITIVE_KEY_RE.test(key) && val.length >= 6 && !val.startsWith('${')) {
      return `\${${key.replace(/[^A-Za-z0-9_]/g, '_').toUpperCase()}}`
    }
    return val
  }

  return servers.map((s) => ({
    ...s,
    env: s.env
      ? Object.fromEntries(Object.entries(s.env).map(([k, v]) => [k, redact(k, v)]))
      : undefined,
    headers: s.headers
      ? Object.fromEntries(Object.entries(s.headers).map(([k, v]) => [k, redact(`${s.name}_API_KEY`, v)]))
      : undefined,
    args: s.args?.map((a, idx) => redact(`ARG_${idx}`, a)),
  }))
}

export function formatMcpConfig(servers: NormalizedMcpServer[], target: AgentFormat): string {
  if (servers.length === 0) return '// Add at least one MCP server on the left'

  if (target === 'codex') {
    const blocks: string[] = []
    for (const s of servers) {
      const lines = [`[mcp_servers.${s.name}]`]
      if (s.url) {
        lines.push(`url = ${JSON.stringify(s.url)}`)
      } else {
        if (s.command) lines.push(`command = ${JSON.stringify(s.command)}`)
        if (s.args?.length) lines.push(`args = ${JSON.stringify(s.args)}`)
      }
      if (s.enabled === false) lines.push('enabled = false')
      if (s.env && Object.keys(s.env).length > 0) {
        lines.push('')
        lines.push(`[mcp_servers.${s.name}.env]`)
        for (const [k, v] of Object.entries(s.env)) {
          lines.push(`${k} = ${JSON.stringify(v)}`)
        }
      }
      if (s.headers && Object.keys(s.headers).length > 0) {
        lines.push('')
        lines.push(`[mcp_servers.${s.name}.headers]`)
        for (const [k, v] of Object.entries(s.headers)) {
          lines.push(`${k} = ${JSON.stringify(v)}`)
        }
      }
      blocks.push(lines.join('\n'))
    }
    return blocks.join('\n\n')
  }

  if (target === 'hermes') {
    const obj: Record<string, unknown> = {}
    for (const s of servers) {
      const entry: Record<string, unknown> = {}
      if (s.url) {
        entry.url = s.url
        if (s.headers && Object.keys(s.headers).length > 0) entry.headers = s.headers
      } else {
        if (s.command) entry.command = s.command
        if (s.args?.length) entry.args = s.args
        if (s.env && Object.keys(s.env).length > 0) entry.env = s.env
      }
      if (s.enabled === false) entry.enabled = false
      obj[s.name] = entry
    }
    return yaml.dump({ mcp_servers: obj }, { indent: 2, lineWidth: 110, noRefs: true })
  }

  if (target === 'windsurf') {
    const mcpServers: Record<string, unknown> = {}
    for (const s of servers) {
      const entry: Record<string, unknown> = {}
      if (s.url) {
        entry.serverUrl = s.url
        if (s.headers && Object.keys(s.headers).length > 0) entry.headers = s.headers
      } else {
        if (s.command) entry.command = s.command
        if (s.args?.length) entry.args = s.args
        if (s.env && Object.keys(s.env).length > 0) entry.env = s.env
      }
      if (s.enabled === false) entry.disabled = true
      mcpServers[s.name] = entry
    }
    return JSON.stringify({ mcpServers }, null, 2)
  }

  // claude or cursor
  const mcpServers: Record<string, unknown> = {}
  for (const s of servers) {
    const entry: Record<string, unknown> = {}
    if (s.url) {
      entry.type = s.transport === 'sse' ? 'sse' : 'http'
      entry.url = s.url
      if (s.headers && Object.keys(s.headers).length > 0) entry.headers = s.headers
    } else {
      if (target === 'claude') entry.type = 'stdio'
      if (s.command) entry.command = s.command
      if (s.args?.length) entry.args = s.args
      if (s.env && Object.keys(s.env).length > 0) entry.env = s.env
    }
    mcpServers[s.name] = entry
  }
  return JSON.stringify({ mcpServers }, null, 2)
}
