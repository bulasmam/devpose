import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Check, CheckCircle2, Copy, RotateCcw, Wrench } from 'lucide-react'
import { toast } from 'sonner'
import { InfoTooltip, ToggleSwitch } from '../components/ui/RadixPrimitives'
import { SAMPLE_SCHEMA_INPUT, SchemaTarget, convertAndLintSchema } from '../lib/schema'

const TARGETS: Array<{ id: SchemaTarget; label: string }> = [
  { id: 'openai-strict', label: 'OpenAI Strict Mode' },
  { id: 'anthropic', label: 'Anthropic Tool Use' },
  { id: 'gemini', label: 'Gemini Function Calling' },
]

export interface SchemaPresetPayload {
  id: number
  rawInput: string
  target: SchemaTarget
  autoFix?: boolean
}

interface SchemaFixerProps {
  preset?: SchemaPresetPayload | null
}

export default function SchemaFixer({ preset }: SchemaFixerProps) {
  const [rawInput, setRawInput] = useState(SAMPLE_SCHEMA_INPUT)
  const [target, setTarget] = useState<SchemaTarget>('openai-strict')
  const [autoFix, setAutoFix] = useState(true)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!preset) return
    setRawInput(preset.rawInput)
    setTarget(preset.target)
    if (typeof preset.autoFix === 'boolean') setAutoFix(preset.autoFix)
  }, [preset?.id])

  const result = useMemo(
    () => convertAndLintSchema(rawInput, target, autoFix),
    [rawInput, target, autoFix]
  )

  const formattedOutput = useMemo(
    () => JSON.stringify(result.outputSchema, null, 2),
    [result.outputSchema]
  )

  const handleCopy = async () => {
    await navigator.clipboard.writeText(formattedOutput)
    setCopied(true)
    toast.success(`Copied ${TARGETS.find((t) => t.id === target)?.label} schema`)
    setTimeout(() => setCopied(false), 1600)
  }

  const inputLines = rawInput ? rawInput.split(/\r?\n/).length : 0
  const outputLines = formattedOutput ? formattedOutput.split(/\r?\n/).length : 0

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0B0C10] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          {TARGETS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTarget(t.id)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                target === t.id
                  ? 'bg-amber-500 font-bold text-zinc-950 shadow-[0_6px_16px_-4px_rgba(245,158,11,0.65)]'
                  : 'border border-white/10 bg-[#12141B] text-zinc-300 hover:border-amber-500/40 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#12141B] px-3 py-1.5 text-xs text-zinc-200">
            <Wrench className="h-3.5 w-3.5 text-amber-400" />
            <label htmlFor="autofix-schema-switch" className="cursor-pointer select-none">
              Auto-Fix Rejections
            </label>
            <InfoTooltip
              label="About provider schema rules"
              content="OpenAI Strict requires additionalProperties: false and all keys in required (optional fields become [type, null]). Gemini rejects $schema, additionalProperties, default, and const."
            />
            <ToggleSwitch
              id="autofix-schema-switch"
              checked={autoFix}
              onCheckedChange={setAutoFix}
              ariaLabel="Toggle automatic provider schema fixes"
              accent="amber"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setRawInput(
                `export interface CreateTicketArgs {\n  title: string;\n  priority?: 'low' | 'medium' | 'high';\n  tags?: string[];\n}`
              )
              toast.info('Loaded TypeScript interface sample')
            }}
            className="rounded-lg border border-white/10 bg-[#12141B] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-sky-400/40 hover:text-sky-300"
          >
            Try TS Interface
          </button>
          <button
            type="button"
            onClick={() => {
              setRawInput(SAMPLE_SCHEMA_INPUT)
              toast.info('Reset to default JSON Schema')
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#12141B] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-amber-500/40 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
            Reset JSON
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="flex flex-col rounded-xl border border-white/[0.08] bg-[#08090D]">
          <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2.5">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Input (JSON Schema / Sample JSON / TypeScript Interface)
            </span>
            <span className="font-mono text-[11px] text-zinc-500">{inputLines} lines</span>
          </div>
          <textarea
            aria-label="Tool schema input"
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            spellCheck={false}
            className="min-h-[360px] w-full flex-1 resize-none bg-transparent p-4 font-mono text-xs leading-relaxed text-zinc-200 focus:outline-none"
          />
          {result.error && (
            <div className="border-t border-rose-500/35 bg-rose-500/10 px-4 py-2 font-mono text-xs text-rose-300">
              {result.error}
            </div>
          )}
        </div>

        <div className="flex flex-col rounded-xl border border-white/[0.08] bg-[#08090D]">
          <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                {TARGETS.find((t) => t.id === target)?.label} Output
              </span>
              <span className="font-mono text-[10px] text-zinc-500">{outputLines}L</span>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#12141B] px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:border-amber-500/40 hover:text-amber-300"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy JSON'}
            </button>
          </div>
          <pre className="min-h-[360px] flex-1 overflow-auto p-4 font-mono text-xs leading-relaxed text-sky-300/90">
            {formattedOutput}
          </pre>
        </div>
      </div>

      <div className="rounded-xl border border-white/[0.08] bg-[#0B0C10] p-4">
        <h3 className="mb-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Compatibility Audit ({result.issues.length} rule{result.issues.length === 1 ? '' : 's'} triggered)
        </h3>
        {result.issues.length === 0 ? (
          <div className="flex items-center gap-2 text-xs text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            Schema passes all provider checks for {TARGETS.find((t) => t.id === target)?.label}.
          </div>
        ) : (
          <div className="space-y-2">
            {result.issues.map((issue, idx) => (
              <div
                key={`${issue.path}-${idx}`}
                className="flex items-start gap-2.5 rounded-lg border border-amber-500/25 bg-amber-500/[0.05] px-3 py-2 text-xs"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <div>
                  <span className="font-mono font-semibold text-amber-300">{issue.path}</span>
                  <span className="text-zinc-300"> — {issue.message}</span>
                  {autoFix && (
                    <span className="ml-2 rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                      AUTO-FIXED
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
