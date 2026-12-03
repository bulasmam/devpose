import { useEffect, useRef, useState } from 'react'
import * as Tooltip from '@radix-ui/react-tooltip'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import {
  Braces,
  Calculator,
  Command as CommandIcon,
  Cpu,
  FileCode2,
  Github,
  Lock,
  ShieldCheck,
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

const TOOLS: Array<{
  id: ToolId
  key: string
  name: string
  tagline: string
  icon: typeof Cpu
}> = [
  {
    id: 'mcp',
    key: '1',
    name: 'MCP Config Studio',
    tagline: 'Convert Claude, Cursor, Windsurf, Codex & Hermes configs + scan leaked keys',
    icon: Cpu,
  },
  {
    id: 'cost',
    key: '2',
    name: 'Agent Cost & Cache Sim',
    tagline: 'Simulate multi-turn agent bills with live OpenRouter rates & prompt-cache hit ratios',
    icon: Calculator,
  },
  {
    id: 'schema',
    key: '3',
    name: 'Tool Schema Fixer',
    tagline: 'Auto-fix JSON Schema / TS interfaces for OpenAI Strict, Anthropic & Gemini tools',
    icon: Braces,
  },
  {
    id: 'prompt',
    key: '4',
    name: 'SKILL.md Profiler',
    tagline: 'Measure prompt token footprint by section and catch prefix-cache busting lines',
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
    workbenchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const currentTool = TOOLS.find((t) => t.id === active) ?? TOOLS[0]

  return (
    <MotionConfig reducedMotion="user">
      <Tooltip.Provider delayDuration={200}>
        <div className="bg-dot-matrix relative flex min-h-screen flex-col bg-[#06070A] text-zinc-100">
          <div aria-hidden="true" className="bg-hero-glow pointer-events-none fixed inset-0 z-0" />

          <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#06070A]/85 backdrop-blur-xl">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/45 bg-gradient-to-br from-amber-500/20 to-amber-500/5 font-mono text-sm font-bold text-amber-400 shadow-[0_0_20px_-6px_rgba(245,158,11,0.5)]">
                  dp
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm font-semibold tracking-tight text-white">
                      devpose.net
                    </span>
                    <span className="rounded border border-white/10 bg-[#10141E] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                      v2.0 · MIT
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    AI &amp; Coding-Agent Developer Workbench
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCmdOpen(true)}
                  aria-label="Open command menu"
                  className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#0D1017] px-3 py-1.5 text-xs text-zinc-400 transition hover:border-white/25 hover:text-zinc-200"
                >
                  <CommandIcon className="h-3.5 w-3.5 text-zinc-500" />
                  <span className="hidden sm:inline">Search tools &amp; playbooks...</span>
                  <span className="sm:hidden">Search</span>
                  <kbd className="rounded border border-white/10 bg-[#151A26] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                    ⌘K
                  </kbd>
                </button>

                <span className="hidden items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] text-emerald-300 md:inline-flex">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <Lock className="h-3 w-3" />
                  100% Client-Side
                </span>

                <a
                  href="https://github.com/onurdogan/devpose"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0D1017] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-white/25 hover:text-white"
                >
                  <Github className="h-3.5 w-3.5" />
                  GitHub
                </a>
              </div>
            </div>
          </header>

          <div className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 pb-10 pt-6 sm:px-6">
            <section className="mb-6 flex flex-col justify-between gap-4 border-b border-white/[0.06] pb-6 lg:flex-row lg:items-end">
              <div className="max-w-2xl">
                <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  Ship sharper AI agents.{' '}
                  <span className="text-amber-400">Zero keys leave your browser.</span>
                </h1>
                <p className="mt-2 text-xs leading-relaxed text-zinc-400 sm:text-sm">
                  Convert MCP server configs, simulate prompt-cache agent costs with live OpenRouter
                  rates, auto-fix strict provider schemas, and profile SKILL.md KV-cache prefixes.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                <div className="rounded-lg border border-white/[0.08] bg-[#0B0E14]/90 px-3 py-1.5 text-zinc-300">
                  <strong className="text-white">4</strong> Local Utilities
                </div>
                <div className="rounded-lg border border-white/[0.08] bg-[#0B0E14]/90 px-3 py-1.5 text-zinc-300">
                  <strong className="text-emerald-400">Live</strong> OpenRouter Rates
                </div>
                <div className="rounded-lg border border-white/[0.08] bg-[#0B0E14]/90 px-3 py-1.5 text-zinc-300">
                  <strong className="text-amber-400">0</strong> Bytes Uploaded
                </div>
              </div>
            </section>

            <PresetCarousel onSelectPreset={handleSelectPreset} />

            <section
              ref={workbenchRef}
              aria-label="Developer workbench"
              className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B0E14]/90 p-4 shadow-2xl shadow-black/50 sm:p-5"
            >
              <BorderBeam />

              <nav
                aria-label="Workbench tools"
                className="relative z-10 mb-5 grid grid-cols-2 gap-2 lg:grid-cols-4"
              >
                {TOOLS.map((tool) => {
                  const Icon = tool.icon
                  const isSelected = tool.id === active
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => setActive(tool.id)}
                      className={`group relative flex items-center justify-between overflow-hidden rounded-xl border px-3.5 py-2.5 text-left transition ${
                        isSelected
                          ? 'border-amber-500/45 text-white'
                          : 'border-white/[0.07] bg-[#0F131C]/80 text-zinc-400 hover:border-white/20 hover:text-zinc-200'
                      }`}
                    >
                      {isSelected && (
                        <motion.div
                          layoutId="active-tool-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                          className="absolute inset-0 -z-0 rounded-xl bg-gradient-to-r from-amber-500/[0.14] via-amber-500/[0.07] to-transparent"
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
                        <span className="truncate text-xs font-medium">{tool.name}</span>
                      </div>
                      <kbd className="relative z-10 ml-2 hidden rounded border border-white/10 bg-[#07090D] px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 sm:inline">
                        {tool.key}
                      </kbd>
                    </button>
                  )
                })}
              </nav>

              <div className="relative z-10 mb-4 flex flex-wrap items-end justify-between gap-2 border-b border-white/[0.06] pb-3">
                <div>
                  <h2 className="font-display text-lg font-semibold tracking-tight text-white">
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
          </div>

          <footer className="relative z-10 border-t border-white/[0.06] bg-[#06070A]/90 py-4">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 font-mono text-[11px] text-zinc-500 sm:px-6">
              <span>DevPose — Open-Source AI Agent Utilities (MIT License)</span>
              <span>Shortcuts: ⌘K command menu · 1–4 switch tools · Live OpenRouter catalog</span>
            </div>
          </footer>

          <CommandMenu
            open={cmdOpen}
            onOpenChange={setCmdOpen}
            onSelectTool={(t) => setActive(t)}
            onSelectPreset={handleSelectPreset}
          />
          <Toaster theme="dark" richColors position="bottom-right" />
        </div>
      </Tooltip.Provider>
    </MotionConfig>
  )
}
