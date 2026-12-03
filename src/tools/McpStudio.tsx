import { useEffect, useMemo, useState } from 'react'
import {
  DndContext,
  DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  Check,
  Copy,
  Download,
  GripVertical,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
} from 'lucide-react'
import { toast } from 'sonner'
import { InfoTooltip, ToggleSwitch } from '../components/ui/RadixPrimitives'
import {
  AgentFormat,
  NormalizedMcpServer,
  SAMPLE_MCP_INPUT,
  estimateServerTokens,
  formatMcpConfig,
  parseMcpConfig,
  sanitizeServers,
} from '../lib/mcp'

const FORMAT_LABELS: Record<AgentFormat, { label: string; file: string }> = {
  claude: { label: 'Claude Code / Desktop', file: '.mcp.json' },
  cursor: { label: 'Cursor', file: '.cursor/mcp.json' },
  windsurf: { label: 'Windsurf', file: 'mcp_config.json' },
  codex: { label: 'OpenAI Codex CLI', file: 'config.toml' },
  hermes: { label: 'Hermes Agent', file: 'config.yaml' },
}

export interface McpPresetPayload {
  id: number
  rawInput: string
  target: AgentFormat
}

interface McpStudioProps {
  preset?: McpPresetPayload | null
}

interface SortableServerRowProps {
  server: NormalizedMcpServer
  enabled: boolean
  secretCount: number
  onToggle: (name: string, next: boolean) => void
}

