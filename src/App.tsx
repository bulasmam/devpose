import { FormEvent, useEffect, useRef, useState } from 'react'
import * as Tooltip from '@radix-ui/react-tooltip'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import {
  ArrowRight,
  Braces,
  Calculator,
  Command as CommandIcon,
  Cpu,
  FileCode2,
  Github,
  Lock,
  Search,
  ShieldCheck,
  Terminal,
} from 'lucide-react'
import { Toaster, toast } from 'sonner'
import { CommandMenu } from './components/CommandMenu'
import { PresetCarousel } from './components/PresetCarousel'
import { BorderBeam } from './components/ui/BorderBeam'
import { ToolId, WORKFLOW_PRESETS, WorkflowPreset } from './lib/presets'
import CostSimulator, { CostPresetPayload } from './tools/CostSimulator'
import McpStudio, { McpPresetPayload } from './tools/McpStudio'
import PromptProfiler, { PromptPresetPayload } from './tools/PromptProfiler'
import SchemaFixer, { SchemaPresetPayload } from './tools/SchemaFixer'

const TOOLS: Array<{
  id: ToolId
  key: string
  rank: string
  name: string
  shortName: string
  domain: string
  tagline: string
  icon: typeof Cpu
  headerGradient: string
  spotlightColor: string
  spotlightBorder: string
}> = [
  {
    id: 'mcp',
    key: '1',
    rank: '#1',
    name: 'MCP Config Studio',
    shortName: 'MCP Studio',
    domain: 'claude · cursor · hermes · codex',
    tagline: 'Convert configs across 5 agents, drag-order servers & catch leaked secrets',
    icon: Cpu,
    headerGradient: 'linear-gradient(125deg, #020817 0%, #091A4A 65%, #1D33F2 135%)',
    spotlightColor: 'rgba(41, 66, 255, 0.24)',
    spotlightBorder: 'rgba(96, 165, 250, 0.56)',
  },
  {
    id: 'cost',
    key: '2',
    rank: '#2',
    name: 'Agent Cost & Cache Sim',
    shortName: 'Cost Sim',
    domain: 'openrouter · kv cache · multi-turn',
    tagline: 'Simulate multi-turn agent bills with live OpenRouter rates & cache curves',
    icon: Calculator,
    headerGradient: 'linear-gradient(125deg, #010A08 0%, #03221A 65%, #00B880 135%)',
    spotlightColor: 'rgba(0, 229, 160, 0.22)',
    spotlightBorder: 'rgba(0, 229, 160, 0.56)',
  },
  {
    id: 'schema',
    key: '3',
    rank: '#3',
    name: 'Tool Schema Fixer',
    shortName: 'Schema Fixer',
    domain: 'openai strict · anthropic · gemini',
    tagline: 'Auto-fix JSON Schema / TS interfaces for strict provider compliance',
    icon: Braces,
    headerGradient: 'linear-gradient(125deg, #020817 0%, #091A4A 65%, #1D33F2 135%)',
    spotlightColor: 'rgba(41, 66, 255, 0.24)',
    spotlightBorder: 'rgba(96, 165, 250, 0.56)',
  },
  {
    id: 'prompt',
    key: '4',
    rank: '#4',
    name: 'SKILL.md Profiler',
    shortName: 'SKILL.md',
    domain: 'tokens · kv-prefix lint · context',
    tagline: 'Measure section token footprint and strip cache-busting prefix lines',
    icon: FileCode2,
    headerGradient: 'linear-gradient(125deg, #010A08 0%, #03221A 65%, #00B880 135%)',
    spotlightColor: 'rgba(0, 229, 160, 0.22)',
    spotlightBorder: 'rgba(0, 229, 160, 0.56)',
  },
]

