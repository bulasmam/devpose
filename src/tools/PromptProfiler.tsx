import { useEffect, useMemo, useState } from 'react'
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
import { AlertCircle, Check, CheckCircle2, Copy, Info, RotateCcw, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { InfoTooltip } from '../components/ui/RadixPrimitives'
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
      toast.info('No dynamic timestamp or UUID lines found in top prefix')
      return
    }

    const cleaned = nextLines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd()
    setText(`${cleaned}\n\n<!-- Runtime metadata moved out of static prefix (${removed.length} line(s) stripped) -->`)
    toast.success(`Stripped ${removed.length} cache-busting prefix line(s) — KV cache stability restored`)
  }

  const handleCopy = async () => {
    await navigator.clipboard.writeText(text)
    setCopied(true)
    toast.success('Copied prompt text to clipboard')
    setTimeout(() => setCopied(false), 1600)
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="flex flex-col rounded-2xl border border-white/[0.10] bg-[#050914] lg:col-span-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-2.5">
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
            System Prompt / AGENTS.md / SKILL.md
          </span>
          <div className="flex items-center gap-1.5">
            {hasPrefixCacheBuster && (
              <button
                type="button"
                onClick={handleStripDynamicLines}
                className="dp-cta-emerald inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs"
              >
                <Sparkles className="h-3 w-3" />
                Strip Dynamic Lines
              </button>
            )}
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0D1426] px-2.5 py-1 text-xs font-semibold text-slate-200 transition hover:border-[#00E5A0] hover:text-[#00E5A0]"
            >
              {copied ? <Check className="h-3 w-3 text-[#00E5A0]" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              type="button"
              onClick={() => {
                setText(SAMPLE_SKILL_MD)
                toast.info('Reset prompt to default SKILL.md sample')
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0D1426] px-2.5 py-1 text-xs font-semibold text-slate-300 transition hover:border-white/30 hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          </div>
        </div>
        <textarea
          aria-label="Prompt or SKILL.md editor"
          value={text}
          onChange={(e) => setText(e.target.value)}
          spellCheck={false}
          className="min-h-[480px] w-full flex-1 resize-none bg-transparent p-4 font-mono text-xs leading-relaxed text-slate-200 focus:outline-none"
        />
      </div>

      <div className="space-y-4 lg:col-span-6">
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl border border-white/[0.10] bg-[#070B16] p-3.5">
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Est. Tokens
            </div>
            <div className="mt-1 font-display text-xl font-extrabold tabular-nums text-[#00E5A0]">
              {profile.totalTokens.toLocaleString()}
            </div>
          </div>
          <div className="rounded-2xl border border-white/[0.10] bg-[#070B16] p-3.5">
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Characters
            </div>
            <div className="mt-1 font-display text-xl font-extrabold tabular-nums text-white">
              {profile.totalChars.toLocaleString()}
            </div>
          </div>
          <div className="rounded-2xl border border-white/[0.10] bg-[#070B16] p-3.5">
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Lines
            </div>
            <div className="mt-1 font-display text-xl font-extrabold tabular-nums text-[#60A5FA]">
              {profile.totalLines.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.10] bg-[#070B16] p-4">
          <h3 className="mb-3 font-mono text-xs font-bold uppercase tracking-[0.12em] text-slate-300">
            Context Window Footprint
          </h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {WINDOWS.map((w) => {
              const rawPct = (profile.totalTokens / w.size) * 100
              const pct = rawPct.toFixed(2)
              return (
                <div key={w.label} className="rounded-xl border border-white/[0.08] bg-[#050914] p-2.5">
                  <div className="font-mono text-[11px] text-slate-500">{w.label} window</div>
                  <div className="font-mono text-sm font-bold tabular-nums text-[#00E5A0]">{pct}%</div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#111A2D]">
                    <div
                      style={{ width: `${Math.min(100, Math.max(4, rawPct * 8))}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-[#1D33F2] to-[#00E5A0]"
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.10] bg-[#070B16] p-4">
          <div className="mb-3 flex items-center gap-2">
            <h3 className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-slate-300">
              Prompt Cache Stability Linter
            </h3>
            <InfoTooltip
              label="Why prefix order matters for prompt caching"
              content="LLM providers cache exact byte-for-byte prompt prefixes. Any dynamic timestamp or UUID near line 1 invalidates KV cache reuse for the entire prompt below it."
            />
          </div>
          <div className="space-y-2">
            {profile.findings.map((f, idx) => (
              <div
                key={`${f.rule}-${idx}`}
                className={`flex items-start gap-2.5 rounded-xl border px-3 py-2 text-xs ${
                  f.severity === 'error'
                    ? 'border-rose-500/35 bg-rose-500/10 text-rose-200'
                    : f.severity === 'warn'
                      ? 'border-[#1D33F2]/40 bg-[#1D33F2]/10 text-slate-200'
                      : 'border-[#00E5A0]/30 bg-[#00E5A0]/[0.07] text-emerald-100'
                }`}
              >
                {f.severity === 'error' ? (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                ) : f.severity === 'warn' ? (
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#60A5FA]" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#00E5A0]" />
                )}
                <div>
                  <div className="font-semibold text-white">{f.rule}</div>
                  <div className="mt-0.5 text-slate-300">{f.message}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.10] bg-[#070B16] p-4">
          <h3 className="mb-3 font-mono text-xs font-bold uppercase tracking-[0.12em] text-slate-300">
            Section Token Breakdown
          </h3>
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
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
                  <XAxis
                    type="number"
                    stroke="#64748b"
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={130}
                    stroke="#64748b"
                    tick={{ fontSize: 11, fill: '#e2e8f0' }}
                  />
                  <RechartsTooltip
                    cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null
                      const d = payload[0].payload as {
                        fullTitle: string
                        tokens: number
                        ratio: number
                      }
                      return (
                        <div className="rounded-xl border border-white/15 bg-[#050914]/95 px-3 py-2 font-mono text-[11px] shadow-xl">
                          <div className="font-bold text-white">{d.fullTitle}</div>
                          <div className="mt-0.5 text-[#00E5A0]">
                            {d.tokens} tokens ({d.ratio}%)
                          </div>
                        </div>
                      )
                    }}
                  />
                  <Bar dataKey="tokens" radius={[0, 6, 6, 0]}>
                    {chartData.map((_, idx) => (
                      <Cell key={idx} fill={idx === 0 ? '#00E5A0' : '#1D33F2'} fillOpacity={0.92} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-xs text-slate-500">Paste prompt text to inspect token sections.</p>
          )}
        </div>
      </div>
    </div>
  )
}
