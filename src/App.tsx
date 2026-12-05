import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import * as Tooltip from '@radix-ui/react-tooltip'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { Check, Copy } from 'lucide-react'
import { Toaster, toast } from 'sonner'
import { CommandMenu } from './components/CommandMenu'
import { GlyphArtCanvas } from './components/GlyphArtCanvas'
import { PresetCarousel } from './components/PresetCarousel'
import { GlyphScrambleText, TypewriterCommand } from './components/TerminalMotion'
import PhishXrayDemo from './components/PhishXrayDemo'
import type { BpeEncodingId } from './lib/bpe'
import { ToolId, WorkflowPreset } from './lib/presets'
import {
  ROUTE_META,
  SITE_ORIGIN,
  getRouteByPath,
  getRouteByTool,
} from './lib/routes'
import { decodeShareHash } from './lib/share'

import type { RulesPresetPayload } from './tools/AgentRulesSync'
import type { BpePresetPayload } from './tools/BpeTokenizer'
import type { CacheDiffPresetPayload } from './tools/CacheDiffDebugger'
import type { CostPresetPayload } from './tools/CostSimulator'
import type { RepairPresetPayload } from './tools/JsonRepairStudio'
import type { McpPresetPayload } from './tools/McpStudio'
import type { PromptPresetPayload } from './tools/PromptProfiler'
import type { RepoPackerPresetPayload } from './tools/RepoPacker'
import type { SchemaPresetPayload } from './tools/SchemaFixer'
import type { SsePresetPayload } from './tools/SseInspector'
import type { ToonPresetPayload } from './tools/ToonConverter'

const McpStudio = lazy(() => import('./tools/McpStudio'))
const CostSimulator = lazy(() => import('./tools/CostSimulator'))
const SchemaFixer = lazy(() => import('./tools/SchemaFixer'))
const PromptProfiler = lazy(() => import('./tools/PromptProfiler'))
const ToonConverter = lazy(() => import('./tools/ToonConverter'))
const JsonRepairStudio = lazy(() => import('./tools/JsonRepairStudio'))
const AgentRulesSync = lazy(() => import('./tools/AgentRulesSync'))
const SseInspector = lazy(() => import('./tools/SseInspector'))
const BpeTokenizer = lazy(() => import('./tools/BpeTokenizer'))
const CacheDiffDebugger = lazy(() => import('./tools/CacheDiffDebugger'))
const RepoPacker = lazy(() => import('./tools/RepoPacker'))

const GITHUB_URL = 'https://github.com/bulasmam/devpose'
const ARCH_XRAY_GITHUB_URL = 'https://github.com/bulasmam/arch-xray'
const ARCH_XRAY_NPM_URL = 'https://www.npmjs.com/package/@posewalker/arch-xray'
const PHISH_XRAY_GITHUB_URL = 'https://github.com/bulasmam/phish-xray'
const PHISH_XRAY_NPM_URL = 'https://www.npmjs.com/package/@posewalker/phish-xray'
const PHISH_XRAY_ENDPOINT = 'https://devpose.net/phish-xray/mcp'

const TOOLS: Array<{
  id: ToolId
  key: string
  cmd: string
  path: string
  name: string
  tagline: string
}> = [
  {
    id: 'mcp',
    key: '1',
    cmd: 'mcp',
    path: '/mcp-converter',
    name: 'mcp studio',
    tagline: 'convert claude, cursor, windsurf, codex & hermes configs + scan secrets',
  },
  {
    id: 'cost',
    key: '2',
    cmd: 'cost',
    path: '/agent-cost-calculator',
    name: 'cost & cache',
    tagline: 'model multi-turn openrouter pricing & kv prompt-cache savings',
  },
  {
    id: 'schema',
    key: '3',
    cmd: 'schema',
    path: '/tool-schema-fixer',
    name: 'schema fixer',
    tagline: 'audit & fix json schema or ts interfaces for openai strict, anthropic & gemini',
  },
  {
    id: 'prompt',
    key: '4',
    cmd: 'skill',
    path: '/skill-md-profiler',
    name: 'SKILL.md lint',
    tagline: 'inspect section token budgets and strip cache-busting lines from prefixes',
  },
  {
    id: 'toon',
    key: '5',
    cmd: 'toon',
    path: '/toon-converter',
    name: 'json <-> toon',
    tagline: 'compress structured json arrays into toon and cut llm input tokens by 35-55%',
  },
  {
    id: 'repair',
    key: '6',
    cmd: 'repair',
    path: '/json-repair',
    name: 'json repair',
    tagline: 'fix malformed or truncated llm json and generate typescript, zod & pydantic v2',
  },
  {
    id: 'rules',
    key: '7',
    cmd: 'rules',
    path: '/agent-rules-converter',
    name: 'rules sync',
    tagline: 'sync CLAUDE.md, cursor .mdc frontmatter, AGENTS.md, windsurf & copilot rules',
  },
  {
    id: 'sse',
    key: '8',
    cmd: 'sse',
    path: '/sse-stream-inspector',
    name: 'sse stream',
    tagline: 'reassemble openai, anthropic & gemini sse chunks, thinking & tool calls locally',
  },
  {
    id: 'bpe',
    key: '9',
    cmd: 'bpe',
    path: '/bpe-tokenizer',
    name: 'bpe tokenizer',
    tagline: 'exact o200k_base & cl100k_base bpe boundaries, token IDs & shareable URL fragments',
  },
  {
    id: 'diff',
    key: '0',
    cmd: 'diff',
    path: '/cache-diff',
    name: 'kv cache diff',
    tagline: 'pinpoint exact bpe token where prompt caching broke & measure wasted spend',
  },
  {
    id: 'repo',
    key: 'r',
    cmd: 'repo',
    path: '/repo-packer',
    name: 'repo packer',
    tagline: 'drop a local codebase to pack into xml/markdown prompts with exact bpe counts',
  },
]

