import { useEffect, useMemo, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { toast } from 'sonner'
import { InfoTooltip, ToggleSwitch } from '../components/ui/RadixPrimitives'
import { SAMPLE_SCHEMA_INPUT, SchemaTarget, convertAndLintSchema } from '../lib/schema'

const TARGETS: Array<{ id: SchemaTarget; label: string }> = [
  { id: 'openai-strict', label: 'openai-strict' },
  { id: 'anthropic', label: 'anthropic' },
  { id: 'gemini', label: 'gemini' },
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
    toast.success(`copied ${target} schema`)
    setTimeout(() => setCopied(false), 1400)
  }

  const inputLines = rawInput ? rawInput.split(/\r?\n/).length : 0
  const outputLines = formattedOutput ? formattedOutput.split(/\r?\n/).length : 0

  return (
    <div className="space-y-4">
      <div className="t-well flex flex-wrap items-center justify-between gap-3 px-4 py-0">
        <div className="flex flex-wrap items-center gap-5">
          {TARGETS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTarget(t.id)}
              className={`border-b-2 py-3 text-xs transition-colors duration-75 [transition-timing-function:steps(1)] ${
                target === t.id
                  ? 'border-[var(--color-accent)] text-[var(--color-ink)]'
                  : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink-2)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 py-2">
          <div className="flex items-center gap-2 border border-[var(--color-rule)] bg-[var(--color-paper)] px-2.5 py-1 text-xs text-[var(--color-ink-2)]">
            <label htmlFor="autofix-schema-switch" className="cursor-pointer select-none">
              auto-fix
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
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setRawInput(
                `export interface CreateTicketArgs {\n  title: string;\n  priority?: 'low' | 'medium' | 'high';\n  tags?: string[];\n}`
              )
              toast.info('loaded typescript interface sample')
            }}
            className="t-btn-secondary px-3 py-1 text-xs"
          >
            try ts
          </button>
          <button
            type="button"
            onClick={() => {
              setRawInput(SAMPLE_SCHEMA_INPUT)
              toast.info('reset json schema')
            }}
            className="t-btn-secondary px-3 py-1 text-xs"
          >
            reset
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="t-well flex flex-col">
          <div className="flex items-center justify-between border-b border-[var(--color-rule-2)] px-4 py-2 text-xs text-[var(--color-muted)]">
            <span>input · json schema / sample / ts interface</span>
            <span>{inputLines} lines</span>
          </div>
          <textarea
            aria-label="Tool schema input"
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
            <span className="text-[var(--color-muted)]">
              stdout · {target} ({outputLines}L)
            </span>
            <button
              type="button"
              onClick={handleCopy}
              aria-label="Copy output schema"
              className="inline-flex items-center gap-1 border border-[var(--color-rule)] bg-[var(--color-paper)] px-2.5 py-1 text-xs text-[var(--color-ink-2)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[var(--color-accent)]" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'ok' : 'copy'}
            </button>
          </div>
          <pre className="min-h-[360px] flex-1 overflow-auto bg-[var(--color-paper)] p-4 text-xs leading-relaxed text-[var(--color-ink-2)]">
            {formattedOutput}
          </pre>
        </div>
      </div>

      <div className="t-well">
        <div className="border-b border-[var(--color-rule-2)] px-4 py-2 text-xs text-[var(--color-muted)]">
          # compatibility diff ({result.issues.length} rule{result.issues.length === 1 ? '' : 's'} triggered)
        </div>
        {result.issues.length === 0 ? (
          <div className="t-diff-add px-4 py-3 text-xs">
            + passes all schema validation checks for {target}
          </div>
        ) : (
          <div className="divide-y divide-[var(--color-rule)]">
            {result.issues.map((issue, idx) => (
              <div
                key={`${issue.path}-${idx}`}
                className={`flex flex-wrap items-start gap-2 px-4 py-2.5 text-xs ${
                  autoFix ? 't-diff-add' : 't-diff-del'
                }`}
              >
                <span className={autoFix ? 'text-[var(--color-accent)]' : 'text-[var(--color-muted)]'}>
                  {autoFix ? '+' : '-'}
                </span>
                <span className="text-[var(--color-ink)]">{issue.path}</span>
                <span className="text-[var(--color-ink-2)]">— {issue.message}</span>
                {autoFix && (
                  <span className="ml-auto text-[10px] text-[var(--color-accent)]">[auto-fixed]</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
