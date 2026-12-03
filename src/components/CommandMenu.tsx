import { useEffect } from 'react'
import { Command } from 'cmdk'
import { AnimatePresence, motion } from 'motion/react'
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
}> = [
  { id: 'mcp', name: 'devpose mcp', shortcut: '1', hint: '/mcp-converter · secrets + configs' },
  { id: 'cost', name: 'devpose cost', shortcut: '2', hint: '/agent-cost-calculator · openrouter' },
  { id: 'schema', name: 'devpose schema', shortcut: '3', hint: '/tool-schema-fixer · strict mode' },
  { id: 'prompt', name: 'devpose lint', shortcut: '4', hint: '/skill-md-profiler · kv prefix' },
  { id: 'toon', name: 'devpose toon', shortcut: '5', hint: '/toon-converter · cut json tokens' },
  { id: 'repair', name: 'devpose repair', shortcut: '6', hint: '/json-repair · zod + pydantic gen' },
  { id: 'rules', name: 'devpose rules', shortcut: '7', hint: '/agent-rules-converter · claude/cursor' },
  { id: 'sse', name: 'devpose sse', shortcut: '8', hint: '/sse-stream-inspector · tool-calls' },
  { id: 'bpe', name: 'devpose bpe', shortcut: '9', hint: '/bpe-tokenizer · exact o200k/cl100k' },
  { id: 'diff', name: 'devpose diff', shortcut: '0', hint: '/cache-diff · kv prefix break finder' },
  { id: 'repo', name: 'devpose repo', shortcut: 'r', hint: '/repo-packer · folder -> xml/md prompt' },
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

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="DevPose Command Palette"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 px-4 pt-[14vh]"
          onClick={() => onOpenChange(false)}
        >
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.99 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
            className="w-full max-w-xl border border-[var(--color-rule-2)] bg-[var(--color-paper-2)]"
            onClick={(e) => e.stopPropagation()}
          >
            <Command label="DevPose Command Menu" className="flex flex-col">
              <div className="flex items-center gap-2.5 border-b border-[var(--color-rule)] px-4 py-3">
                <span className="text-xs text-[var(--color-accent)]">$</span>
                <Command.Input
                  autoFocus
                  placeholder="type command, route, or playbook..."
                  className="w-full bg-transparent text-xs text-[var(--color-ink)] placeholder:text-[var(--color-muted)] focus:outline-none"
                />
                <span className="border border-[var(--color-rule)] bg-[var(--color-paper)] px-1.5 py-0.5 text-[10px] text-[var(--color-muted)]">
                  ESC
                </span>
              </div>

              <Command.List className="max-h-[360px] overflow-y-auto p-1.5">
                <Command.Empty className="py-8 text-center text-xs text-[var(--color-muted)]">
                  # no matching commands
                </Command.Empty>

                <Command.Group
                  heading="# tools (keys 1-9, 0, r)"
                  className="px-2 py-1 text-[11px] text-[var(--color-muted)]"
                >
                  {TOOL_COMMANDS.map((tool) => (
                    <Command.Item
                      key={tool.id}
                      value={`${tool.name} ${tool.hint}`}
                      onSelect={() => {
                        onSelectTool(tool.id)
                        onOpenChange(false)
                      }}
                      className="flex cursor-pointer items-center justify-between px-3 py-2 text-xs text-[var(--color-ink-2)] outline-none data-[selected=true]:bg-[var(--color-accent-wash)] data-[selected=true]:text-[var(--color-ink)]"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-[var(--color-accent)]">{tool.name}</span>
                        <span className="text-[11px] text-[var(--color-muted)]">{tool.hint}</span>
                      </div>
                      <span className="border border-[var(--color-rule)] bg-[var(--color-paper)] px-1.5 py-0.5 text-[10px] text-[var(--color-muted)]">
                        [{tool.shortcut}]
                      </span>
                    </Command.Item>
                  ))}
                </Command.Group>

                <Command.Separator className="my-1.5 h-px bg-[var(--color-rule)]" />

                <Command.Group
                  heading="# playbooks"
                  className="px-2 py-1 text-[11px] text-[var(--color-muted)]"
                >
                  {WORKFLOW_PRESETS.map((preset) => (
                    <Command.Item
                      key={preset.key}
                      value={`${preset.title} ${preset.badge} ${preset.description}`}
                      onSelect={() => {
                        onSelectPreset(preset)
                        onOpenChange(false)
                      }}
                      className="flex cursor-pointer items-center justify-between px-3 py-2 text-xs text-[var(--color-ink-2)] outline-none data-[selected=true]:bg-[var(--color-accent-wash)] data-[selected=true]:text-[var(--color-ink)]"
                    >
                      <span className="truncate">{preset.title}</span>
                      <span className="ml-2 shrink-0 text-[11px] text-[var(--color-accent)]">
                        --{preset.key}
                      </span>
                    </Command.Item>
                  ))}
                </Command.Group>

                <Command.Separator className="my-1.5 h-px bg-[var(--color-rule)]" />

                <Command.Group
                  heading="# source"
                  className="px-2 py-1 text-[11px] text-[var(--color-muted)]"
                >
                  <Command.Item
                    value="github open source repository bulasmam devpose MIT"
                    onSelect={() => {
                      window.open('https://github.com/bulasmam/devpose', '_blank', 'noopener,noreferrer')
                      onOpenChange(false)
                    }}
                    className="flex cursor-pointer items-center justify-between px-3 py-2 text-xs text-[var(--color-ink-2)] outline-none data-[selected=true]:bg-[var(--color-accent-wash)] data-[selected=true]:text-[var(--color-ink)]"
                  >
                    <span>open github.com/bulasmam/devpose</span>
                    <span className="text-[11px] text-[var(--color-muted)]">MIT</span>
                  </Command.Item>
                </Command.Group>
              </Command.List>
            </Command>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
