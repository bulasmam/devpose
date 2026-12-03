import { useEffect, useMemo, useState } from 'react'
import { Check, Copy, Download } from 'lucide-react'
import { toast } from 'sonner'
import { FileDropZone } from '../components/FileDropZone'
import { ToggleSwitch } from '../components/ui/RadixPrimitives'
import {
  RULE_FORMAT_INFO,
  RuleFormat,
  RuleMeta,
  SAMPLE_AGENT_RULES,
  SAMPLE_CURSOR_MDC,
  convertAgentRules,
  parseRuleInput,
} from '../lib/rules'

const TARGET_FORMATS: RuleFormat[] = ['claude', 'cursor-mdc', 'agents', 'windsurf', 'copilot']

export interface RulesPresetPayload {
  id: number
  input: string
  target: RuleFormat
  meta?: Partial<RuleMeta>
}

interface AgentRulesSyncProps {
  preset?: RulesPresetPayload | null
}

export default function AgentRulesSync({ preset }: AgentRulesSyncProps) {
  const [rawInput, setRawInput] = useState(SAMPLE_AGENT_RULES)
  const [target, setTarget] = useState<RuleFormat>('cursor-mdc')
  const [meta, setMeta] = useState<RuleMeta>({
    description: 'TypeScript & React project conventions and test gates',
    globs: 'src/**/*.ts, src/**/*.tsx',
    alwaysApply: true,
  })
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!preset) return
    setRawInput(preset.input)
    setTarget(preset.target)
    if (preset.meta) {
      setMeta((prev) => ({ ...prev, ...preset.meta }))
    }
  }, [preset?.id])

  // Sync YAML frontmatter metadata when user pastes a .mdc file
  const handleInputChange = (nextText: string) => {
    setRawInput(nextText)
    const parsed = parseRuleInput(nextText)
    if (parsed.meta.description || parsed.meta.globs || typeof parsed.meta.alwaysApply === 'boolean') {
      setMeta((prev) => ({
        description: parsed.meta.description ?? prev.description,
        globs: parsed.meta.globs ?? prev.globs,
        alwaysApply:
          typeof parsed.meta.alwaysApply === 'boolean'
            ? parsed.meta.alwaysApply
            : prev.alwaysApply,
      }))
    }
  }

  const result = useMemo(
    () => convertAgentRules(rawInput, target, meta),
    [rawInput, target, meta]
  )

  const handleCopy = async () => {
    if (!result.output) return
    await navigator.clipboard.writeText(result.output)
    setCopied(true)
    toast.success(`copied ${result.filename}`)
    setTimeout(() => setCopied(false), 1400)
  }

  const handleDownload = () => {
    const basename = result.filename.split('/').pop() || 'rules.md'
    const blob = new Blob([result.output], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = basename
    a.click()
    URL.revokeObjectURL(url)
    toast.success(`downloaded ${basename}`)
  }

  return (
    <div className="space-y-4">
      <div className="t-well flex flex-wrap items-center justify-between gap-3 px-4 py-0">
        <div className="flex flex-wrap items-center gap-5">
          {TARGET_FORMATS.map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => setTarget(fmt)}
              className={`border-b-2 py-3 text-xs transition-colors duration-75 [transition-timing-function:steps(1)] ${
                target === fmt
                  ? 'border-[var(--color-accent)] text-[var(--color-ink)]'
                  : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink-2)]'
              }`}
            >
              {RULE_FORMAT_INFO[fmt].label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 py-2">
          <button
            type="button"
            onClick={() => {
              handleInputChange(SAMPLE_CURSOR_MDC)
              setTarget('claude')
              toast.info('loaded cursor .mdc sample')
            }}
            className="t-btn-secondary px-3 py-1 text-xs"
          >
            sample .mdc
          </button>
          <button
            type="button"
            onClick={() => {
              handleInputChange(SAMPLE_AGENT_RULES)
              setTarget('cursor-mdc')
              toast.info('loaded CLAUDE.md sample')
            }}
            className="t-btn-secondary px-3 py-1 text-xs"
          >
            sample CLAUDE.md
          </button>
        </div>
      </div>

      {target === 'cursor-mdc' && (
        <div className="t-well grid grid-cols-1 gap-3 px-4 py-3 md:grid-cols-12 md:items-center">
          <label className="flex flex-col gap-1 text-xs md:col-span-5">
            <span className="text-[11px] text-[var(--color-muted)]">mdc description</span>
            <input
              type="text"
              value={meta.description}
              onChange={(e) => setMeta((p) => ({ ...p, description: e.target.value }))}
              className="border border-[var(--color-rule)] bg-[var(--color-paper)] px-2.5 py-1.5 text-xs text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs md:col-span-5">
            <span className="text-[11px] text-[var(--color-muted)]">mdc globs</span>
            <input
              type="text"
              value={meta.globs}
              onChange={(e) => setMeta((p) => ({ ...p, globs: e.target.value }))}
              className="border border-[var(--color-rule)] bg-[var(--color-paper)] px-2.5 py-1.5 text-xs text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
            />
          </label>
          <div className="flex items-center justify-between gap-2 pt-2 text-xs md:col-span-2 md:justify-end md:pt-4">
            <label htmlFor="mdc-always-apply" className="text-[var(--color-ink-2)]">
              alwaysApply
            </label>
            <ToggleSwitch
              id="mdc-always-apply"
              checked={meta.alwaysApply}
              onCheckedChange={(checked) => setMeta((p) => ({ ...p, alwaysApply: checked }))}
              ariaLabel="Toggle Cursor MDC alwaysApply"
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <FileDropZone
          label="load rules file"
          onFileText={(content) => handleInputChange(content)}
        >
          <div className="t-well flex flex-col">
            <div className="flex items-center justify-between border-b border-[var(--color-rule-2)] px-4 py-2 text-xs text-[var(--color-muted)]">
              <span>stdin · detected {RULE_FORMAT_INFO[result.detectedFormat].label}</span>
              <span>
                ~{result.tokens} tok · {result.lines} lines
              </span>
            </div>
            <textarea
              aria-label="Agent rules Markdown or MDC input"
              value={rawInput}
              onChange={(e) => handleInputChange(e.target.value)}
              spellCheck={false}
              className="min-h-[340px] w-full flex-1 resize-none bg-[var(--color-paper)] p-4 text-xs leading-relaxed text-[var(--color-ink)] focus:outline-none"
            />
          </div>
        </FileDropZone>

        <div className="t-well flex flex-col">
          <div className="flex items-center justify-between border-b border-[var(--color-rule-2)] px-4 py-2 text-xs">
            <span className="text-[var(--color-accent)]">stdout · {result.filename}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownload}
                aria-label="Download target rules file"
                className="inline-flex items-center gap-1 border border-[var(--color-rule)] bg-[var(--color-paper)] px-2.5 py-1 text-xs text-[var(--color-ink-2)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
              >
                <Download className="h-3.5 w-3.5" />
                save
              </button>
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy target rules content"
                className="inline-flex items-center gap-1 border border-[var(--color-rule)] bg-[var(--color-paper)] px-2.5 py-1 text-xs text-[var(--color-ink-2)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? 'ok' : 'copy'}
              </button>
            </div>
          </div>
          <pre className="min-h-[340px] flex-1 overflow-auto bg-[var(--color-paper)] p-4 text-xs leading-relaxed text-[var(--color-ink-2)]">
            {result.output}
          </pre>
        </div>
      </div>

      <div className="t-well">
        <div className="flex items-center justify-between border-b border-[var(--color-rule-2)] px-4 py-2 text-xs text-[var(--color-muted)]">
          <span># rule quality lint ({result.lint.length} check{result.lint.length === 1 ? '' : 's'})</span>
          <span>target: {RULE_FORMAT_INFO[target].badge}</span>
        </div>
        <div className="divide-y divide-[var(--color-rule)] text-xs">
          {result.lint.map((item, idx) => (
            <div key={`${item.rule}-${idx}`} className="flex items-start gap-3 px-4 py-2.5">
              <span
                className={`shrink-0 ${
                  item.severity === 'ok'
                    ? 'text-[var(--color-accent)]'
                    : item.severity === 'warn'
                      ? 'text-[var(--color-ink)]'
                      : 'text-[var(--color-muted)]'
                }`}
              >
                [{item.severity.toUpperCase()}]
              </span>
              <span className="shrink-0 text-[var(--color-muted)]">{item.rule}</span>
              <span className="text-[var(--color-ink-2)]">{item.message}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
