import { useEffect, useRef, useState } from 'react'
import * as Tooltip from '@radix-ui/react-tooltip'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import {
  ArrowRight,
  Braces,
  Calculator,
  Command as CommandIcon,
  Cpu,
  FileCode2,
  GitBranch,
  Github,
  Lock,
  ShieldCheck,
  Terminal,
  Zap,
} from 'lucide-react'
import { Toaster, toast } from 'sonner'
import { CommandMenu } from './components/CommandMenu'
import { PresetCarousel } from './components/PresetCarousel'
import { BorderBeam } from './components/ui/BorderBeam'
import { ToolId, WorkflowPreset } from './lib/presets'
import CostSimulator, { CostPresetPayload } from './tools/CostSimulator'
import McpStudio, { McpPresetPayload } from './tools/McpStudio'
import PromptProfiler, { PromptPresetPayload } from './tools/PromptProfiler'
import SchemaFixer, { SchemaPresetPayload } from './tools/SchemaFixer'

const GITHUB_URL = 'https://github.com/bulasmam/devpose'

const TOOLS: Array<{
  id: ToolId
  key: string
  code: string
  name: string
  shortName: string
  meta: string
  tagline: string
  icon: typeof Cpu
}> = [
  {
    id: 'mcp',
    key: '1',
    code: '01',
    name: 'MCP Config Studio',
    shortName: 'MCP Studio',
    meta: 'Claude · Cursor · Codex · Hermes',
    tagline: 'Convert configs across 5 agents, drag-order servers & catch leaked secrets',
    icon: Cpu,
  },
  {
    id: 'cost',
    key: '2',
    code: '02',
    name: 'Agent Cost & Cache Sim',
    shortName: 'Cost Sim',
    meta: 'OpenRouter Live · KV Cache',
    tagline: 'Simulate multi-turn agent bills with live OpenRouter rates & cache curves',
    icon: Calculator,
  },
  {
    id: 'schema',
    key: '3',
    code: '03',
    name: 'Tool Schema Fixer',
    shortName: 'Schema Fixer',
    meta: 'OpenAI Strict · Anthropic · Gemini',
    tagline: 'Auto-fix JSON Schema / TS interfaces for strict provider compliance',
    icon: Braces,
  },
  {
    id: 'prompt',
    key: '4',
    code: '04',
    name: 'SKILL.md Profiler',
    shortName: 'SKILL.md',
    meta: 'Tokens · Prefix Cache Linter',
    tagline: 'Measure section token footprint and strip cache-busting prefix lines',
    icon: FileCode2,
  },
]