function SortableServerRow({
  server,
  enabled,
  secretCount,
  onToggle,
}: SortableServerRowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: server.name })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  const tokens = estimateServerTokens(server)

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-xs transition-colors ${
        isDragging
          ? 'z-20 border-amber-500/70 bg-amber-500/[0.08] shadow-xl shadow-black/70'
          : enabled
            ? 'border-white/[0.08] bg-[#08090D] hover:border-amber-500/35'
            : 'border-white/[0.04] bg-[#06070A]/70 opacity-55'
      }`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          ref={setActivatorNodeRef}
          aria-label={`Drag to reorder ${server.name}`}
          className="cursor-grab touch-none rounded-lg p-1 text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200 active:cursor-grabbing"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate font-mono font-semibold text-white">{server.name}</span>
            <span className="rounded border border-white/10 bg-[#14161F] px-1.5 py-0.5 font-mono text-[10px] uppercase text-amber-300">
              {server.transport}
            </span>
            {secretCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded border border-rose-500/35 bg-rose-500/10 px-1.5 py-0.5 font-mono text-[10px] text-rose-300">
                <ShieldAlert className="h-2.5 w-2.5" />
                {secretCount} secret{secretCount > 1 ? 's' : ''}
              </span>
            )}
          </div>
          <div className="mt-0.5 truncate font-mono text-[10px] text-zinc-500">
            {server.url ?? `${server.command ?? 'cmd'} ${(server.args ?? []).slice(0, 2).join(' ')}`}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <span className="hidden rounded-md border border-white/[0.07] bg-[#11131B] px-2 py-0.5 font-mono text-[11px] tabular-nums text-zinc-300 sm:inline">
          ~{server.estimatedTools} tools · {tokens.toLocaleString()} tok
        </span>
        <ToggleSwitch
          checked={enabled}
          onCheckedChange={(next) => onToggle(server.name, next)}
          ariaLabel={`Include ${server.name} in exported config`}
          accent="emerald"
        />
      </div>
    </div>
  )
}

export default function McpStudio({ preset }: McpStudioProps) {
  const [rawInput, setRawInput] = useState(SAMPLE_MCP_INPUT)
  const [target, setTarget] = useState<AgentFormat>('hermes')
  const [redacted, setRedacted] = useState(false)
  const [copied, setCopied] = useState(false)
  const [serverOrder, setServerOrder] = useState<string[]>([])
  const [enabledMap, setEnabledMap] = useState<Record<string, boolean>>({})

  useEffect(() => {
    if (!preset) return
    setRawInput(preset.rawInput)
    setTarget(preset.target)
    setRedacted(false)
  }, [preset?.id])

  const parsed = useMemo(() => parseMcpConfig(rawInput), [rawInput])

  useEffect(() => {
    const names = parsed.servers.map((s) => s.name)
    setServerOrder((prev) => {
      const kept = prev.filter((n) => names.includes(n))
      const added = names.filter((n) => !kept.includes(n))
      return [...kept, ...added]
    })
    setEnabledMap((prev) => {
      const next: Record<string, boolean> = {}
      for (const s of parsed.servers) {
        next[s.name] = prev[s.name] ?? s.enabled !== false
      }
      return next
    })
  }, [parsed.servers])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const orderedServers = useMemo(() => {
    const byName = new Map(parsed.servers.map((s) => [s.name, s]))
    const list: NormalizedMcpServer[] = []
    for (const name of serverOrder) {
      const srv = byName.get(name)
      if (srv) list.push(srv)
    }
    for (const srv of parsed.servers) {
      if (!serverOrder.includes(srv.name)) list.push(srv)
    }
    return list
  }, [parsed.servers, serverOrder])

  const activeServers = useMemo(
    () => orderedServers.filter((s) => enabledMap[s.name] !== false),
    [orderedServers, enabledMap]
  )

  const activeTokens = useMemo(
    () => activeServers.reduce((acc, s) => acc + estimateServerTokens(s), 0),
    [activeServers]
  )

  const effectiveServers = useMemo(
    () => (redacted ? sanitizeServers(activeServers) : activeServers),
    [activeServers, redacted]
  )

  const output = useMemo(
    () => formatMcpConfig(effectiveServers, target),
    [effectiveServers, target]
  )

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    setServerOrder((prev) => {
      const oldIndex = prev.indexOf(String(active.id))
      const newIndex = prev.indexOf(String(over.id))
      if (oldIndex === -1 || newIndex === -1) return prev
      return arrayMove(prev, oldIndex, newIndex)
    })
  }

  const handleToggleServer = (name: string, next: boolean) => {
    setEnabledMap((prev) => ({ ...prev, [name]: next }))
  }

  const handleCopy = async () => {
    await navigator.clipboard.writeText(output)
    setCopied(true)
    toast.success(`Copied ${FORMAT_LABELS[target].label} config to clipboard`)
    setTimeout(() => setCopied(false), 1600)
  }

  const handleDownload = () => {
    const ext = target === 'codex' ? 'toml' : target === 'hermes' ? 'yaml' : 'json'
    const blob = new Blob([output], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `mcp-config.${ext}`
    a.click()
    URL.revokeObjectURL(url)
    toast.success(`Downloaded mcp-config.${ext}`)
  }

  const handleRedactToggle = (next: boolean) => {
    setRedacted(next)
    if (next) {
      toast.success('Replaced plaintext secrets with ${ENV_VAR} placeholders')
    } else {
      toast.info('Showing original unredacted values in output')
    }
  }

  const inputLines = rawInput ? rawInput.split(/\r?\n/).length : 0
  const outputLines = output ? output.split(/\r?\n/).length : 0

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0B0C10] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#12141B] px-2.5 py-1 font-mono text-zinc-300">
            <Terminal className="h-3.5 w-3.5 text-amber-400" />
            Detected: <strong className="text-white">{parsed.detectedFormat}</strong>
          </span>
          <span className="rounded-lg border border-white/[0.08] bg-[#12141B] px-2.5 py-1 font-mono tabular-nums text-zinc-300">
            Active:{' '}
            <strong className="text-white">
              {activeServers.length}/{parsed.servers.length}
            </strong>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#12141B] px-2.5 py-1 font-mono tabular-nums text-zinc-300">
            Context Bloat:{' '}
            <strong className={activeTokens > 8000 ? 'text-amber-400' : 'text-emerald-400'}>
              ~{activeTokens.toLocaleString()} tok
            </strong>
            <InfoTooltip
              label="About MCP context bloat"
              content="Each enabled MCP server injects JSON tool schemas into the system prompt on every turn. Disable unused servers below to shrink baseline token overhead."
            />
          </span>
          {parsed.secrets.length > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1 font-mono text-rose-300">
              <ShieldAlert className="h-3.5 w-3.5" />
              {parsed.secrets.length} leaked secret{parsed.secrets.length > 1 ? 's' : ''}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 font-mono text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              No plaintext secrets
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {parsed.secrets.length > 0 && (
            <label
              htmlFor="redact-secrets-switch"
              className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-[#12141B] px-3 py-1.5 text-xs text-zinc-200"
            >
              <Sparkles className={`h-3.5 w-3.5 ${redacted ? 'text-emerald-400' : 'text-amber-400'}`} />
              <span>Redact Secrets to {'${ENV}'}</span>
              <ToggleSwitch
                id="redact-secrets-switch"
                checked={redacted}
                onCheckedChange={handleRedactToggle}
                ariaLabel="Redact plaintext secrets to environment placeholders"
                accent="emerald"
              />
            </label>
          )}
          <button
            type="button"
            onClick={() => {
              setRawInput(SAMPLE_MCP_INPUT)
              setRedacted(false)
              toast.info('Reset MCP input to default sample')
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#12141B] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-amber-500/40 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
            Reset Sample
          </button>
        </div>
      </div>

      {orderedServers.length > 0 && (
        <div className="rounded-xl border border-white/[0.08] bg-[#0B0C10] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-400">
                Active Server Stack
              </h3>
              <span className="font-mono text-[11px] text-zinc-400">
                Drag to reorder · Toggle to exclude from export
              </span>
            </div>
            <span className="font-mono text-[11px] text-zinc-500">
              Keyboard drag supported (Space + Arrows)
            </span>
          </div>

          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext
              items={orderedServers.map((s) => s.name)}
              strategy={verticalListSortingStrategy}
            >
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {orderedServers.map((server) => {
                  const secretCount = parsed.secrets.filter((s) => s.server === server.name).length
                  return (
                    <SortableServerRow
                      key={server.name}
                      server={server}
                      enabled={enabledMap[server.name] !== false}
                      secretCount={secretCount}
                      onToggle={handleToggleServer}
                    />
                  )
                })}
              </div>
            </SortableContext>
          </DndContext>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="flex flex-col rounded-xl border border-white/[0.08] bg-[#08090D]">
          <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2.5">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Input Config (JSON / YAML / Codex TOML)
            </span>
            <span className="font-mono text-[11px] text-zinc-500">{inputLines} lines · Local RAM</span>
          </div>
          <textarea
            aria-label="MCP input configuration"
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            spellCheck={false}
            className="min-h-[360px] w-full flex-1 resize-none bg-transparent p-4 font-mono text-xs leading-relaxed text-zinc-200 focus:outline-none"
            placeholder="Paste Claude mcp.json, Cursor mcp.json, Codex config.toml, or Hermes YAML..."
          />
          {parsed.error && (
            <div className="border-t border-rose-500/35 bg-rose-500/10 px-4 py-2 font-mono text-xs text-rose-300">
              Parse error: {parsed.error}
            </div>
          )}
        </div>

        <div className="flex flex-col rounded-xl border border-white/[0.08] bg-[#08090D]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-2.5">
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(FORMAT_LABELS) as AgentFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setTarget(fmt)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    target === fmt
                      ? 'bg-amber-500 text-zinc-950 font-bold shadow-[0_6px_16px_-4px_rgba(245,158,11,0.65)]'
                      : 'text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100'
                  }`}
                >
                  {FORMAT_LABELS[fmt].label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="mr-1 hidden font-mono text-[10px] text-zinc-500 sm:inline">
                {outputLines}L
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#12141B] px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:border-amber-500/40 hover:text-amber-300"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#12141B] px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:border-sky-400/40 hover:text-sky-300"
              >
                <Download className="h-3.5 w-3.5" />
                {FORMAT_LABELS[target].file}
              </button>
            </div>
          </div>
          <pre className="min-h-[360px] flex-1 overflow-auto p-4 font-mono text-xs leading-relaxed text-emerald-300/90">
            {output}
          </pre>
        </div>
      </div>

      {parsed.secrets.length > 0 && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/[0.05] p-4">
          <h3 className="mb-2.5 flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-rose-300">
            <ShieldAlert className="h-4 w-4" />
            Secret Scan Findings
          </h3>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {parsed.secrets.map((s, idx) => (
              <div
                key={`${s.server}-${s.key}-${idx}`}
                className="flex items-center justify-between rounded-lg border border-rose-500/25 bg-[#08090D] px-3 py-2 font-mono text-xs"
              >
                <div>
                  <span className="text-white">{s.server}</span>
                  <span className="text-zinc-500"> · {s.key}</span>
                  <div className="text-[11px] text-rose-300">{s.rule}</div>
                </div>
                <span className="rounded bg-[#12141B] px-2 py-0.5 text-zinc-300">{s.preview}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
