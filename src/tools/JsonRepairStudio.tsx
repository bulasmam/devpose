import { useEffect, useMemo, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { toast } from 'sonner'
import { SAMPLE_BROKEN_LLM_JSON } from '../lib/presets'
import { RepairOutputFormat, repairAndConvertJson } from '../lib/repair'

const OUTPUT_FORMATS: Array<{ id: RepairOutputFormat; label: string }> = [
  { id: 'json', label: 'fixed json' },
  { id: 'typescript', label: 'typescript' },
  { id: 'zod', label: 'zod schema' },
  { id: 'pydantic', label: 'pydantic v2' },
]

export interface RepairPresetPayload {
  id: number
  input: string
  outputFormat: RepairOutputFormat
}

interface JsonRepairStudioProps {
  preset?: RepairPresetPayload | null
}

export default function JsonRepairStudio({ preset }: JsonRepairStudioProps) {
  const [rawInput, setRawInput] = useState(SAMPLE_BROKEN_LLM_JSON)
  const [format, setFormat] = useState<RepairOutputFormat>('json')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!preset) return
    setRawInput(preset.input)
    setFormat(preset.outputFormat)
  }, [preset?.id])

  const result = useMemo(() => repairAndConvertJson(rawInput, format), [rawInput, format])

  const handleCopy = async () => {
    if (!result.codeOutput) return
    await navigator.clipboard.writeText(result.codeOutput)
    setCopied(true)
    toast.success(`copied ${format} output`)
    setTimeout(() => setCopied(false), 1400)
  }

  return (
    <div className="space-y-4">
      <div className="t-well flex flex-wrap items-center justify-between gap-3 px-4 py-0">
        <div className="flex flex-wrap items-center gap-5">
          {OUTPUT_FORMATS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFormat(f.id)}
              className={`border-b-2 py-3 text-xs transition-colors duration-75 [transition-timing-function:steps(1)] ${
                format === f.id
                  ? 'border-[var(--color-accent)] text-[var(--color-ink)]'
                  : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink-2)]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 py-2">
          <button
            type="button"
            onClick={() => {
              setRawInput(SAMPLE_BROKEN_LLM_JSON)
              toast.info('reset broken LLM JSON sample')
            }}
            className="t-btn-secondary px-3 py-1 text-xs"
          >
            reset sample
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="t-well flex flex-col">
          <div className="flex items-center justify-between border-b border-[var(--color-rule-2)] px-4 py-2 text-xs text-[var(--color-muted)]">
            <span>stdin · malformed / truncated LLM output</span>
            <span>{rawInput.split(/\r?\n/).length} lines</span>
          </div>
          <textarea
            aria-label="Malformed LLM JSON input"
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            spellCheck={false}
            className="min-h-[360px] w-full flex-1 resize-none bg-[var(--color-paper)] p-4 text-xs leading-relaxed text-[var(--color-ink)] focus:outline-none"
          />
          {result.error && (
            <div className="border-t border-[var(--color-rule-2)] bg-[var(--color-paper-2)] px-4 py-2 text-xs text-[var(--color-accent)]">
              ! {result.error}
            </div>
          )}
        </div>

        <div className="t-well flex flex-col">
          <div className="flex items-center justify-between border-b border-[var(--color-rule-2)] px-4 py-2 text-xs">
            <span className="text-[var(--color-muted)]">stdout · {format}</span>
            <button
              type="button"
              onClick={handleCopy}
              aria-label="Copy repaired output"
              className="inline-flex items-center gap-1 border border-[var(--color-rule)] bg-[var(--color-paper)] px-2.5 py-1 text-xs text-[var(--color-ink-2)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[var(--color-accent)]" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'ok' : 'copy'}
            </button>
          </div>
          <pre className="min-h-[360px] flex-1 overflow-auto bg-[var(--color-paper)] p-4 text-xs leading-relaxed text-[var(--color-ink-2)]">
            {result.codeOutput}
          </pre>
        </div>
      </div>

      <div className="t-well">
        <div className="border-b border-[var(--color-rule-2)] px-4 py-2 text-xs text-[var(--color-muted)]">
          # repair log ({result.repairs.length} fix{result.repairs.length === 1 ? '' : 'es'} applied)
        </div>
        {result.repairs.length === 0 ? (
          <div className="t-diff-add px-4 py-3 text-xs">
            + input was already valid strict JSON (0 mutations needed)
          </div>
        ) : (
          <div className="divide-y divide-[var(--color-rule)]">
            {result.repairs.map((msg, idx) => (
              <div key={idx} className="t-diff-add flex items-center gap-3 px-4 py-2.5 text-xs">
                <span className="text-[var(--color-accent)]">+</span>
                <span>{msg}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