export default function App() {
  const [active, setActive] = useState<ToolId>('mcp')
  const [cmdOpen, setCmdOpen] = useState(false)
  const workbenchRef = useRef<HTMLElement | null>(null)

  const [mcpPreset, setMcpPreset] = useState<McpPresetPayload | null>(null)
  const [costPreset, setCostPreset] = useState<CostPresetPayload | null>(null)
  const [schemaPreset, setSchemaPreset] = useState<SchemaPresetPayload | null>(null)
  const [promptPreset, setPromptPreset] = useState<PromptPresetPayload | null>(null)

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
      const match = TOOLS.find((t) => t.key === e.key)
      if (match) setActive(match.id)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const scrollToWorkbench = () => {
    workbenchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const handleSelectTool = (tool: ToolId) => {
    setActive(tool)
    scrollToWorkbench()
  }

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
    }
    setActive(preset.tool)
    toast.info(`Loaded playbook: ${preset.title}`)
    scrollToWorkbench()
  }

  const currentTool = TOOLS.find((t) => t.id === active) ?? TOOLS[0]

  return (
    <MotionConfig reducedMotion="user">
      <Tooltip.Provider delayDuration={200}>
        <div className="dp-canvas-grid relative flex min-h-screen flex-col bg-[#050507] font-sans text-zinc-100">
          <div aria-hidden="true" className="dp-studio-glow pointer-events-none fixed inset-0 z-0" />

          {/* Sticky Architectural Glass Navbar */}
          <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#050507]/85 backdrop-blur-xl">
            <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
              <div className="flex items-center gap-3">
                <a
                  href="#top"
                  aria-label="DevPose home"
                  className="inline-flex items-center gap-2.5 transition-opacity hover:opacity-90"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/45 bg-gradient-to-br from-amber-500/20 via-orange-500/10 to-transparent font-mono text-xs font-bold text-amber-400 shadow-[0_0_24px_-6px_rgba(245,158,11,0.7)]">
                    dp
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm font-bold tracking-tight text-white">
                      devpose.net
                    </span>
                    <span className="hidden rounded border border-white/10 bg-[#111319] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 sm:inline">
                      MIT
                    </span>
                  </div>
                </a>
              </div>

              <nav
                aria-label="Primary workbench navigation"
                className="hidden items-center gap-1 rounded-full border border-white/[0.08] bg-[#0B0C10]/90 p-1 md:flex"
              >
                {TOOLS.map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => handleSelectTool(tool.id)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                      active === tool.id
                        ? 'bg-amber-500/15 text-amber-300 shadow-[inset_0_0_0_1px_rgba(245,158,11,0.3)]'
                        : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {tool.shortName}
                  </button>
                ))}
              </nav>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCmdOpen(true)}
                  aria-label="Open command menu"
                  className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#0B0C10] px-2.5 py-1.5 text-xs text-zinc-400 transition hover:border-amber-500/45 hover:text-zinc-200"
                >
                  <CommandIcon className="h-3.5 w-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Quick Jump</span>
                  <kbd className="rounded border border-white/10 bg-[#14161E] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                    ⌘K
                  </kbd>
                </button>

                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#0B0C10] px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-amber-500/50 hover:text-amber-300"
                >
                  <Github className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">bulasmam/devpose</span>
                  <span className="sm:hidden">GitHub</span>
                </a>
              </div>
            </div>
          </header>

          <main id="top" className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 pb-12 pt-8 sm:px-6 sm:pt-10">
            {/* Asymmetric Developer Studio Hero */}
            <section className="mb-8 grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/25 bg-amber-500/[0.07] px-3 py-1 font-mono text-[11px] font-medium text-amber-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  100% Client-Side · Zero Telemetry · MIT Open Source
                </div>

                <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-[44px] lg:leading-[1.08]">
                  The local-first workbench for{' '}
                  <span className="bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500 bg-clip-text text-transparent">
                    AI agent engineers.
                  </span>
                </h1>

                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-400 sm:text-[15px]">
                  Convert MCP configs across Claude, Cursor, Codex &amp; Hermes, simulate
                  multi-turn prompt-cache costs with live OpenRouter rates, fix strict provider
                  schemas, and profile <code className="font-mono text-amber-300">SKILL.md</code>{' '}
                  prefixes without sending a single byte to any backend.
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={scrollToWorkbench}
                    className="dp-btn-amber inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs tracking-wide"
                  >
                    <Terminal className="h-4 w-4" />
                    Open Workbench
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCmdOpen(true)}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-[#0B0C10] px-4 py-2.5 text-xs font-semibold text-zinc-200 transition hover:border-amber-500/45 hover:text-white"
                  >
                    <CommandIcon className="h-3.5 w-3.5 text-amber-400" />
                    Command Palette (⌘K)
                  </button>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[11px] text-zinc-500">
                  <span className="inline-flex items-center gap-1.5 text-zinc-300">
                    <Lock className="h-3.5 w-3.5 text-emerald-400" />
                    Browser RAM only
                  </span>
                  <span>·</span>
                  <span>Live OpenRouter catalog</span>
                  <span>·</span>
                  <span>Press keys 1–4 to switch tools</span>
                </div>
              </div>

              {/* Interactive Local Pipeline HUD */}
              <div className="lg:col-span-5">
                <div
                  onMouseMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect()
                    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`)
                    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`)
                  }}
                  className="dp-bento-card rounded-2xl p-4"
                >
                  <div className="relative z-10">
                    <div className="mb-3 flex items-center justify-between border-b border-white/[0.07] pb-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-rose-500/70" />
                        <span className="h-2.5 w-2.5 rounded-full bg-amber-400/75" />
                        <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/75" />
                        <span className="ml-2 font-mono text-[11px] text-zinc-400">
                          devpose://local-runtime
                        </span>
                      </div>
                      <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                        0 KB uploaded
                      </span>
                    </div>

                    <div className="space-y-2">
                      {TOOLS.map((tool) => {
                        const Icon = tool.icon
                        const isSelected = tool.id === active
                        return (
                          <button
                            key={tool.id}
                            type="button"
                            onClick={() => handleSelectTool(tool.id)}
                            className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
                              isSelected
                                ? 'border-amber-500/45 bg-amber-500/[0.09] text-white'
                                : 'border-white/[0.06] bg-[#07080C] text-zinc-300 hover:border-white/15 hover:text-white'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span className="font-mono text-[10px] text-amber-400">
                                {tool.code}
                              </span>
                              <Icon
                                className={`h-4 w-4 shrink-0 ${
                                  isSelected ? 'text-amber-400' : 'text-zinc-500'
                                }`}
                              />
                              <div className="min-w-0">
                                <div className="truncate text-xs font-semibold">{tool.name}</div>
                                <div className="truncate font-mono text-[10px] text-zinc-500">
                                  {tool.meta}
                                </div>
                              </div>
                            </div>
                            <kbd className="shrink-0 rounded border border-white/10 bg-[#0D0E14] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                              {tool.key}
                            </kbd>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Main IDE-Grade Workbench */}
            <section
              id="workbench"
              ref={workbenchRef}
              aria-label="Developer workbench"
              className="relative overflow-hidden rounded-2xl border border-white/[0.09] bg-[#090A0F]/95 p-4 shadow-[0_28px_80px_-24px_rgba(0,0,0,0.9)] sm:p-5"
            >
              <BorderBeam />

              <nav
                aria-label="Workbench tools"
                className="relative z-10 mb-5 grid grid-cols-2 gap-2.5 lg:grid-cols-4"
              >
                {TOOLS.map((tool) => {
                  const Icon = tool.icon
                  const isSelected = tool.id === active
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => setActive(tool.id)}
                      className={`group relative flex items-center justify-between overflow-hidden rounded-xl border px-3.5 py-3 text-left transition ${
                        isSelected
                          ? 'border-amber-500/50 text-white'
                          : 'border-white/[0.07] bg-[#0D0E14]/90 text-zinc-400 hover:border-white/20 hover:text-zinc-100'
                      }`}
                    >
                      {isSelected && (
                        <motion.div
                          layoutId="active-tool-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                          className="absolute inset-0 -z-0 rounded-xl bg-gradient-to-r from-amber-500/[0.15] via-orange-500/[0.07] to-transparent"
                        />
                      )}
                      <div className="relative z-10 flex min-w-0 items-center gap-2.5">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isSelected
                              ? 'text-amber-400'
                              : 'text-zinc-500 group-hover:text-zinc-300'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold">{tool.name}</div>
                          <div className="hidden truncate font-mono text-[10px] text-zinc-500 sm:block">
                            {tool.meta}
                          </div>
                        </div>
                      </div>
                      <kbd className="relative z-10 ml-2 hidden rounded border border-white/10 bg-[#050507] px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 sm:inline">
                        {tool.key}
                      </kbd>
                    </button>
                  )
                })}
              </nav>

              <div className="relative z-10 mb-4 flex flex-wrap items-end justify-between gap-2 border-b border-white/[0.07] pb-3.5">
                <div>
                  <h2 className="font-display text-lg font-bold tracking-tight text-white">
                    {currentTool.name}
                  </h2>
                  <p className="text-xs text-zinc-400">{currentTool.tagline}</p>
                </div>
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-zinc-500">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                  Zero telemetry · Configs never leave your browser
                </span>
              </div>

              <div className="relative z-10">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={active}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18, ease: 'easeOut' }}
                  >
                    {active === 'mcp' && <McpStudio preset={mcpPreset} />}
                    {active === 'cost' && <CostSimulator preset={costPreset} />}
                    {active === 'schema' && <SchemaFixer preset={schemaPreset} />}
                    {active === 'prompt' && <PromptProfiler preset={promptPreset} />}
                  </motion.div>
                </AnimatePresence>
              </div>
            </section>

            {/* Quick-Start Playbooks Carousel */}
            <PresetCarousel onSelectPreset={handleSelectPreset} />

            {/* Minimal 3-Card Engineering Strip */}
            <section aria-label="Architecture principles" className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="dp-bento-card rounded-2xl p-5">
                <div className="relative z-10">
                  <div className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                    <Lock className="h-4 w-4" />
                  </div>
                  <h3 className="font-display text-sm font-bold text-white">Browser-RAM Privacy</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                    Configs, leaked token previews, and prompt files stay strictly in local memory.
                    Only optional public pricing fetches hit OpenRouter directly.
                  </p>
                </div>
              </div>

              <div className="dp-bento-card rounded-2xl p-5">
                <div className="relative z-10">
                  <div className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-400">
                    <Zap className="h-4 w-4" />
                  </div>
                  <h3 className="font-display text-sm font-bold text-white">Multi-Agent Interop</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                    Translate effortlessly between Claude, Cursor, Windsurf, Codex TOML, and
                    Hermes YAML while linting OpenAI Strict, Anthropic, and Gemini schemas.
                  </p>
                </div>
              </div>

              <div className="dp-bento-card rounded-2xl p-5">
                <div className="relative z-10 flex h-full flex-col justify-between">
                  <div>
                    <div className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-400">
                      <GitBranch className="h-4 w-4" />
                    </div>
                    <h3 className="font-display text-sm font-bold text-white">
                      Open-Source &amp; Forkable
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                      MIT-licensed React + TypeScript codebase designed to inspect, self-host, or
                      extend for your team&apos;s agent stack.
                    </p>
                  </div>
                  <a
                    href={GITHUB_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-4 inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-amber-400 hover:text-amber-300"
                  >
                    github.com/bulasmam/devpose
                    <ArrowRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </section>
          </main>

          <footer className="relative z-10 border-t border-white/[0.07] bg-[#050507]/90 py-5">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 font-mono text-[11px] text-zinc-500 sm:px-6">
              <span>DevPose — Client-Side AI Agent Workbench (MIT License)</span>
              <div className="flex flex-wrap items-center gap-3">
                <span>⌘K command palette · 1–4 switch tools</span>
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="text-zinc-300 transition hover:text-amber-400"
                >
                  github.com/bulasmam/devpose
                </a>
              </div>
            </div>
          </footer>

          <CommandMenu
            open={cmdOpen}
            onOpenChange={setCmdOpen}
            onSelectTool={handleSelectTool}
            onSelectPreset={handleSelectPreset}
          />
          <Toaster theme="dark" richColors position="bottom-right" />
        </div>
      </Tooltip.Provider>
    </MotionConfig>
  )
}
