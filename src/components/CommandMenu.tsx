import { useEffect } from 'react'
import { Command } from 'cmdk'
import { Braces, Calculator, Cpu, ExternalLink, FileCode2, Search, Sparkles } from 'lucide-react'
import { ToolId, WORKFLOW_PRESETS, WorkflowPreset } from '../lib/presets'

interface CommandMenuProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelectTool: (tool: ToolId) => void
  onSelectPreset: (preset: WorkflowPreset) => void
}

const TOOL_COMMANDS: Array<{
  id: ToolId
  name: string
  shortcut: string
  hint: string
  icon: typeof Cpu
}> = [
  { id: 'mcp', name: 'MCP Config Studio', shortcut: '1', hint: 'Convert + scan secrets', icon: Cpu },
  { id: 'cost', name: 'Agent Cost & Cache Sim', shortcut: '2', hint: 'Live OpenRouter pricing', icon: Calculator },
  { id: 'schema', name: 'Tool Schema Fixer', shortcut: '3', hint: 'OpenAI / Anthropic / Gemini', icon: Braces },
  { id: 'prompt', name: 'SKILL.md Profiler', shortcut: '4', hint: 'Tokens & KV cache lint', icon: FileCode2 },
]

export function CommandMenu({
  open,
  onOpenChange,
  onSelectTool,
  onSelectPreset,
}: CommandMenuProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        onOpenChange(!open)
      } else if (e.key === 'Escape' && open) {
        onOpenChange(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onOpenChange])

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="DevPose Command Palette"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/80 px-4 pt-[14vh] backdrop-blur-md"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-white/15 bg-[#070B16] shadow-[0_32px_90px_rgba(0,0,0,0.9)]"
        onClick={(e) => e.stopPropagation()}
      >
        <Command label="DevPose Command Menu" className="flex flex-col">
          <div className="flex items-center gap-2.5 border-b border-white/[0.08] px-4 py-3.5">
            <Search className="h-4 w-4 shrink-0 text-[#00E5A0]" />
            <Command.Input
              autoFocus
              placeholder="Jump to tool, load playbook, or search actions..."
              className="w-full bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
            />
            <kbd className="rounded border border-white/15 bg-[#0D1426] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-400">
              ESC
            </kbd>
          </div>

          <Command.List className="max-h-[360px] overflow-y-auto p-2">
            <Command.Empty className="py-8 text-center text-xs text-slate-500">
              No matching tools or playbooks found.
            </Command.Empty>

            <Command.Group
              heading="Workbench Tools"
              className="px-2 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500"
            >
              {TOOL_COMMANDS.map((tool) => {
                const Icon = tool.icon
                return (
                  <Command.Item
                    key={tool.id}
                    value={`${tool.name} ${tool.hint}`}
                    onSelect={() => {
                      onSelectTool(tool.id)
                      onOpenChange(false)
                    }}
                    className="mt-1 flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-xs text-slate-200 outline-none data-[selected=true]:bg-[#1D33F2]/25 data-[selected=true]:text-white"
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 text-[#00E5A0]" />
                      <span className="font-semibold">{tool.name}</span>
                      <span className="text-[11px] text-slate-400">{tool.hint}</span>
                    </div>
                    <kbd className="rounded border border-white/15 bg-[#050914] px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                      {tool.shortcut}
                    </kbd>
                  </Command.Item>
                )
              })}
            </Command.Group>

            <Command.Separator className="my-1.5 h-px bg-white/[0.08]" />

            <Command.Group
              heading="Quick-Start Playbooks"
              className="px-2 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500"
            >
              {WORKFLOW_PRESETS.map((preset) => (
                <Command.Item
                  key={preset.key}
                  value={`${preset.title} ${preset.badge} ${preset.description}`}
                  onSelect={() => {
                    onSelectPreset(preset)
                    onOpenChange(false)
                  }}
                  className="mt-1 flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-xs text-slate-200 outline-none data-[selected=true]:bg-[#1D33F2]/25 data-[selected=true]:text-white"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#3B82F6]" />
                    <span className="truncate font-semibold">{preset.title}</span>
                  </div>
                  <span className="ml-2 shrink-0 rounded border border-white/15 bg-[#0D1426] px-1.5 py-0.5 font-mono text-[10px] text-[#00E5A0]">
                    {preset.badge}
                  </span>
                </Command.Item>
              ))}
            </Command.Group>

            <Command.Separator className="my-1.5 h-px bg-white/[0.08]" />

            <Command.Group
              heading="Links"
              className="px-2 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500"
            >
              <Command.Item
                value="GitHub open source repository MIT"
                onSelect={() => {
                  window.open('https://github.com/onurdogan/devpose', '_blank', 'noopener,noreferrer')
                  onOpenChange(false)
                }}
                className="mt-1 flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-xs text-slate-200 outline-none data-[selected=true]:bg-[#1D33F2]/25 data-[selected=true]:text-white"
              >
                <div className="flex items-center gap-2.5">
                  <ExternalLink className="h-3.5 w-3.5 text-[#3B82F6]" />
                  <span>Open DevPose GitHub Repository</span>
                </div>
                <span className="font-mono text-[10px] text-slate-400">MIT</span>
              </Command.Item>
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  )
}
