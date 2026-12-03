import { useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Check, Copy } from 'lucide-react'
import { toast } from 'sonner'
import { InfoTooltip } from '../components/ui/RadixPrimitives'
import { FileDropZone } from '../components/FileDropZone'
import { SAMPLE_SKILL_MD, profilePrompt } from '../lib/prompt'

const WINDOWS = [
  { label: '32K', size: 32_768 },
  { label: '128K', size: 128_000 },
  { label: '200K', size: 200_000 },
  { label: '1M', size: 1_048_576 },
]

export interface PromptPresetPayload {
  id: number
  text: string
}

interface PromptProfilerProps {
  preset?: PromptPresetPayload | null
}

const UUID_LINE_RE = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i
const TIMESTAMP_LINE_RE = /\b20\d{2}-\d{2}-\d{2}[T\s]\d{2}:\d{2}|\{\{\s*(date|time|now|timestamp)\s*\}\}/i

export default function PromptProfiler({ preset }: PromptProfilerProps) {
  const [text, setText] = useState(SAMPLE_SKILL_MD)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!preset) return
    setText(preset.text)
  }, [preset?.id])

  const profile = useMemo(() => profilePrompt(text), [text])

  const hasPrefixCacheBuster = profile.findings.some((f) => f.severity === 'error')

  const chartData = useMemo(
    () =>
      profile.sections.map((s) => ({
        name: s.title.length > 22 ? `${s.title.slice(0, 20)}..` : s.title,
        fullTitle: s.title,
        tokens: s.tokens,
        ratio: +s.ratio.toFixed(1),
      })),
    [profile.sections]
  )

  const handleStripDynamicLines = () => {
    const lines = text.split(/\r?\n/)
    const removed: string[] = []
    const nextLines = lines.filter((line, idx) => {
      if (idx < 25 && (TIMESTAMP_LINE_RE.test(line) || UUID_LINE_RE.test(line))) {
        if (line.trim()) removed.push(line.trim())
        return false
      }
      return true
    })

    if (removed.length === 0) {
      toast.info('no dynamic timestamp or uuid lines found in top prefix')
      return
    }

    const cleaned = nextLines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd()
    setText(`${cleaned}\n\n<!-- Runtime metadata moved out of static prefix (${removed.length} line(s) stripped) -->`)
    toast.success(`stripped ${removed.length} cache-busting prefix line(s)`)
  }

  const handleCopy = async () => {
    await navigator.clipboard.writeText(text)
    setCopied(true)
    toast.success('copied prompt text')
    setTimeout(() => setCopied(false), 1400)
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="lg:col-span-6">
        <FileDropZone
          label="load SKILL.md / AGENTS.md"
          onFileText={(content) => setText(content)}
        >
          <div className="t-well flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-rule-2)] px-4 py-2 text-xs">
              <span className="text-[var(--color-muted)]">stdin · SKILL.md / AGENTS.md</span>
              <div className="flex items-center gap-2">
                {hasPrefixCacheBuster && (
                  <button
                    type="button"
                    onClick={handleStripDynamicLines}
                    className="t-btn-primary px-2.5 py-1 text-xs"
                  >
                    strip dynamic lines
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCopy}
                  aria-label="Copy prompt text"
                  className="inline-flex items-center gap-1 border border-[var(--color-rule)] bg-[var(--color-paper)] px-2.5 py-1 text-xs text-[var(--color-ink-2)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
                >
                  {copied ? <Check className="h-3 w-3 text-[var(--color-accent)]" /> : <Copy className="h-3 w-3" />}
                  {copied ? 'ok' : 'copy'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setText(SAMPLE_SKILL_MD)
                    toast.info('reset SKILL.md sample')
                  }}
                  className="t-btn-secondary px-2.5 py-1 text-xs"
                >
                  reset
                </button>
              </div>
            </div>
            <textarea
              aria-label="Prompt or SKILL.md editor"
              value={text}
              onChange={(e) => setText(e.target.value)}
              spellCheck={false}
              className="min-h-[480px] w-full flex-1 resize-none bg-[var(--color-paper)] p-4 text-xs leading-relaxed text-[var(--color-ink)] focus:outline-none"
            />
          </div>
        </FileDropZone>
      </div>

      <div className="space-y-4 lg:col-span-6">
        <div className="t-well grid grid-cols-3 divide-x divide-[var(--color-rule)]">
          <div className="p-3.5">
            <div className="t-figure text-2xl text-[var(--color-accent)]">
              {profile.totalTokens.toLocaleString()}
            </div>
            <div className="mt-1.5 text-[11px] text-[var(--color-muted)]"># est. tokens</div>
          </div>
          <div className="p-3.5">
            <div className="t-figure text-2xl text-[var(--color-ink)]">
              {profile.totalChars.toLocaleString()}
            </div>
            <div className="mt-1.5 text-[11px] text-[var(--color-muted)]"># characters</div>
          </div>
          <div className="p-3.5">
            <div className="t-figure text-2xl text-[var(--color-ink-2)]">
              {profile.totalLines.toLocaleString()}
            </div>
            <div className="mt-1.5 text-[11px] text-[var(--color-muted)]"># lines</div>
          </div>
        </div>

        <div className="t-well p-4">
          <h3 className="mb-3 text-xs text-[var(--color-ink)]">context window footprint</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {WINDOWS.map((w) => {
              const rawPct = (profile.totalTokens / w.size) * 100
              const pct = rawPct.toFixed(2)
              return (
                <div key={w.label} className="border border-[var(--color-rule)] bg-[var(--color-paper)] p-2.5">
                  <div className="text-[11px] text-[var(--color-muted)]">{w.label}</div>
                  <div className="text-sm tabular-nums text-[var(--color-accent)]">{pct}%</div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden bg-[var(--color-rule)]">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: Math.min(1, Math.max(0.04, (rawPct * 8) / 100)) }}
                      transition={{ type: 'spring', stiffness: 260, damping: 28 }}
                      style={{ transformOrigin: 'left' }}
                      className="h-full w-full bg-[var(--color-accent)]"
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="t-well">
          <div className="flex items-center gap-2 border-b border-[var(--color-rule-2)] px-4 py-2 text-xs text-[var(--color-muted)]">
            <span># kv-cache prefix linter</span>
            <InfoTooltip
              label="Why prefix order matters for prompt caching"
              content="LLM providers cache exact byte-for-byte prompt prefixes. Any dynamic timestamp or UUID near line 1 invalidates KV cache reuse for the entire prompt below it."
            />
          </div>
          <div className="divide-y divide-[var(--color-rule)]">
            {profile.findings.map((f, idx) => (
              <div
                key={`${f.rule}-${idx}`}
                className={`px-4 py-2.5 text-xs ${
                  f.severity === 'error'
                    ? 't-diff-del'
                    : f.severity === 'warn'
                      ? 'text-[var(--color-ink-2)]'
                      : 't-diff-add'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-[var(--color-accent)]">
                    {f.severity === 'error' ? '-' : f.severity === 'warn' ? '~' : '+'}
                  </span>
                  <span className="font-medium text-[var(--color-ink)]">{f.rule}</span>
                </div>
                <div className="mt-1 pl-4 text-[var(--color-muted)]">{f.message}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="t-well p-4">
          <h3 className="mb-3 text-xs text-[var(--color-ink)]">section token breakdown</h3>
          {chartData.length > 0 ? (
            <div
              className="w-full min-w-0"
              style={{ height: `${Math.max(180, chartData.length * 40)}px` }}
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{ top: 4, right: 18, left: 6, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(125,227,147,0.1)" horizontal={false} />
                  <XAxis
                    type="number"
                    stroke="#4e9d64"
                    tick={{ fontSize: 10, fill: '#63c27b' }}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={130}
                    stroke="#4e9d64"
                    tick={{ fontSize: 10, fill: '#d4ffe0' }}
                  />
                  <RechartsTooltip
                    cursor={{ fill: 'rgba(125,227,147,0.06)' }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null
                      const d = payload[0].payload as {
                        fullTitle: string
                        tokens: number
                        ratio: number
                      }
                      return (
                        <div className="border border-[var(--color-rule-2)] bg-[var(--color-paper)] px-3 py-2 text-[11px]">
                          <div className="text-[var(--color-ink)]">{d.fullTitle}</div>
                          <div className="mt-0.5 text-[var(--color-accent)]">
                            {d.tokens} tokens ({d.ratio}%)
                          </div>
                        </div>
                      )
                    }}
                  />
                  <Bar dataKey="tokens">
                    {chartData.map((_, idx) => (
                      <Cell key={idx} fill={idx === 0 ? '#52a869' : '#9af8ac'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-xs text-[var(--color-muted)]"># paste prompt text to inspect sections</p>
          )}
        </div>
      </div>
    </div>
  )
}
