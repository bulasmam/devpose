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
import { Check, Copy } from 'lucide-react'
import { toast } from 'sonner'
import { SAMPLE_TOON_JSON } from '../lib/presets'
import { convertToonAndMeasure, encodeToToon } from '../lib/toon'

export interface ToonPresetPayload {
  id: number
  input: string
  direction: 'json-to-toon' | 'toon-to-json'
}

interface ToonConverterProps {
  preset?: ToonPresetPayload | null
}

const SAMPLE_CATALOG_JSON = `{
  "tools": [
    { "name": "read_file", "latencyMs": 12, "cacheable": true, "costTier": "free" },
    { "name": "rg_search", "latencyMs": 38, "cacheable": true, "costTier": "free" },
    { "name": "run_tests", "latencyMs": 640, "cacheable": false, "costTier": "local" },
    { "name": "browser_shot", "latencyMs": 1120, "cacheable": false, "costTier": "local" }
  ]
}`

export default function ToonConverter({ preset }: ToonConverterProps) {
  const [rawInput, setRawInput] = useState(SAMPLE_TOON_JSON)
  const [direction, setDirection] = useState<'json-to-toon' | 'toon-to-json'>('json-to-toon')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!preset) return
    setRawInput(preset.input)
    setDirection(preset.direction)
  }, [preset?.id])

  const res = useMemo(() => convertToonAndMeasure(rawInput, direction), [rawInput, direction])

  const chartData = useMemo(
    () => [
      { format: 'JSON', tokens: res.jsonTokens, fill: '#4e9d64' },
      { format: 'YAML', tokens: res.yamlTokens, fill: '#63c27b' },
      { format: 'TOON', tokens: res.toonTokens, fill: '#9af8ac' },
    ],
    [res.jsonTokens, res.yamlTokens, res.toonTokens]
  )

  const handleSwapDirection = () => {
    if (res.output && !res.error) {
      setRawInput(res.output)
    }
    const nextDir = direction === 'json-to-toon' ? 'toon-to-json' : 'json-to-toon'
    setDirection(nextDir)
    toast.info(`switched to ${nextDir === 'json-to-toon' ? 'JSON -> TOON' : 'TOON -> JSON'}`)
  }

  const handleCopy = async () => {
    if (!res.output) return
    await navigator.clipboard.writeText(res.output)
    setCopied(true)
    toast.success('copied converted output')
    setTimeout(() => setCopied(false), 1400)
  }

  // Monthly savings estimate across 1M API calls at $3/1M input tokens (Claude Sonnet class)
  const savedTokens = Math.max(0, res.jsonTokens - res.toonTokens)
  const savedUsdPerMillion = (savedTokens * 3).toFixed(2)

  return (
    <div className="space-y-4">
      <div className="t-well flex flex-wrap items-center justify-between gap-3 px-4 py-0">
        <div className="flex flex-wrap items-center gap-5">
          <button
            type="button"
            onClick={() => setDirection('json-to-toon')}
            className={`border-b-2 py-3 text-xs transition-colors duration-75 [transition-timing-function:steps(1)] ${
              direction === 'json-to-toon'
                ? 'border-[var(--color-accent)] text-[var(--color-ink)]'
                : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink-2)]'
            }`}
          >
            json -&gt; toon
          </button>
          <button
            type="button"
            onClick={() => setDirection('toon-to-json')}
            className={`border-b-2 py-3 text-xs transition-colors duration-75 [transition-timing-function:steps(1)] ${
              direction === 'toon-to-json'
                ? 'border-[var(--color-accent)] text-[var(--color-ink)]'
                : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink-2)]'
            }`}
          >
            toon -&gt; json
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 py-2">
          <button
            type="button"
            onClick={handleSwapDirection}
            className="t-btn-secondary px-3 py-1 text-xs"
          >
            swap &lt;-&gt;
          </button>
          <button
            type="button"
            onClick={() => {
              if (direction === 'json-to-toon') {
                setRawInput(SAMPLE_CATALOG_JSON)
              } else {
                setRawInput(encodeToToon(JSON.parse(SAMPLE_CATALOG_JSON)))
              }
              toast.info('loaded tool catalog benchmark')
            }}
            className="t-btn-secondary px-3 py-1 text-xs"
          >
            sample catalog
          </button>
          <button
            type="button"
            onClick={() => {
              setRawInput(
                direction === 'json-to-toon'
                  ? SAMPLE_TOON_JSON
                  : encodeToToon(JSON.parse(SAMPLE_TOON_JSON))
              )
              toast.info('reset sample')
            }}
            className="t-btn-secondary px-3 py-1 text-xs"
          >
            reset
          </button>
        </div>
      </div>

      <div className="t-well grid grid-cols-2 divide-x divide-y divide-[var(--color-rule)] sm:grid-cols-4 sm:divide-y-0">
        <div className="p-4">
          <div className="t-figure text-2xl text-[var(--color-ink-2)]">{res.jsonTokens}</div>
          <div className="mt-1.5 text-[11px] text-[var(--color-muted)]"># json tokens</div>
        </div>
        <div className="p-4">
          <div className="t-figure text-2xl text-[var(--color-accent)]">{res.toonTokens}</div>
          <div className="mt-1.5 text-[11px] text-[var(--color-muted)]"># toon tokens</div>
        </div>
        <div className="bg-[var(--color-accent-wash)] p-4">
          <div className="t-figure text-2xl text-[var(--color-accent)]">
            {res.savingsPct.toFixed(1)}%
          </div>
          <div className="mt-1.5 text-[11px] text-[var(--color-ink-2)]"># token reduction</div>
        </div>
        <div className="p-4">
          <div className="t-figure text-2xl text-[var(--color-ink)]">${savedUsdPerMillion}</div>
          <div className="mt-1.5 text-[11px] text-[var(--color-muted)]"># saved / 1M calls ($3/1M)</div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="t-well flex flex-col lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[var(--color-rule-2)] px-4 py-2 text-xs text-[var(--color-muted)]">
            <span>stdin · {direction === 'json-to-toon' ? 'json' : 'toon'}</span>
            <span>{rawInput.split(/\r?\n/).length} lines</span>
          </div>
          <textarea
            aria-label="TOON or JSON input"
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            spellCheck={false}
            className="min-h-[340px] w-full flex-1 resize-none bg-[var(--color-paper)] p-4 text-xs leading-relaxed text-[var(--color-ink)] focus:outline-none"
          />
          {res.error && (
            <div className="border-t border-[var(--color-rule-2)] bg-[var(--color-paper-2)] px-4 py-2 text-xs text-[var(--color-accent)]">
              ! {res.error}
            </div>
          )}
        </div>

        <div className="t-well flex flex-col lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[var(--color-rule-2)] px-4 py-2 text-xs">
            <span className="text-[var(--color-muted)]">
              stdout · {direction === 'json-to-toon' ? 'toon' : 'json'}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              aria-label="Copy TOON output"
              className="inline-flex items-center gap-1 border border-[var(--color-rule)] bg-[var(--color-paper)] px-2.5 py-1 text-xs text-[var(--color-ink-2)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[var(--color-accent)]" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'ok' : 'copy'}
            </button>
          </div>
          <pre className="min-h-[340px] flex-1 overflow-auto bg-[var(--color-paper)] p-4 text-xs leading-relaxed text-[var(--color-ink-2)]">
            {res.output}
          </pre>
        </div>

        <div className="t-well flex flex-col p-4 lg:col-span-2">
          <div className="mb-3 text-xs text-[var(--color-ink)]">tokens by format</div>
          <div className="h-64 w-full min-w-0 flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(125,227,147,0.1)" vertical={false} />
                <XAxis dataKey="format" stroke="#4e9d64" tick={{ fontSize: 10, fill: '#d4ffe0' }} />
                <YAxis stroke="#4e9d64" tick={{ fontSize: 10, fill: '#63c27b' }} />
                <RechartsTooltip
                  cursor={{ fill: 'rgba(125,227,147,0.06)' }}
                  contentStyle={{
                    backgroundColor: '#0c1610',
                    border: '1px solid #355940',
                    borderRadius: '0px',
                    fontSize: '11px',
                    fontFamily: 'Martian Mono, monospace',
                  }}
                />
                <Bar dataKey="tokens">
                  {chartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  )
}