const TICKER_ITEMS = [
  'CLAUDE .MCP.JSON -> HERMES YAML',
  'LIVE OPENROUTER PRICING',
  'ZERO-TELEMETRY BROWSER RUNTIME',
  'CODEX TOML -> CURSOR MCP',
  'OPENAI STRICT AUTO-FIXER',
  'KV PROMPT-CACHE LINTER',
  'DRAG & DROP SERVER STACK',
  'PLAINTEXT SECRET SCANNER',
]

export default function App() {
  const [active, setActive] = useState<ToolId>('mcp')
  const [cmdOpen, setCmdOpen] = useState(false)
  const [quickQuery, setQuickQuery] = useState('')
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

  const handleQuickLaunch = (e: FormEvent) => {
    e.preventDefault()
    const q = quickQuery.trim().toLowerCase()
    if (!q) {
      setCmdOpen(true)
      return
    }

    const presetMatch = WORKFLOW_PRESETS.find(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.badge.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    )
    if (presetMatch) {
      handleSelectPreset(presetMatch)
      return
    }

    if (/(mcp|claude|cursor|windsurf|codex|hermes|toml|yaml|secret)/.test(q)) {
      handleSelectTool('mcp')
      toast.success('Opened MCP Config Studio')
      return
    }
    if (/(cost|price|pricing|openrouter|cache|turn|bill|token|model)/.test(q)) {
      handleSelectTool('cost')
      toast.success('Opened Agent Cost & Cache Simulator')
      return
    }
    if (/(schema|json|strict|openai|anthropic|gemini|typescript|interface)/.test(q)) {
      handleSelectTool('schema')
      toast.success('Opened Tool Schema Fixer')
      return
    }
    if (/(skill|prompt|agents|lint|prefix|kv|profile)/.test(q)) {
      handleSelectTool('prompt')
      toast.success('Opened SKILL.md Profiler')
      return
    }

    setCmdOpen(true)
  }

  const currentTool = TOOLS.find((t) => t.id === active) ?? TOOLS[0]

  return (
    <MotionConfig reducedMotion="user">
      <Tooltip.Provider delayDuration={200}>
        <div className="min-h-screen overflow-x-hidden bg-black font-sans text-slate-100">
          {/* Sticky Pitch-Black Navbar */}
          <header className="sticky top-0 z-40 w-full border-b border-white/[0.08] bg-black/85 backdrop-blur-xl">
            <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
              <div className="flex items-center gap-3">
                <a
                  href="#top"
                  aria-label="DevPose home"
                  className="inline-flex shrink-0 items-center gap-2.5 transition-opacity hover:opacity-90"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#00E5A0]/45 bg-gradient-to-br from-[#1D33F2] to-[#050A14] font-mono text-sm font-bold text-[#00E5A0] shadow-[0_0_20px_-4px_rgba(29,51,242,0.8)]">
                    dp
                  </div>
                  <span className="font-display text-base font-extrabold uppercase tracking-tight text-white">
                    DEVPOSE
                  </span>
                </a>

                <button
                  type="button"
                  onClick={scrollToWorkbench}
                  className="dp-pill-shine hidden shrink-0 xl:inline-flex"
                >
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#050A14] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#00E5A0]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#00E5A0]" />
                    100% LOCAL · 2026
                  </span>
                </button>
              </div>

              <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
                {TOOLS.map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => handleSelectTool(tool.id)}
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.08em] whitespace-nowrap transition-colors ${
                      active === tool.id
                        ? 'bg-[#1D33F2]/25 text-[#00E5A0]'
                        : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    {tool.shortName}
                  </button>
                ))}
                <a
                  href="#playbooks"
                  className="rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.08em] whitespace-nowrap text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white"
                >
                  Playbooks
                </a>
                <a
                  href="#how-it-works"
                  className="rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.08em] whitespace-nowrap text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white"
                >
                  Architecture
                </a>
              </nav>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setCmdOpen(true)}
                  aria-label="Open command menu"
                  className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#070B16] px-3 py-2 font-mono text-[11px] font-semibold text-slate-300 transition hover:border-[#00E5A0] hover:text-[#00E5A0]"
                >
                  <CommandIcon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">⌘K</span>
                </button>

                <a
                  href="https://github.com/onurdogan/devpose"
                  target="_blank"
                  rel="noreferrer"
                  className="dp-cta-blue inline-flex items-center gap-1.5 rounded-lg px-4 py-2.5 text-[11px] uppercase tracking-[0.08em]"
                >
                  <Github className="h-3.5 w-3.5 text-[#00E5A0]" />
                  GitHub OSS
                </a>
              </div>
            </div>
          </header>

          <main id="top" className="pb-12">
            {/* Full-Bleed Cobalt-Horizon Hero with Flanked 3D Studio Renders */}
            <section className="dp-hero-bg relative overflow-hidden pb-24 pt-12 sm:pb-28 sm:pt-16 lg:pb-32 lg:pt-20">
              <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
                <div className="grid items-center gap-6 xl:grid-cols-[210px_minmax(0,1fr)_210px]">
                  {/* Left 3D Visual */}
                  <div className="pointer-events-none relative hidden items-center justify-center xl:flex">
                    <div
                      aria-hidden="true"
                      className="dp-aura-emerald pointer-events-none absolute left-1/2 top-1/2 h-[320px] w-[320px] -translate-x-1/2 -translate-y-1/2 rounded-full"
                    />
                    <div className="relative z-10 flex flex-col items-center">
                      <img
                        src="/v3/3d-shield-code.png"
                        alt="Zero-Leak Code Shield"
                        className="h-44 w-44 -rotate-6 select-none object-contain mix-blend-lighten"
                      />
                      <div aria-hidden="true" className="dp-ground-shadow -mt-1 h-4 w-28 rounded-full" />
                    </div>
                  </div>

                  {/* Center Hero Copy & CTAs */}
                  <div className="flex flex-col items-center text-center">
                    <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/50 px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#00E5A0] backdrop-blur">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-[#00E5A0]" />
                      Open-Source AI Agent Toolkit · 2026
                    </div>

                    <h1 className="mt-6 max-w-4xl font-display text-3xl font-extrabold uppercase leading-[1.06] tracking-[-0.02em] text-white sm:text-5xl xl:text-[46px]">
                      <span className="block text-[#00E5A0]">BUILD FAST. SHIP SAFE.</span>
                      <span className="mt-1 block">AI AGENT WORKBENCH &amp;</span>
                      <span className="block">ZERO-LEAK DEVTOOLS</span>
                    </h1>

                    {/* Split High-Contrast Highlight Banner */}
                    <div className="mt-7 inline-flex max-w-full flex-col overflow-hidden rounded-2xl border border-white/15 shadow-2xl sm:flex-row">
                      <div className="flex items-center justify-center bg-[#00E5A0] px-5 py-3 font-display text-lg font-extrabold tracking-tight text-[#02120D] sm:text-xl">
                        100% LOCAL
                      </div>
                      <div className="flex items-center justify-center bg-[#F3F4F6] px-5 py-3 text-left text-xs font-medium leading-snug text-[#0A0D14] sm:text-[13px]">
                        Convert MCP configs, simulate prompt-cache bills &amp; auto-fix tool schemas — 0 bytes sent
                      </div>
                    </div>

                    <p className="mt-5 max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-base">
                      Everything runs strictly inside your browser memory. Audit leaked credentials,
                      benchmark OpenRouter KV cache savings, and ship strict agent schemas in seconds.
                    </p>

                    <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={scrollToWorkbench}
                        className="dp-cta-emerald inline-flex h-12 items-center gap-2 rounded-xl px-7 text-xs uppercase tracking-[0.1em]"
                      >
                        <Terminal className="h-4 w-4" />
                        Launch Workbench
                      </button>
                      <button
                        type="button"
                        onClick={() => setCmdOpen(true)}
                        className="inline-flex h-12 items-center gap-2 rounded-xl border border-white/25 bg-black/45 px-6 text-xs font-bold uppercase tracking-[0.08em] text-white backdrop-blur transition hover:border-[#00E5A0] hover:text-[#00E5A0]"
                      >
                        <CommandIcon className="h-4 w-4 text-[#00E5A0]" />
                        Command Palette ⌘K
                      </button>
                    </div>
                  </div>

                  {/* Right 3D Visual */}
                  <div className="pointer-events-none relative hidden items-center justify-center xl:flex">
                    <div
                      aria-hidden="true"
                      className="dp-aura-cobalt pointer-events-none absolute left-1/2 top-1/2 h-[320px] w-[320px] -translate-x-1/2 -translate-y-1/2 rounded-full"
                    />
                    <div className="relative z-10 flex flex-col items-center">
                      <img
                        src="/v3/3d-cobalt-cube.png"
                        alt="AI Token Cache Prism"
                        className="h-44 w-44 rotate-6 select-none object-contain mix-blend-lighten"
                      />
                      <div aria-hidden="true" className="dp-ground-shadow -mt-1 h-4 w-28 rounded-full" />
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Overlapping Floating Crisp-White Action Island */}
            <section
              aria-label="Instant workflow launcher"
              className="relative z-10 mx-auto -mt-14 max-w-5xl px-4 sm:px-6"
            >
              <div className="overflow-hidden rounded-[28px] bg-white p-6 text-[#0A0D14] shadow-[0_32px_90px_rgba(0,0,0,0.65)] sm:p-9 lg:p-10">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#1D33F2]">
                      Instant Agent Workflow Launcher
                    </p>
                    <h2 className="mt-1.5 font-display text-xl font-extrabold uppercase tracking-[-0.02em] text-[#0A0D14] sm:text-3xl">
                      Jump Into Any Client-Side Tool
                    </h2>
                  </div>
                  <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#E8FFF6] px-3 py-1 font-mono text-[11px] font-bold text-[#057A55]">
                    <span className="h-2 w-2 rounded-full bg-[#00C48C]" />
                    100% ZERO-TELEMETRY RUNTIME
                  </span>
                </div>

                <form onSubmit={handleQuickLaunch} className="mt-6 flex flex-col gap-3 sm:flex-row">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={quickQuery}
                      onChange={(e) => setQuickQuery(e.target.value)}
                      placeholder="Type a workflow (hermes yaml, codex, cache audit, openai strict, skill.md)..."
                      aria-label="Search or jump to workflow"
                      className="h-13 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-11 pr-4 font-mono text-sm text-[#0A0D14] outline-none transition focus:border-[#1D33F2] focus:bg-white focus:ring-4 focus:ring-[#1D33F2]/10"
                    />
                  </div>
                  <button
                    type="submit"
                    className="dp-cta-blue inline-flex h-13 shrink-0 items-center justify-center gap-2 rounded-xl px-7 text-xs uppercase tracking-[0.09em]"
                  >
                    Launch Tool
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Try live playbook:
                  </span>
                  {WORKFLOW_PRESETS.map((preset) => (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() => handleSelectPreset(preset)}
                      className="rounded-lg border border-slate-200 bg-[#F3F4F6] px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-700 transition hover:border-[#1D33F2] hover:bg-[#1D33F2] hover:text-white"
                    >
                      {preset.badge}
                    </button>
                  ))}
                </div>

                <div className="mt-7 grid gap-4 rounded-2xl bg-[#F3F4F6] p-4 sm:grid-cols-4 sm:items-center sm:p-5">
                  <div>
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Client-Side Tools
                    </p>
                    <p className="mt-0.5 font-display text-lg font-extrabold text-[#0A0D14]">
                      4 Active
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      MCP Formats Supported
                    </p>
                    <p className="mt-0.5 font-display text-lg font-extrabold text-[#059669]">
                      5 Agents
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Data Sent to Server
                    </p>
                    <p className="mt-0.5 font-display text-lg font-extrabold text-[#1D33F2]">
                      0 Bytes
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <a
                      href="https://github.com/onurdogan/devpose"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wider text-[#1D33F2] hover:underline"
                    >
                      Open Source (MIT)
                      <ArrowRight className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            </section>

            {/* Giant Stats & Infinite Capabilities Ticker */}
            <section className="bg-black pb-10 pt-16 sm:pt-20">
              <div className="mx-auto max-w-6xl px-4 sm:px-6">
                <div className="grid grid-cols-2 gap-8 border-b border-white/[0.1] pb-12 lg:grid-cols-4">
                  <div>
                    <p className="font-display text-3xl font-extrabold text-[#00E5A0] sm:text-5xl">
                      4
                    </p>
                    <p className="mt-2 font-mono text-xs uppercase tracking-[0.12em] text-slate-400">
                      Zero-Leak Utilities
                    </p>
                  </div>
                  <div>
                    <p className="font-display text-3xl font-extrabold text-white sm:text-5xl">
                      100%
                    </p>
                    <p className="mt-2 font-mono text-xs uppercase tracking-[0.12em] text-slate-400">
                      Browser Memory Execution
                    </p>
                  </div>
                  <div>
                    <p className="font-display text-3xl font-extrabold text-[#3B82F6] sm:text-5xl">
                      5+
                    </p>
                    <p className="mt-2 font-mono text-xs uppercase tracking-[0.12em] text-slate-400">
                      Agent Formats &amp; Linters
                    </p>
                  </div>
                  <div>
                    <p className="font-display text-3xl font-extrabold text-[#00E5A0] sm:text-5xl">
                      $0
                    </p>
                    <p className="mt-2 font-mono text-xs uppercase tracking-[0.12em] text-slate-400">
                      Free Forever · MIT OSS
                    </p>
                  </div>
                </div>

                <div className="mt-8 overflow-hidden py-2">
                  <div className="ticker-track flex w-max items-center gap-5">
                    {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, idx) => (
                      <span
                        key={`${item}-${idx}`}
                        className="inline-flex items-center gap-3 rounded-full border border-white/[0.08] bg-[#070B14] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-slate-300"
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-[#00E5A0]" />
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Interactive Workbench Section */}
            <section id="workbench" ref={workbenchRef} className="bg-black py-10 sm:py-12">
              <div className="mx-auto max-w-6xl px-4 sm:px-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                  <div>
                    <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#00E5A0]">
                      Live Interactive Workbench
                    </p>
                    <h2 className="mt-2 font-display text-2xl font-extrabold uppercase tracking-[-0.02em] text-white sm:text-4xl">
                      Select a Tool &amp; Run Locally
                    </h2>
                  </div>
                  <div className="inline-flex items-center gap-2 rounded-full border border-[#00E5A0]/30 bg-[#00E5A0]/10 px-3.5 py-1.5 font-mono text-[11px] font-semibold text-[#00E5A0]">
                    <Lock className="h-3.5 w-3.5" />
                    Keys never touch any server
                  </div>
                </div>

                {/* 4 Mouse-Tracked Spotlight Tool Cards */}
                <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {TOOLS.map((tool) => {
                    const Icon = tool.icon
                    const isSelected = tool.id === active
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => setActive(tool.id)}
                        onMouseMove={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect()
                          e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`)
                          e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`)
                        }}
                        style={
                          {
                            '--spotlight-color': tool.spotlightColor,
                            '--spotlight-border': tool.spotlightBorder,
                          } as React.CSSProperties
                        }
                        className={`dp-spotlight-card group relative flex h-full flex-col justify-between rounded-2xl text-left ${
                          isSelected
                            ? 'ring-2 ring-[#00E5A0] shadow-[0_0_40px_-10px_rgba(0,229,160,0.45)]'
                            : 'opacity-85 hover:opacity-100'
                        }`}
                      >
                        <div className="relative z-10 w-full">
                          <div
                            className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3.5"
                            style={{ background: tool.headerGradient }}
                          >
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-black/75">
                                <Icon className="h-4 w-4 text-[#00E5A0]" />
                              </div>
                              <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                                {tool.rank}
                              </span>
                            </div>
                            <kbd className="rounded border border-white/20 bg-black/60 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-200">
                              Key {tool.key}
                            </kbd>
                          </div>

                          <div className="p-4">
                            <h3 className="font-display text-sm font-extrabold tracking-tight text-white">
                              {tool.name}
                            </h3>
                            <p className="mt-1 font-mono text-[10px] text-[#00E5A0]">
                              {tool.domain}
                            </p>
                            <p className="mt-2 text-xs leading-relaxed text-slate-300">
                              {tool.tagline}
                            </p>
                          </div>
                        </div>
                      </button>
                    )
                  })}
                </div>

                {/* Active Workbench Container */}
                <div className="relative mt-6 overflow-hidden rounded-3xl border border-white/[0.12] bg-[#050914] p-4 shadow-[0_30px_90px_rgba(0,0,0,0.75)] sm:p-6">
                  <BorderBeam />

                  <div className="relative z-10 mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-white/[0.08] pb-4">
                    <div>
                      <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#00E5A0]">
                        Active Utility · {currentTool.rank}
                      </div>
                      <h3 className="mt-1 font-display text-xl font-extrabold uppercase tracking-tight text-white">
                        {currentTool.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-400">{currentTool.tagline}</p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-400">
                      <ShieldCheck className="h-4 w-4 text-[#00E5A0]" />
                      Zero telemetry · Configs stay in memory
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
                </div>
              </div>
            </section>

            {/* Quick-Start Playbooks Carousel */}
            <PresetCarousel onSelectPreset={handleSelectPreset} />

            {/* Vaultmark-Style Emerald 3-Step Band */}
            <section id="how-it-works" className="dp-steps-band py-16 sm:py-20">
              <div className="mx-auto max-w-6xl px-4 sm:px-6">
                <div className="max-w-2xl">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#00E5A0]">
                    Zero-Trust Architecture
                  </p>
                  <h2 className="mt-2 font-display text-2xl font-extrabold uppercase tracking-[-0.02em] text-white sm:text-4xl">
                    How DevPose Works In 3 Steps
                  </h2>
                </div>

                <div className="mt-10 grid gap-5 lg:grid-cols-3">
                  {[
                    {
                      num: '01',
                      title: 'PASTE LOCALLY',
                      desc: 'Everything parses directly in your browser RAM. Your .mcp.json tokens, private API keys, and internal schemas never hit any remote server.',
                    },
                    {
                      num: '02',
                      title: 'AUDIT & SIMULATE',
                      desc: 'Spot leaked plaintext credentials, diagnose KV prompt-cache invalidation lines, and model real OpenRouter multi-turn costs.',
                    },
                    {
                      num: '03',
                      title: 'EXPORT PRODUCTION-READY',
                      desc: 'Copy or download validated Hermes YAML, Codex TOML, Cursor JSON, or OpenAI Strict Mode tool definitions in one click.',
                    },
                  ].map((step) => (
                    <div
                      key={step.num}
                      className="dp-step-card relative overflow-hidden rounded-3xl p-6 sm:p-7"
                    >
                      <div className="dp-step-num font-display text-5xl font-extrabold leading-none">
                        {step.num}
                      </div>
                      <h3 className="mt-4 font-display text-lg font-extrabold uppercase tracking-tight text-white">
                        {step.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-emerald-50/85">
                        {step.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </main>

          {/* Pitch-Black Footer */}
          <footer className="border-t border-white/[0.08] bg-black py-6">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 font-mono text-[11px] text-slate-400 sm:px-6">
              <span>DevPose — Open-Source AI Agent Developer Toolkit (MIT License)</span>
              <span>Shortcuts: ⌘K command palette · 1–4 switch tools · Live OpenRouter rates</span>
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
