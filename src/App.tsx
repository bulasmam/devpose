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
} from 'lucide-react'
import { Toaster, toast } from 'sonner'
import { CommandMenu } from './components/CommandMenu'
import { PresetCarousel } from './components/PresetCarousel'
import { ToolId, WorkflowPreset } from './lib/presets'
import CostSimulator, { CostPresetPayload } from './tools/CostSimulator'
import McpStudio, { McpPresetPayload } from './tools/McpStudio'
import PromptProfiler, { PromptPresetPayload } from './tools/PromptProfiler'
import SchemaFixer, { SchemaPresetPayload } from './tools/SchemaFixer'

const GITHUB_URL = 'https://github.com/bulasmam/devpose'

const TOOLS: Array<{
  id: ToolId
  key: string
  name: string
  shortName: string
  tagline: string
  icon: typeof Cpu
}> = [
  {
    id: 'mcp',
    key: '1',
    name: 'MCP Config Studio',
    shortName: 'MCP Studio',
    tagline: 'Convert configs across Claude, Cursor, Windsurf, Codex & Hermes and scan leaked secrets',
    icon: Cpu,
  },
  {
    id: 'cost',
    key: '2',
    name: 'Agent Cost & Cache Sim',
    shortName: 'Cost Sim',
    tagline: 'Simulate multi-turn agent spend with live OpenRouter pricing & prompt-cache hit ratios',
    icon: Calculator,
  },
  {
    id: 'schema',
    key: '3',
    name: 'Tool Schema Fixer',
    shortName: 'Schema Fixer',
    tagline: 'Audit and auto-fix JSON Schema or TypeScript interfaces for OpenAI Strict, Anthropic & Gemini',
    icon: Braces,
  },
  {
    id: 'prompt',
    key: '4',
    name: 'SKILL.md Profiler',
    shortName: 'SKILL.md',
    tagline: 'Inspect section token budgets and strip cache-busting lines from prompt prefixes',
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
        <div className="flex min-h-screen flex-col bg-[#0B0B0B] font-sans text-[#F2F4F3]">
          <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#0B0B0B]/92 backdrop-blur-md">
            <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
              <a
                href="#top"
                aria-label="DevPose home"
                className="inline-flex items-center gap-2.5 transition-opacity hover:opacity-90"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#80FCB0]/40 bg-[#111412] font-mono text-xs font-bold text-[#80FCB0]">
                  dp
                </div>
                <span className="font-display text-base font-bold tracking-tight text-[#F2F4F3]">
                  devpose
                </span>
              </a>

              <nav aria-label="Workbench navigation" className="hidden items-center gap-1 md:flex">
                {TOOLS.map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => handleSelectTool(tool.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      active === tool.id
                        ? 'bg-[#80FCB0]/12 text-[#80FCB0]'
                        : 'text-[#A3ADA7] hover:bg-white/[0.04] hover:text-[#F2F4F3]'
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
                  className="inline-flex items-center gap-2 rounded-lg border border-white/12 bg-[#111412] px-2.5 py-1.5 text-xs text-[#A3ADA7] transition-colors hover:border-[#80FCB0]/50 hover:text-[#F2F4F3]"
                >
                  <CommandIcon className="h-3.5 w-3.5 text-[#80FCB0]" />
                  <span className="hidden sm:inline">Search</span>
                  <kbd className="rounded border border-white/10 bg-[#181C19] px-1.5 py-0.5 font-mono text-[10px] text-[#A3ADA7]">
                    ⌘K
                  </kbd>
                </button>

                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#80FCB0] px-3.5 py-1.5 text-xs font-semibold text-[#0B0B0B] transition-opacity hover:opacity-90"
                >
                  <Github className="h-3.5 w-3.5" />
                  <span>GitHub</span>
                </a>
              </div>
            </div>
          </header>

          <main id="top" className="mx-auto w-full max-w-7xl flex-1 px-4 pb-14 pt-8 sm:px-6 sm:pt-10">
            <section className="mb-8 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              <div className="max-w-2xl">
                <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-[#F2F4F3] sm:text-4xl">
                  Client-side utilities for AI and coding agents.
                </h1>
                <p className="mt-2.5 text-sm leading-relaxed text-[#A3ADA7] sm:text-[15px]">
                  Convert MCP configs across agents, model multi-turn OpenRouter cache costs, repair
                  strict tool schemas, and inspect <code className="font-mono text-[#80FCB0]">SKILL.md</code>{' '}
                  prefixes inside browser memory.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-[#A3ADA7]">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-[#111412] px-3 py-1.5 font-mono text-[#80FCB0]">
                  <Lock className="h-3.5 w-3.5" />
                  Zero backend uploads
                </span>
                <button
                  type="button"
                  onClick={() => setCmdOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-[#111412] px-3 py-1.5 font-medium text-[#F2F4F3] transition-colors hover:border-[#80FCB0]/50"
                >
                  Command menu (⌘K)
                </button>
              </div>
            </section>

            <section
              id="workbench"
              ref={workbenchRef}
              aria-label="Developer workbench"
              className="rounded-2xl border border-white/[0.09] bg-[#111412] p-4 sm:p-6"
            >
              <nav
                aria-label="Workbench tools"
                className="mb-5 grid grid-cols-2 gap-1 border-b border-white/[0.08] pb-3 lg:grid-cols-4"
              >
                {TOOLS.map((tool) => {
                  const Icon = tool.icon
                  const isSelected = tool.id === active
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => setActive(tool.id)}
                      className={`group relative flex items-center justify-between rounded-xl px-3.5 py-2.5 text-left transition-colors ${
                        isSelected
                          ? 'bg-[#171B19] text-[#F2F4F3]'
                          : 'text-[#A3ADA7] hover:bg-white/[0.03] hover:text-[#F2F4F3]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isSelected ? 'text-[#80FCB0]' : 'text-[#7D8680] group-hover:text-[#A3ADA7]'
                          }`}
                        />
                        <span className="truncate text-xs font-semibold">{tool.name}</span>
                      </div>
                      <kbd className="ml-2 hidden rounded border border-white/10 bg-[#0B0B0B] px-1.5 py-0.5 font-mono text-[10px] text-[#7D8680] sm:inline">
                        {tool.key}
                      </kbd>
                      {isSelected && (
                        <motion.div
                          layoutId="active-tool-underline"
                          transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                          className="absolute inset-x-3 -bottom-3 h-0.5 rounded-full bg-[#80FCB0]"
                        />
                      )}
                    </button>
                  )
                })}
              </nav>

              <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold tracking-tight text-[#F2F4F3]">
                    {currentTool.name}
                  </h2>
                  <p className="text-xs text-[#A3ADA7]">{currentTool.tagline}</p>
                </div>
                <span className="font-mono text-[11px] text-[#7D8680]">
                  Local browser execution
                </span>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={active}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -3 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                >
                  {active === 'mcp' && <McpStudio preset={mcpPreset} />}
                  {active === 'cost' && <CostSimulator preset={costPreset} />}
                  {active === 'schema' && <SchemaFixer preset={schemaPreset} />}
                  {active === 'prompt' && <PromptProfiler preset={promptPreset} />}
                </motion.div>
              </AnimatePresence>
            </section>

            <PresetCarousel onSelectPreset={handleSelectPreset} />
          </main>

          <footer className="border-t border-white/[0.08] bg-[#0B0B0B] py-5">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 font-mono text-[11px] text-[#7D8680] sm:px-6">
              <span>DevPose (MIT License)</span>
              <div className="flex flex-wrap items-center gap-4">
                <span>Press 1–4 to switch tools, ⌘K for search</span>
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#A3ADA7] transition-colors hover:text-[#80FCB0]"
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