const HERO_COMMANDS: Array<{
  tab: string
  cmd: string
  stdout: string
  tool?: ToolId
}> = [
  {
    tab: 'bpe',
    cmd: 'npx devpose bpe prompt.txt --encoding o200k_base',
    stdout: '# exact o200k_base vs cl100k_base token slices · 0 B uploaded',
    tool: 'bpe',
  },
  {
    tab: 'diff',
    cmd: 'npx devpose diff turn1.json turn2.json --kv-break',
    stdout: '# cache break detected at tok #28 (line 5) · saves $675 / 10k turns',
    tool: 'diff',
  },
  {
    tab: 'repo',
    cmd: 'npx devpose repo ./agent-gateway --format xml',
    stdout: '# auto-skipped .git, node_modules, .env · 100% browser RAM pack',
    tool: 'repo',
  },
  {
    tab: 'mcp',
    cmd: 'npx devpose mcp --from claude --to hermes --redact',
    stdout: '# 4 servers normalized · 3 plaintext secrets redacted · 0 B uploaded',
    tool: 'mcp',
  },
  {
    tab: 'sse',
    cmd: 'npx devpose sse stream.log --reassemble',
    stdout: '# 9 sse frames merged · thinking_delta separated · tool_calls validated',
    tool: 'sse',
  },
  {
    tab: 'arch',
    cmd: 'npm install -g @posewalker/arch-xray && arch-xray scan --code ./repo',
    stdout: '# static routes -> Mermaid topology, OpenAPI, TypeScript SDK & redacted AGENTS.md',
  },
  {
    tab: 'phish',
    cmd: 'npm install -g @posewalker/phish-xray && phish-xray serve --port 8787',
    stdout: '# passive phishing triage over MCP · no link clicks · no message logs',
  },
  {
    tab: 'git',
    cmd: `git clone ${GITHUB_URL}.git`,
    stdout: '# MIT licence · 11 browser utilities · real BPE + zero telemetry',
  },
]

const DIFF_ROWS: Array<{
  line: number
  kind: 'hunk' | 'del' | 'add'
  text: string
}> = [
  { line: 1, kind: 'hunk', text: '@@ how your agent workflows stay clean @@' },
  { line: 2, kind: 'del', text: '- pasting API keys, repos, or SSE logs into hosted tools' },
  { line: 3, kind: 'del', text: '- guessing why KV prompt caching dropped or how BPE splits tokens' },
  { line: 4, kind: 'add', text: 'exact o200k/cl100k BPE tokenizer, KV cache diff & zero-upload repo packer' },
  { line: 5, kind: 'add', text: 'local MCP redactor, TOON optimizer, schema fixer, rules sync & SSE inspector' },
  { line: 6, kind: 'add', text: 'MIT open source at github.com/bulasmam/devpose' },
]

