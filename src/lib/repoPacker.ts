import { BpeEncodingId, countExactBpeTokens } from './bpe'
import { estimateTokens } from './prompt'

export type PackFormat = 'xml' | 'markdown' | 'manifest'

export interface PackedFile {
  path: string
  content: string
  bytes: number
  lines: number
  tokens: number
  selected: boolean
  language: string
}

const IGNORED_DIRS = new Set([
  '.git',
  'node_modules',
  'dist',
  'build',
  '.next',
  '.nuxt',
  '.turbo',
  '.cache',
  'coverage',
  '__pycache__',
  '.venv',
  'venv',
  'target',
  '.DS_Store',
])

const IGNORED_FILES = new Set([
  'package-lock.json',
  'pnpm-lock.yaml',
  'yarn.lock',
  'bun.lockb',
  'Cargo.lock',
  'poetry.lock',
  'composer.lock',
])

const BINARY_EXT_RE =
  /\.(png|jpe?g|gif|webp|avif|ico|bmp|tiff|pdf|zip|tar|gz|tgz|7z|rar|woff2?|ttf|eot|otf|mp3|mp4|wav|webm|ogg|mov|exe|dll|so|dylib|wasm|bin|sqlite|db)$/i

const SECRET_FILE_RE = /(^|\/)(\.env(\..*)?|.*\.pem|.*\.key|.*\.p12|id_ed25519.*|id_rsa.*)$/i

export function shouldIgnoreDirName(dirName: string): boolean {
  return IGNORED_DIRS.has(dirName)
}

export function shouldIgnorePath(path: string, ignoreEnvSecrets = true): boolean {
  const norm = path.replace(/\\/g, '/').replace(/^\/+/, '')
  const segments = norm.split('/')
  for (let i = 0; i < segments.length - 1; i++) {
    if (IGNORED_DIRS.has(segments[i])) return true
  }
  const base = segments[segments.length - 1]
  if (IGNORED_FILES.has(base)) return true
  if (BINARY_EXT_RE.test(base)) return true
  if (ignoreEnvSecrets && SECRET_FILE_RE.test(norm)) return true
  return false
}

export function inferLanguage(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase() ?? ''
  const map: Record<string, string> = {
    ts: 'typescript',
    tsx: 'tsx',
    js: 'javascript',
    jsx: 'jsx',
    mjs: 'javascript',
    cjs: 'javascript',
    py: 'python',
    rs: 'rust',
    go: 'go',
    json: 'json',
    yaml: 'yaml',
    yml: 'yaml',
    toml: 'toml',
    md: 'markdown',
    mdc: 'markdown',
    css: 'css',
    html: 'html',
    sh: 'bash',
    sql: 'sql',
    dockerfile: 'dockerfile',
  }
  return map[ext] || 'text'
}

export function createPackedFile(path: string, content: string): PackedFile {
  const norm = path.replace(/\\/g, '/').replace(/^\/+/, '')
  return {
    path: norm,
    content,
    bytes: new TextEncoder().encode(content).length,
    lines: content ? content.split(/\r?\n/).length : 0,
    tokens: estimateTokens(content),
    selected: true,
    language: inferLanguage(norm),
  }
}

export async function recountFilesExactBpe(
  files: PackedFile[],
  encoding: BpeEncodingId = 'o200k_base'
): Promise<PackedFile[]> {
  return Promise.all(
    files.map(async (f) => ({
      ...f,
      tokens: await countExactBpeTokens(f.content, encoding),
    }))
  )
}

export function buildDirectoryTree(paths: string[]): string {
  const sorted = [...paths].sort()
  return sorted.join('\n')
}

function escapeXmlAttr(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}

export function buildPackedPrompt(
  files: PackedFile[],
  format: PackFormat,
  projectName = 'repository'
): string {
  const selected = files.filter((f) => f.selected)
  if (selected.length === 0) {
    return '# No files selected. Pick or drop a folder, or toggle files in the tree.'
  }

  const tree = buildDirectoryTree(selected.map((f) => f.path))
  const totalTokens = selected.reduce((sum, f) => sum + f.tokens, 0)

  if (format === 'manifest') {
    const rows = selected
      .map((f) => `${String(f.tokens).padStart(7, ' ')} tok  | ${String(f.lines).padStart(5, ' ')} lines | ${f.path}`)
      .join('\n')
    return `# Repository Manifest: ${projectName}\n# Files: ${selected.length} · Total Tokens: ${totalTokens}\n\n${rows}`
  }

  if (format === 'markdown') {
    const sections = selected
      .map(
        (f) =>
          `## \`${f.path}\` (${f.tokens} tok)\n\n\`\`\`${f.language}\n${f.content.trimEnd()}\n\`\`\``
      )
      .join('\n\n')
    return `# Repository: ${projectName}\n\nFiles: ${selected.length} · Total Tokens: ${totalTokens}\n\n## Directory Tree\n\`\`\`text\n${tree}\n\`\`\`\n\n${sections}`
  }

  const fileBlocks = selected
    .map(
      (f) =>
        `<file path="${escapeXmlAttr(f.path)}" tokens="${f.tokens}">\n${f.content.trimEnd()}\n</file>`
    )
    .join('\n\n')

  return `<repository name="${escapeXmlAttr(projectName)}" files="${selected.length}" tokens="${totalTokens}">\n<directory_tree>\n${tree}\n</directory_tree>\n\n<files>\n${fileBlocks}\n</files>\n</repository>`
}

export const SAMPLE_DEMO_REPO_FILES: Array<{ path: string; content: string }> = [
  {
    path: 'package.json',
    content: `{
  "name": "agent-gateway",
  "version": "1.2.0",
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "test": "vitest run"
  },
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.12.0",
    "zod": "^3.24.0"
  }
}`,
  },
  {
    path: 'CLAUDE.md',
    content: `# CLAUDE.md
- Run \`npm test\` after every schema change.
- Sort tool definitions deterministically before hashing KV prefixes.
- Never place dynamic timestamps or request UUIDs above line 1 of system instructions.`,
  },
  {
    path: 'src/index.ts',
    content: `import { buildStaticPrefix } from './cache/prefix.js'
import { executeTool } from './tools/router.js'

export async function runAgentTurn(userQuery: string) {
  const prefix = buildStaticPrefix('agent-gateway', ['read_file', 'query_db'])
  return {
    prefixTokens: prefix.length,
    result: await executeTool('read_file', { path: 'README.md', userQuery }),
  }
}`,
  },
  {
    path: 'src/cache/prefix.ts',
    content: `export function buildStaticPrefix(serviceName: string, tools: string[]): string {
  const sortedTools = [...tools].sort()
  return [
    \`SERVICE=\${serviceName}\`,
    \`TOOLS=\${JSON.stringify(sortedTools)}\`,
  ].join('\\n')
}`,
  },
  {
    path: 'src/tools/router.ts',
    content: `export async function executeTool(name: string, args: Record<string, unknown>) {
  if (!name) throw new Error('Tool name is required')
  return { ok: true, tool: name, args }
}`,
  },
]
