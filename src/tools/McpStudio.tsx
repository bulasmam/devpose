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
import { Check, Copy, Download, GripVertical } from 'lucide-react'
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
  claude: { label: 'claude', file: '.mcp.json' },
  cursor: { label: 'cursor', file: '.cursor/mcp.json' },
  windsurf: { label: 'windsurf', file: 'mcp_config.json' },
  codex: { label: 'codex', file: 'config.toml' },
  hermes: { label: 'hermes', file: 'config.yaml' },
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
      className={`flex items-center justify-between gap-3 border px-3 py-2.5 text-xs ${
        isDragging
          ? 'z-20 border-[var(--color-accent)] bg-[var(--color-accent-wash)]'
          : enabled
            ? 'border-[var(--color-rule)] bg-[var(--color-paper)] hover:border-[var(--color-rule-2)]'
            : 'border-[var(--color-rule)] bg-[var(--color-paper)] opacity-50'
      }`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          ref={setActivatorNodeRef}
          aria-label={`Drag to reorder ${server.name}`}
          className="cursor-grab touch-none p-1 text-[var(--color-muted)] hover:text-[var(--color-accent)] active:cursor-grabbing"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate font-medium text-[var(--color-ink)]">{server.name}</span>
            <span className="border border-[var(--color-rule)] bg-[var(--color-paper-2)] px-1.5 py-0.5 text-[10px] text-[var(--color-accent)]">
              {server.transport}
            </span>
            {secretCount > 0 && (
              <span className="border border-[var(--color-rule-2)] bg-[var(--color-accent-wash)] px-1.5 py-0.5 text-[10px] text-[var(--color-accent)]">
                [LEAK:{secretCount}]
              </span>
            )}
          </div>
          <div className="mt-0.5 truncate text-[10px] text-[var(--color-muted)]">
            {server.url ?? `${server.command ?? 'cmd'} ${(server.args ?? []).slice(0, 2).join(' ')}`}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <span className="hidden text-[11px] tabular-nums text-[var(--color-muted)] sm:inline">
          ~{server.estimatedTools} tools / {tokens.toLocaleString()} tok
        </span>
        <ToggleSwitch
          checked={enabled}
          onCheckedChange={(next) => onToggle(server.name, next)}
          ariaLabel={`Include ${server.name} in exported config`}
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
    toast.success(`copied ${FORMAT_LABELS[target].label} (${FORMAT_LABELS[target].file})`)
    setTimeout(() => setCopied(false), 1400)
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
    toast.success(`saved mcp-config.${ext}`)
  }

  const handleRedactToggle = (next: boolean) => {
    setRedacted(next)
    if (next) {
      toast.success('plaintext secrets replaced with ${ENV_VAR}')
    } else {
      toast.info('showing original secret strings in output')
    }
  }

  const inputLines = rawInput ? rawInput.split(/\r?\n/).length : 0
  const outputLines = output ? output.split(/\r?\n/).length : 0

  return (
    <div className="space-y-4">
      <div className="t-well flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-4 text-[var(--color-muted)]">
          <span>
            detected=<strong className="font-medium text-[var(--color-ink)]">{parsed.detectedFormat}</strong>
          </span>
          <span>
            active=<strong className="font-medium text-[var(--color-ink)]">{activeServers.length}/{parsed.servers.length}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            bloat=<strong className="font-medium text-[var(--color-accent)]">~{activeTokens.toLocaleString()} tok</strong>
            <InfoTooltip
              label="About MCP context bloat"
              content="Each enabled MCP server injects JSON tool schemas into the system prompt on every turn. Disable unused servers below to shrink baseline token overhead."
            />
          </span>
          <span>
            secrets=
            <strong className={parsed.secrets.length > 0 ? 'font-medium text-[var(--color-accent)]' : 'font-medium text-[var(--color-ink)]'}>
              {parsed.secrets.length > 0 ? `${parsed.secrets.length} [LEAK]` : '0 [OK]'}
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {parsed.secrets.length > 0 && (
            <label
              htmlFor="redact-secrets-switch"
              className="flex cursor-pointer items-center gap-2 border border-[var(--color-rule)] bg-[var(--color-paper)] px-2.5 py-1 text-xs text-[var(--color-ink-2)]"
            >
              <span>redact {'${ENV}'}</span>
              <ToggleSwitch
                id="redact-secrets-switch"
                checked={redacted}
                onCheckedChange={handleRedactToggle}
                ariaLabel="Redact plaintext secrets to environment placeholders"
              />
            </label>
          )}
          <button
            type="button"
            onClick={() => {
              setRawInput(SAMPLE_MCP_INPUT)
              setRedacted(false)
              toast.info('reset mcp input to sample')
            }}
            className="t-btn-secondary px-3 py-1 text-xs"
          >
            reset
          </button>
        </div>
      </div>

      {orderedServers.length > 0 && (
        <div className="t-well p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-[var(--color-ink)]">
              active servers <span className="text-[var(--color-muted)]"># drag handle or space+arrows to reorder</span>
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
        <div className="t-well flex flex-col">
          <div className="flex items-center justify-between border-b border-[var(--color-rule-2)] px-4 py-2 text-xs text-[var(--color-muted)]">
            <span>stdin · json / yaml / codex toml</span>
            <span>{inputLines} lines</span>
          </div>
          <textarea
            aria-label="MCP input configuration"
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            spellCheck={false}
            className="min-h-[360px] w-full flex-1 resize-none bg-[var(--color-paper)] p-4 text-xs leading-relaxed text-[var(--color-ink)] focus:outline-none"
            placeholder="Paste Claude mcp.json, Cursor mcp.json, Codex config.toml, or Hermes YAML..."
          />
          {parsed.error && (
            <div className="border-t border-[var(--color-rule-2)] bg-[var(--color-paper-2)] px-4 py-2 text-xs text-[var(--color-accent)]">
              ! parse error: {parsed.error}
            </div>
          )}
        </div>

        <div className="t-well flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-rule-2)] px-4 py-0">
            <div className="flex flex-wrap gap-4">
              {(Object.keys(FORMAT_LABELS) as AgentFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setTarget(fmt)}
                  className={`border-b-2 py-2.5 text-xs transition-colors duration-75 [transition-timing-function:steps(1)] ${
                    target === fmt
                      ? 'border-[var(--color-accent)] text-[var(--color-ink)]'
                      : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink-2)]'
                  }`}
                >
                  {FORMAT_LABELS[fmt].label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 py-1.5">
              <span className="hidden text-[11px] text-[var(--color-muted)] sm:inline">
                {outputLines}L
              </span>
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy output config"
                className="inline-flex items-center gap-1 border border-[var(--color-rule)] bg-[var(--color-paper)] px-2.5 py-1 text-xs text-[var(--color-ink-2)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[var(--color-accent)]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'ok' : 'copy'}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1 border border-[var(--color-rule)] bg-[var(--color-paper)] px-2.5 py-1 text-xs text-[var(--color-ink-2)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
              >
                <Download className="h-3.5 w-3.5" />
                {FORMAT_LABELS[target].file}
              </button>
            </div>
          </div>
          <pre className="min-h-[360px] flex-1 overflow-auto bg-[var(--color-paper)] p-4 text-xs leading-relaxed text-[var(--color-ink-2)]">
            {output}
          </pre>
        </div>
      </div>

      {parsed.secrets.length > 0 && (
        <div className="t-well">
          <div className="border-b border-[var(--color-rule-2)] px-4 py-2 text-xs text-[var(--color-muted)]">
            # secret scan audit ({parsed.secrets.length} findings)
          </div>
          <div className="divide-y divide-[var(--color-rule)]">
            {parsed.secrets.map((s, idx) => (
              <div
                key={`${s.server}-${s.key}-${idx}`}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[var(--color-accent)]">!</span>
                  <span className="text-[var(--color-ink)]">{s.server}.{s.key}</span>
                  <span className="text-[var(--color-muted)]"># {s.rule}</span>
                </div>
                <span className="border border-[var(--color-rule)] bg-[var(--color-paper)] px-2 py-0.5 text-[var(--color-ink-2)]">
                  {s.preview}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