export default function App() {
  const initialRoute = getRouteByPath(
    typeof window !== 'undefined' ? window.location.pathname : '/'
  )
  const [active, setActive] = useState<ToolId>(initialRoute.tool)
  const [heroTab, setHeroTab] = useState<string>(
    HERO_COMMANDS.some((c) => c.tab === initialRoute.tool) ? initialRoute.tool : 'bpe'
  )
  const [heroCopied, setHeroCopied] = useState(false)
  const [cmdOpen, setCmdOpen] = useState(false)
  const workbenchRef = useRef<HTMLElement | null>(null)

  const [mcpPreset, setMcpPreset] = useState<McpPresetPayload | null>(null)
  const [costPreset, setCostPreset] = useState<CostPresetPayload | null>(null)
  const [schemaPreset, setSchemaPreset] = useState<SchemaPresetPayload | null>(null)
  const [promptPreset, setPromptPreset] = useState<PromptPresetPayload | null>(null)
  const [toonPreset, setToonPreset] = useState<ToonPresetPayload | null>(null)
  const [repairPreset, setRepairPreset] = useState<RepairPresetPayload | null>(null)
  const [rulesPreset, setRulesPreset] = useState<RulesPresetPayload | null>(null)
  const [ssePreset, setSsePreset] = useState<SsePresetPayload | null>(null)
  const [bpePreset, setBpePreset] = useState<BpePresetPayload | null>(null)
  const [diffPreset, setDiffPreset] = useState<CacheDiffPresetPayload | null>(null)
  const [repoPreset, setRepoPreset] = useState<RepoPackerPresetPayload | null>(null)

  // Decode zero-server URL #s=... fragment on initial load
  useEffect(() => {
    const hash = window.location.hash
    if (!hash.startsWith('#s=')) return
    decodeShareHash(hash).then((snap) => {
      if (!snap) return
      const id = Date.now()
      if (snap.tool === 'bpe') {
        setBpePreset({
          id,
          text: snap.payload,
          encoding: (snap.meta?.encoding as BpeEncodingId) || 'o200k_base',
        })
      } else if (snap.tool === 'diff') {
        try {
          const parsed = JSON.parse(snap.payload) as { turnA?: string; turnB?: string }
          setDiffPreset({
            id,
            turnA: parsed.turnA ?? '',
            turnB: parsed.turnB ?? '',
          })
        } catch {
          return
        }
      } else if (snap.tool === 'prompt') {
        setPromptPreset({ id, text: snap.payload })
      } else if (snap.tool === 'sse') {
        setSsePreset({ id, rawStream: snap.payload })
      }
      setActive(snap.tool)
      window.setTimeout(() => {
        workbenchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 120)
      toast.info(`restored shared ${snap.tool} snapshot from URL fragment`)
    })
  }, [])

  // Sync browser back/forward history
  useEffect(() => {
    const onPopState = () => {
      const route = getRouteByPath(window.location.pathname)
      setActive(route.tool)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  // Keep <title>, <meta description>, and <link rel="canonical"> updated dynamically
  useEffect(() => {
    const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/'
    const route = cleanPath === '/' ? ROUTE_META[0] : getRouteByTool(active)
    document.title = route.title
    const descEl = document.querySelector('meta[name="description"]')
    if (descEl) descEl.setAttribute('content', route.description)
    const canonEl = document.querySelector('link[rel="canonical"]')
    if (canonEl) canonEl.setAttribute('href', `${SITE_ORIGIN}${route.path === '/' ? '' : route.path}`)
  }, [active])

  // If user landed directly on a dedicated tool path (e.g. /bpe-tokenizer), scroll cleanly after mount
  useEffect(() => {
    const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/'
    if (cleanPath !== '/') {
      const timer = window.setTimeout(() => {
        workbenchRef.current?.scrollIntoView({ behavior: 'auto', block: 'start' })
      }, 80)
      return () => window.clearTimeout(timer)
    }
  }, [])

  const navigateTool = (tool: ToolId, scroll = false) => {
    setActive(tool)
    const targetRoute = getRouteByTool(tool)
    if (window.location.pathname !== targetRoute.path) {
      window.history.pushState({}, '', targetRoute.path)
    }
    if (scroll) {
      workbenchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'TEXTAREA' ||
          target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }
      const match = TOOLS.find((t) => t.key === e.key.toLowerCase())
      if (match) navigateTool(match.id, false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const handleSelectPreset = (preset: WorkflowPreset) => {
    const id = Date.now() + Math.floor(Math.random() * 1000)
    if (preset.tool === 'mcp' && preset.mcp) {
      setMcpPreset({ id, ...preset.mcp })
    } else if (preset.tool === 'cost' && preset.cost) {
      setCostPreset({ id, ...preset.cost })
    } else if (preset.tool === 'schema' && preset.schema) {
      setSchemaPreset({ id, ...preset.schema })
    } else if (preset.tool === 'prompt' && preset.prompt) {
      setPromptPreset({ id, ...preset.prompt })
    } else if (preset.tool === 'toon' && preset.toon) {
      setToonPreset({ id, ...preset.toon })
    } else if (preset.tool === 'repair' && preset.repair) {
      setRepairPreset({ id, ...preset.repair })
    } else if (preset.tool === 'rules' && preset.rules) {
      setRulesPreset({ id, ...preset.rules })
    } else if (preset.tool === 'sse' && preset.sse) {
      setSsePreset({ id, ...preset.sse })
    } else if (preset.tool === 'bpe' && preset.bpe) {
      setBpePreset({ id, ...preset.bpe })
    } else if (preset.tool === 'diff' && preset.diff) {
      setDiffPreset({ id, ...preset.diff })
    } else if (preset.tool === 'repo' && preset.repo) {
      setRepoPreset({ id, ...preset.repo })
    }
    navigateTool(preset.tool, true)
    toast.info(`loaded ${preset.key}`)
  }

  const currentHeroCmd = HERO_COMMANDS.find((c) => c.tab === heroTab) ?? HERO_COMMANDS[0]
  const currentTool = TOOLS.find((t) => t.id === active) ?? TOOLS[0]
  const activeSeo = getRouteByTool(active)

  const copyHeroCmd = async () => {
    await navigator.clipboard.writeText(currentHeroCmd.cmd)
    setHeroCopied(true)
    toast.success('copied command')
    setTimeout(() => setHeroCopied(false), 1400)
  }

  return (
    <MotionConfig reducedMotion="user">
      <Tooltip.Provider delayDuration={200}>
        <div className="min-h-screen bg-[var(--color-paper)] text-[var(--color-ink)]">
          {/* Top Terminal Bar */}
          <header className="sticky top-0 z-40 h-12 border-b border-[var(--color-rule)] bg-[var(--color-paper)]">
            <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-4 sm:px-6">
              <div className="flex h-full items-center">
                <a
                  href="/"
                  onClick={(e) => {
                    e.preventDefault()
                    window.history.pushState({}, '', '/')
                    setActive('mcp')
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                  className="flex h-full items-center bg-[var(--color-accent)] px-4 text-xs font-medium text-[var(--color-accent-ink)]"
                >
                  devpose
                </a>

                <nav aria-label="Primary navigation" className="ml-3 hidden items-center gap-2 text-[10px] xl:flex">
                  {TOOLS.map((t) => (
                    <a
                      key={t.id}
                      href={t.path}
                      onClick={(e) => {
                        e.preventDefault()
                        navigateTool(t.id, true)
                      }}
                      className={`whitespace-nowrap transition-colors duration-75 [transition-timing-function:steps(1)] ${
                        active === t.id
                          ? 'text-[var(--color-accent)]'
                          : 'text-[var(--color-ink-2)] hover:text-[var(--color-accent)]'
                      }`}
                    >
                      <span className="text-[var(--color-muted)]">{t.key} </span>
                      {t.cmd}
                    </a>
                  ))}
                  {[
                    { href: '#arch-xray', label: 'arch-xray' },
                    { href: '#phish-xray', label: 'phish-xray' },
                  ].map((link) => (
                    <a
                      key={link.href}
                      href={link.href}
                      className="whitespace-nowrap text-[var(--color-ink-2)] transition-colors duration-75 [transition-timing-function:steps(1)] hover:text-[var(--color-accent)]"
                    >
                      <span className="text-[var(--color-muted)]">+ </span>
                      {link.label}
                    </a>
                  ))}
                  <a
                    href="#faq"
                    className="whitespace-nowrap text-[var(--color-ink-2)] transition-colors duration-75 [transition-timing-function:steps(1)] hover:text-[var(--color-accent)]"
                  >
                    <span className="text-[var(--color-muted)]">? </span>faq
                  </a>
                </nav>
              </div>

              <div className="flex shrink-0 items-center gap-3 text-xs">
                <a href="#phish-xray" className="t-link text-xs xl:hidden">
                  phish-xray
                </a>
                <button
                  type="button"
                  onClick={() => setCmdOpen(true)}
                  className="text-[var(--color-muted)] transition-colors duration-75 [transition-timing-function:steps(1)] hover:text-[var(--color-accent)]"
                >
                  ⌘K
                </button>
                <span className="hidden text-[var(--color-muted)] sm:inline">MIT</span>
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="t-link text-xs"
                >
                  source
                </a>
              </div>
            </div>
          </header>

          <main id="top">
            {/* Section 1: Terminal Split Hero with Live 3D Rotating Phosphor Sculpture */}
            <section className="border-b border-[var(--color-rule)] py-14 lg:py-20">
              <div className="mx-auto max-w-6xl px-4 sm:px-6">
                <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
                  <div className="lg:col-span-6">
                    <motion.h1
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, ease: 'easeOut' }}
                      className="text-3xl sm:text-5xl"
                    >
                      Your agent stack,
                      <br />
                      audited in one
                      <br />
                      local shell.
                    </motion.h1>

                    <motion.p
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, delay: 0.08, ease: 'easeOut' }}
                      className="mt-6 max-w-lg text-sm text-[var(--color-ink-2)] sm:text-[15px]"
                    >
                      Eleven browser-native utilities plus companion MCP/security CLIs: exact BPE tokenizer,
                      KV cache prefix diff, zero-upload repo packer, architecture extraction, passive phishing triage &amp; SSE inspector.
                    </motion.p>

                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, delay: 0.16, ease: 'easeOut' }}
                      className="t-well mt-8 max-w-xl"
                    >
                      <div className="flex gap-5 overflow-x-auto whitespace-nowrap border-b border-[var(--color-rule)] px-4 text-xs [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                        {HERO_COMMANDS.map((item) => (
                          <button
                            key={item.tab}
                            type="button"
                            onClick={() => {
                              setHeroTab(item.tab)
                              if (item.tool) setActive(item.tool)
                            }}
                            className={`relative py-2.5 transition-colors duration-75 [transition-timing-function:steps(1)] ${
                              heroTab === item.tab
                                ? 'text-[var(--color-ink)]'
                                : 'text-[var(--color-muted)] hover:text-[var(--color-ink-2)]'
                            }`}
                          >
                            {item.tab}
                            {heroTab === item.tab && (
                              <motion.span
                                layoutId="hero-cmd-underline"
                                transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                                className="absolute inset-x-0 bottom-0 h-0.5 bg-[var(--color-accent)]"
                              />
                            )}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-start justify-between gap-3 px-4 py-4">
                        <TypewriterCommand
                          command={currentHeroCmd.cmd}
                          stdoutLine={currentHeroCmd.stdout}
                        />
                        <button
                          type="button"
                          onClick={copyHeroCmd}
                          aria-label="Copy shell command"
                          className="mt-0.5 shrink-0 p-1 text-[var(--color-muted)] hover:text-[var(--color-accent)]"
                        >
                          {heroCopied ? (
                            <Check className="h-4 w-4 text-[var(--color-accent)]" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </motion.div>

                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, delay: 0.24, ease: 'easeOut' }}
                      className="mt-5 flex flex-wrap items-center gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => workbenchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                        className="t-btn-primary px-5 py-2.5 text-xs"
                      >
                        open workbench
                      </button>
                      <button
                        type="button"
                        onClick={() => setCmdOpen(true)}
                        className="t-btn-secondary px-4 py-2.5 text-xs"
                      >
                        command menu ⌘K
                      </button>
                    </motion.div>

                    <div className="mt-6 text-xs text-[var(--color-muted)]">
                      MIT licence <span className="px-2">/</span> real BPE in RAM{' '}
                      <span className="px-2">/</span> zero telemetry
                    </div>
                  </div>

                  <div className="lg:col-span-6">
                    <GlyphArtCanvas mode={active} />
                  </div>
                </div>
              </div>
            </section>

            {/* Section 2: Animated Unified Diff */}
            <section id="diff" className="border-b border-[var(--color-rule)] py-16">
              <div className="mx-auto max-w-6xl px-4 sm:px-6">
                <div className="mb-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
                  <h2 className="text-2xl sm:text-4xl">
                    What you get
                    <br />
                    to delete.
                  </h2>
                  <p className="max-w-md text-xs text-[var(--color-ink-2)] sm:text-sm">
                    The eleven workbench tools run in your browser, with no server in the middle of your codebases, tokens, or prompts.
                  </p>
                </div>

                <div className="t-well">
                  <div className="grid grid-cols-1 border-b border-[var(--color-rule-2)] px-4 py-2.5 text-xs text-[var(--color-muted)] sm:grid-cols-2">
                    <span>--- a/agent-workflow</span>
                    <span>+++ b/devpose-local</span>
                  </div>

                  <div className="divide-y divide-[var(--color-rule)] text-xs sm:text-sm">
                    {DIFF_ROWS.map((row, idx) => (
                      <motion.div
                        key={row.line}
                        initial={{ opacity: 0, x: -12 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true, amount: 0.25 }}
                        transition={{ duration: 0.24, delay: idx * 0.07, ease: 'easeOut' }}
                        className={`flex items-center gap-6 px-4 py-3 ${
                          row.kind === 'add'
                            ? 't-diff-add'
                            : row.kind === 'del'
                              ? 't-diff-del'
                              : ''
                        }`}
                      >
                        <span className="w-5 shrink-0 text-right text-[var(--color-rule-2)]">
                          {row.line}
                        </span>
                        {row.kind === 'add' ? (
                          <span>
                            <span className="text-[var(--color-accent)]">+</span> {row.text}
                          </span>
                        ) : (
                          <span className={row.kind === 'hunk' ? 'text-[var(--color-muted)]' : ''}>
                            {row.text}
                          </span>
                        )}
                      </motion.div>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Section 3: Decoded Figures Strip */}
            <section aria-label="Workbench metrics" className="border-b border-[var(--color-rule)] py-12">
              <div className="mx-auto max-w-6xl px-4 sm:px-6">
                <div className="grid grid-cols-2 divide-y divide-[var(--color-rule)] border border-[var(--color-rule)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                  <div className="p-6">
                    <div className="t-figure text-3xl text-[var(--color-accent)] sm:text-4xl">
                      <GlyphScrambleText text="11" />
                    </div>
                    <div className="mt-2 text-xs text-[var(--color-muted)]"># local utilities</div>
                  </div>
                  <div className="p-6">
                    <div className="t-figure text-3xl text-[var(--color-ink)] sm:text-4xl">
                      <GlyphScrambleText text="BPE" />
                    </div>
                    <div className="mt-2 text-xs text-[var(--color-muted)]"># exact o200k + cl100k</div>
                  </div>
                  <div className="p-6">
                    <div className="t-figure text-3xl text-[var(--color-ink)] sm:text-4xl">
                      <GlyphScrambleText text="0 B" />
                    </div>
                    <div className="mt-2 text-xs text-[var(--color-muted)]"># uploaded by workbench tools</div>
                  </div>
                  <div className="p-6">
                    <div className="t-figure text-3xl text-[var(--color-accent)] sm:text-4xl">
                      <GlyphScrambleText text="MIT" />
                    </div>
                    <div className="mt-2 text-xs text-[var(--color-muted)]"># open source</div>
                  </div>
                </div>
              </div>
            </section>


            {/* Section 4: arch-xray companion CLI */}
            <section id="arch-xray" className="scroll-mt-16 border-b border-[var(--color-rule)] py-16">
              <div className="mx-auto max-w-6xl px-4 sm:px-6">
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end">
                  <div className="lg:col-span-5">
                    <div className="text-xs text-[var(--color-accent)]"># companion cli</div>
                    <h2 className="mt-2 text-2xl sm:text-4xl">arch-xray.</h2>
                    <p className="mt-4 max-w-lg text-sm text-[var(--color-ink-2)]">
                      Turn a browser HAR capture and optional local codebase into a clean-room architecture brief for coding agents.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-4 text-xs">
                      <a href={ARCH_XRAY_GITHUB_URL} target="_blank" rel="noreferrer" className="t-link">github</a>
                      <a href={ARCH_XRAY_NPM_URL} target="_blank" rel="noreferrer" className="t-link">npm package</a>
                    </div>
                  </div>

                  <div className="t-well lg:col-span-7">
                    <div className="border-b border-[var(--color-rule-2)] px-4 py-2.5 text-xs text-[var(--color-muted)]">
                      $ npm install -g @posewalker/arch-xray
                    </div>
                    <div className="grid grid-cols-1 divide-y divide-[var(--color-rule)] text-xs sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                      <div className="px-4 py-4">
                        <div className="text-[var(--color-muted)]">input</div>
                        <div className="mt-2 text-sm text-[var(--color-ink)]">trace.har + optional repo</div>
                        <div className="mt-3 text-[var(--color-muted)]">cookies, query values and payload scalars stay out</div>
                      </div>
                      <div className="px-4 py-4">
                        <div className="text-[var(--color-muted)]">output</div>
                        <div className="mt-2 text-sm text-[var(--color-ink)]">Mermaid + OpenAPI + TypeScript SDK + AGENTS.md</div>
                        <div className="mt-3 text-[var(--color-muted)]">redacted architecture context, generated locally</div>
                      </div>
                    </div>
                    <div className="border-t border-[var(--color-rule)] px-4 py-3 text-xs text-[var(--color-accent)]">
                      arch-xray scan --code ./repo --out architecture
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Section 5: phish-xray MCP connector */}
            <section id="phish-xray" className="scroll-mt-16 border-b border-[var(--color-rule)] py-16">
              <div className="mx-auto max-w-6xl px-4 sm:px-6">
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
                  <div className="lg:col-span-5">
                    <div className="text-xs text-[var(--color-accent)]"># live mcp connector · runs server-side</div>
                    <h2 className="mt-2 text-2xl sm:text-4xl">phish-xray.</h2>
                    <p className="mt-4 max-w-lg text-sm text-[var(--color-ink-2)]">
                      Passive phishing triage for suspicious emails, texts and DMs. It never clicks, fetches or logs the message destination.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-4 text-xs">
                      <a href={PHISH_XRAY_GITHUB_URL} target="_blank" rel="noreferrer" className="t-link">github</a>
                      <a href={PHISH_XRAY_NPM_URL} target="_blank" rel="noreferrer" className="t-link">npm package</a>
                      <a href="https://devpose.net/phish-xray/health" target="_blank" rel="noreferrer" className="t-link">live health</a>
                    </div>
                  </div>

                  <div className="t-well lg:col-span-7">
                    <div className="border-b border-[var(--color-rule-2)] px-4 py-2.5 text-xs text-[var(--color-muted)]">
                      POST {PHISH_XRAY_ENDPOINT}
                    </div>
                    <div className="grid grid-cols-1 divide-y divide-[var(--color-rule)] text-xs sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                      <div className="px-4 py-4">
                        <div className="text-[var(--color-muted)]">input</div>
                        <div className="mt-2 text-sm text-[var(--color-ink)]">suspicious message, sender and URLs</div>
                        <div className="mt-3 text-[var(--color-muted)]">passive evidence only · no destination fetching</div>
                      </div>
                      <div className="px-4 py-4">
                        <div className="text-[var(--color-muted)]">output</div>
                        <div className="mt-2 text-sm text-[var(--color-ink)]">risk verdict, concrete indicators and safe next steps</div>
                        <div className="mt-3 text-[var(--color-muted)]">no message logging · rate-limited public endpoint</div>
                      </div>
                    </div>
                    <div className="border-t border-[var(--color-rule)] px-4 py-3 text-xs text-[var(--color-accent)]">
                      tools: analyze_phishing_message · inspect_urls
                    </div>
                  </div>
                </div>
                <div className="t-well mt-8">
                  <PhishXrayDemo />
                </div>
              </div>
            </section>

            {/* Section 5: Animated 11-Tool Interactive Workbench */}
            <section id="workbench" ref={workbenchRef} className="border-b border-[var(--color-rule)] py-16">
              <div className="mx-auto max-w-6xl px-4 sm:px-6">
                <div className="mb-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
                  <div>
                    <h2 className="text-2xl sm:text-4xl">Run locally.</h2>
                    <p className="mt-2 text-xs text-[var(--color-ink-2)]">{currentTool.tagline}</p>
                  </div>
                  <span className="text-xs text-[var(--color-muted)]">
                    keys 1–9, 0, r switch tools · ⌘K palette
                  </span>
                </div>

                <nav
                  aria-label="Workbench tools"
                  className="grid grid-cols-2 divide-x divide-y divide-[var(--color-rule)] border border-[var(--color-rule)] bg-[var(--color-paper-2)] sm:grid-cols-3 lg:grid-cols-4"
                >
                  {TOOLS.map((tool) => {
                    const isSelected = tool.id === active
                    return (
                      <a
                        key={tool.id}
                        href={tool.path}
                        onClick={(e) => {
                          e.preventDefault()
                          navigateTool(tool.id, false)
                        }}
                        className={`relative flex items-center justify-between px-3.5 py-3 text-left text-xs transition-colors duration-75 [transition-timing-function:steps(1)] ${
                          isSelected
                            ? 'bg-[var(--color-accent-wash)] text-[var(--color-ink)]'
                            : 'text-[var(--color-muted)] hover:bg-[var(--color-paper-3)] hover:text-[var(--color-ink-2)]'
                        }`}
                      >
                        <span className="truncate font-medium">{tool.name}</span>
                        <span className="ml-2 shrink-0 text-[11px] text-[var(--color-muted)]">
                          [{tool.key}]
                        </span>
                        {isSelected && (
                          <motion.span
                            layoutId="terminal-active-tab"
                            transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                            className="absolute inset-x-0 bottom-0 h-0.5 bg-[var(--color-accent)]"
                          />
                        )}
                      </a>
                    )
                  })}
                  <button
                    type="button"
                    onClick={() => setCmdOpen(true)}
                    className="flex items-center justify-between px-3.5 py-3 text-left text-xs text-[var(--color-accent)] transition-colors duration-75 [transition-timing-function:steps(1)] hover:bg-[var(--color-paper-3)]"
                  >
                    <span className="truncate font-medium">playbooks / jump</span>
                    <span className="ml-2 shrink-0 text-[11px] text-[var(--color-muted)]">[⌘K]</span>
                  </button>
                </nav>

                <div className="border-x border-b border-[var(--color-rule)] bg-[var(--color-paper)] p-4 sm:p-6">
                  <Suspense
                    fallback={
                      <div className="py-16 text-center text-xs text-[var(--color-muted)]">
                        # loading module in browser RAM...
                      </div>
                    }
                  >
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={active}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.18, ease: 'easeOut' }}
                      >
                        {active === 'mcp' && <McpStudio preset={mcpPreset} />}
                        {active === 'cost' && <CostSimulator preset={costPreset} />}
                        {active === 'schema' && <SchemaFixer preset={schemaPreset} />}
                        {active === 'prompt' && <PromptProfiler preset={promptPreset} />}
                        {active === 'toon' && <ToonConverter preset={toonPreset} />}
                        {active === 'repair' && <JsonRepairStudio preset={repairPreset} />}
                        {active === 'rules' && <AgentRulesSync preset={rulesPreset} />}
                        {active === 'sse' && <SseInspector preset={ssePreset} />}
                        {active === 'bpe' && <BpeTokenizer preset={bpePreset} />}
                        {active === 'diff' && <CacheDiffDebugger preset={diffPreset} />}
                        {active === 'repo' && <RepoPacker preset={repoPreset} />}
                      </motion.div>
                    </AnimatePresence>
                  </Suspense>
                </div>
              </div>
            </section>

            {/* Section 6: Animated Man-Page Playbook Reference */}
            <PresetCarousel onSelectPreset={handleSelectPreset} />

            {/* Section 7: Global SEO Tool Reference & FAQ */}
            <section id="faq" aria-label="Technical FAQ and tool index" className="border-b border-[var(--color-rule)] py-16">
              <div className="mx-auto max-w-6xl px-4 sm:px-6">
                <div className="mb-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
                  <h2 className="text-2xl sm:text-3xl">Documentation &amp; FAQ.</h2>
                  <p className="max-w-md text-xs text-[var(--color-ink-2)]">
                    Direct permalink paths for every utility and common integration questions.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                  <div className="divide-y divide-[var(--color-rule)] border-y border-[var(--color-rule)] lg:col-span-7">
                    {activeSeo.faqs.map((item, idx) => (
                      <div key={idx} className="py-4">
                        <h3 className="text-sm text-[var(--color-ink)]">
                          <span className="mr-2 text-[var(--color-accent)]">?</span>
                          {item.q}
                        </h3>
                        <p className="mt-2 pl-5 text-xs leading-relaxed text-[var(--color-ink-2)]">
                          {item.a}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="t-well lg:col-span-5">
                    <div className="border-b border-[var(--color-rule-2)] px-4 py-2.5 text-xs text-[var(--color-muted)]">
                      # canonical tool permalinks
                    </div>
                    <div className="divide-y divide-[var(--color-rule)] text-xs">
                      {ROUTE_META.filter((r) => r.path !== '/').map((r) => (
                        <a
                          key={r.path}
                          href={r.path}
                          onClick={(e) => {
                            e.preventDefault()
                            navigateTool(r.tool, true)
                          }}
                          className={`flex items-center justify-between px-4 py-3 transition-colors duration-75 [transition-timing-function:steps(1)] hover:bg-[var(--color-accent-wash)] ${
                            active === r.tool ? 'bg-[var(--color-accent-wash)] text-[var(--color-ink)]' : 'text-[var(--color-ink-2)]'
                          }`}
                        >
                          <span className="text-[var(--color-accent)]">{r.path}</span>
                          <span className="text-[11px] text-[var(--color-muted)]">
                            {TOOLS.find((t) => t.id === r.tool)?.name}
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </main>

          <footer className="py-8">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-[var(--color-muted)] sm:px-6">
              <span>devpose / MIT licence / workbench in browser RAM</span>
              <div className="flex flex-wrap items-center gap-5">
                <a href="/sitemap.xml" className="t-link">sitemap</a>
                <a href="/llms.txt" className="t-link">llms.txt</a>
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="t-link"
                >
                  github.com/bulasmam/devpose
                </a>
              </div>
            </div>
          </footer>

          <CommandMenu
            open={cmdOpen}
            onOpenChange={setCmdOpen}
            onSelectTool={(t) => navigateTool(t, true)}
            onSelectPreset={handleSelectPreset}
          />
          <Toaster
            theme="dark"
            position="bottom-right"
            toastOptions={{
              style: {
                borderRadius: '0px',
                background: '#0f1812',
                border: '1px solid #2a4232',
                color: '#e4f5e8',
                fontFamily: 'Martian Mono, monospace',
                fontSize: '12px',
              },
            }}
          />
        </div>
      </Tooltip.Provider>
    </MotionConfig>
  )
}
