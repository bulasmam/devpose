import { useEffect, useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { RefreshCw, Search, TrendingDown } from 'lucide-react'
import { toast } from 'sonner'
import { InfoTooltip, RangeSlider } from '../components/ui/RadixPrimitives'
import {
  FALLBACK_MODELS,
  ModelPrice,
  SimulationParams,
  buildTurnSeries,
  fetchOpenRouterPrices,
  simulateSessionCost,
} from '../lib/pricing'

function fmtUsd(val: number): string {
  if (val === 0) return '$0.00'
  if (val < 0.01) return `$${val.toFixed(4)}`
  return `$${val.toFixed(2)}`
}

export interface CostPresetPayload {
  id: number
  params: Partial<SimulationParams>
}

interface CostSimulatorProps {
  preset?: CostPresetPayload | null
}

const DEFAULT_PARAMS: SimulationParams = {
  turns: 20,
  prefixTokens: 8500,
  growthPerTurn: 1200,
  outputPerTurn: 450,
  thinkingMultiplier: 1.5,
  cacheHitRate: 0.85,
  sessionsPerDay: 15,
}

export default function CostSimulator({ preset }: CostSimulatorProps) {
  const [models, setModels] = useState<ModelPrice[]>(FALLBACK_MODELS)
  const [selectedId, setSelectedId] = useState<string>(FALLBACK_MODELS[0].id)
  const [search, setSearch] = useState('')
  const [loadingLive, setLoadingLive] = useState(false)
  const [liveStatus, setLiveStatus] = useState<'preset' | 'live' | 'error'>('preset')
  const [params, setParams] = useState<SimulationParams>(DEFAULT_PARAMS)

  useEffect(() => {
    if (!preset) return
    setParams((prev) => ({ ...prev, ...preset.params }))
  }, [preset?.id])

  const loadLiveCatalog = async (manual = false) => {
    setLoadingLive(true)
    try {
      const live = await fetchOpenRouterPrices()
      if (live.length > 0) {
        setModels(live)
        setLiveStatus('live')
        if (!live.some((m) => m.id === selectedId)) {
          const ling = live.find((m) => m.id.includes('ling-3.1-flash'))
          setSelectedId((ling ?? live[0]).id)
        }
        if (manual) {
          toast.success(`Synced ${live.length} live models from OpenRouter`)
        }
      }
    } catch {
      setLiveStatus('error')
      if (manual) {
        toast.warning('Could not reach OpenRouter API — using bundled fallback rates')
      }
    } finally {
      setLoadingLive(false)
    }
  }

  useEffect(() => {
    void loadLiveCatalog(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const filteredModels = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = q
      ? models.filter((m) => m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q))
      : models
    return list.slice(0, 60)
  }, [models, search])

  const selectedModel = useMemo(
    () => models.find((m) => m.id === selectedId) ?? models[0],
    [models, selectedId]
  )

  const sim = useMemo(() => simulateSessionCost(selectedModel, params), [selectedModel, params])
  const turnSeries = useMemo(
    () => buildTurnSeries(selectedModel, params),
    [selectedModel, params]
  )

  const comparison = useMemo(() => {
    const benchmarkIds = [
      'inclusionai/ling-3.1-flash',
      'deepseek/deepseek-v4.1-flash',
      'google/gemini-3-flash',
      'anthropic/claude-sonnet-4.6',
      'anthropic/claude-opus-4.6',
    ]
    const picks: ModelPrice[] = []
    for (const bid of benchmarkIds) {
      const found =
        models.find((m) => m.id === bid) ?? FALLBACK_MODELS.find((m) => m.id === bid)
      if (found) picks.push(found)
    }
    return picks.map((m) => ({ model: m, res: simulateSessionCost(m, params) }))
  }, [models, params])

  const barData = useMemo(
    () =>
      comparison.map(({ model, res }) => ({
        name: model.name.replace(/^[^:]+:\s*/, '').slice(0, 22),
        Uncached: +res.uncachedInputCost.toFixed(4),
        Cached: +res.cachedInputCost.toFixed(4),
        Output: +res.outputCost.toFixed(4),
      })),
    [comparison]
  )

  const sliderConfigs = [
    {
      key: 'turns' as const,
      label: 'Turns / Agent Session',
      min: 1,
      max: 80,
      step: 1,
      display: `${params.turns} turns`,
      tooltip: undefined,
    },
    {
      key: 'prefixTokens' as const,
      label: 'System + MCP Tool Prefix',
      min: 500,
      max: 40000,
      step: 500,
      display: `${params.prefixTokens.toLocaleString()} tok`,
      tooltip:
        'Static system instructions plus attached MCP tool JSON schemas sent at the start of every turn.',
    },
    {
      key: 'growthPerTurn' as const,
      label: 'Context Growth / Turn',
      min: 200,
      max: 5000,
      step: 100,
      display: `+${params.growthPerTurn.toLocaleString()} tok`,
      tooltip: undefined,
    },
    {
      key: 'cacheHitRate' as const,
      label: 'Prompt Cache Hit Rate',
      min: 0,
      max: 0.95,
      step: 0.05,
      display: `${Math.round(params.cacheHitRate * 100)}%`,
      tooltip:
        'Fraction of repeated input tokens served from KV prompt cache at 75-95% discount.',
    },
    {
      key: 'thinkingMultiplier' as const,
      label: 'Reasoning / Verbosity Multiplier',
      min: 1,
      max: 4,
      step: 0.25,
      display: `${params.thinkingMultiplier}x`,
      tooltip:
        'Scales billed output tokens for hidden chain-of-thought reasoning tokens (e.g. 1.5x-3x).',
    },
    {
      key: 'sessionsPerDay' as const,
      label: 'Sessions / Day',
      min: 1,
      max: 200,
      step: 1,
      display: `${params.sessionsPerDay}/day`,
      tooltip: undefined,
    },
  ]

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-4 rounded-xl border border-white/[0.08] bg-[#0B0C10] p-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Model &amp; Pricing Source
            </h3>
            <button
              type="button"
              onClick={() => void loadLiveCatalog(true)}
              disabled={loadingLive}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#12141B] px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-amber-500/40 hover:text-amber-300"
            >
              <RefreshCw className={`h-3 w-3 ${loadingLive ? 'animate-spin text-amber-400' : ''}`} />
              {liveStatus === 'live'
                ? `Live OpenRouter (${models.length})`
                : liveStatus === 'error'
                  ? 'Offline Fallback'
                  : 'Preset Rates'}
            </button>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-500" />
            <input
              type="text"
              aria-label="Search OpenRouter models"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search OpenRouter models (e.g. ling, deepseek, claude, gpt)..."
              className="w-full rounded-lg border border-white/10 bg-[#06070A] py-2 pl-8 pr-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-amber-500 focus:outline-none"
            />
          </div>

          <select
            aria-label="Select model"
            value={selectedModel.id}
            onChange={(e) => setSelectedId(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-[#06070A] px-3 py-2 font-mono text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
          >
            {filteredModels.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} (${m.inputPerM}/${m.outputPerM} per 1M)
              </option>
            ))}
          </select>

          <div className="grid grid-cols-3 gap-2 rounded-lg border border-white/[0.06] bg-[#06070A] p-3 font-mono text-xs tabular-nums">
            <div>
              <div className="text-[10px] uppercase text-zinc-500">Input / 1M</div>
              <div className="font-semibold text-white">${selectedModel.inputPerM}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-zinc-500">Cached / 1M</div>
              <div className="font-semibold text-emerald-400">${selectedModel.cacheReadPerM}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-zinc-500">Output / 1M</div>
              <div className="font-semibold text-amber-400">${selectedModel.outputPerM}</div>
            </div>
          </div>

          <div className="space-y-3.5 pt-1">
            {sliderConfigs.map((s) => (
              <div key={s.key}>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 text-zinc-400">
                    {s.label}
                    {s.tooltip && <InfoTooltip content={s.tooltip} label={`About ${s.label}`} />}
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-zinc-100">{s.display}</span>
                </div>
                <RangeSlider
                  value={params[s.key]}
                  min={s.min}
                  max={s.max}
                  step={s.step}
                  ariaLabel={s.label}
                  onValueChange={(val) =>
                    setParams((prev) => ({ ...prev, [s.key]: val }))
                  }
                />
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4 lg:col-span-7">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-white/[0.08] bg-[#0B0C10] p-4">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Cost per Session
              </div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-white">
                {fmtUsd(sim.sessionCost)}
              </div>
              <div className="mt-1 font-mono text-[11px] tabular-nums text-zinc-500">
                Uncached: {fmtUsd(sim.noCacheSessionCost)}
              </div>
            </div>
            <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.05] p-4">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-300/90">
                30-Day Monthly Cost
              </div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-amber-400">
                {fmtUsd(sim.monthlyCost)}
              </div>
              <div className="mt-1 font-mono text-[11px] tabular-nums text-zinc-400">
                {params.sessionsPerDay * 30} sessions / mo
              </div>
            </div>
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4">
              <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                <TrendingDown className="h-3.5 w-3.5" />
                Cache Savings
              </div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-emerald-400">
                {sim.savingsPercent.toFixed(1)}%
              </div>
              <div className="mt-1 font-mono text-[11px] tabular-nums text-emerald-300/75">
                {sim.cachedInputTokens.toLocaleString()} cached tok/run
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-[#0B0C10] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-zinc-300">
                Cumulative Session Cost Curve (Cached vs Uncached)
              </span>
              <span className="font-mono text-[11px] text-zinc-500">
                Turn 1 warms cache · Turns 2–{params.turns} hit {Math.round(params.cacheHitRate * 100)}%
              </span>
            </div>
            <div className="h-52 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={turnSeries} margin={{ top: 8, right: 10, left: -6, bottom: 0 }}>
                  <defs>
                    <linearGradient id="cachedGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="uncachedGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis
                    dataKey="turn"
                    stroke="#71717a"
                    tick={{ fontSize: 11, fill: '#9ca3af' }}
                    tickFormatter={(v) => `T${v}`}
                  />
                  <YAxis
                    stroke="#71717a"
                    tick={{ fontSize: 11, fill: '#9ca3af' }}
                    tickFormatter={(v: number) => (v < 0.01 ? `$${v.toFixed(3)}` : `$${v.toFixed(2)}`)}
                  />
                  <RechartsTooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null
                      const pt = payload[0].payload as {
                        cachedCumulative: number
                        uncachedCumulative: number
                        turnTokens: number
                      }
                      return (
                        <div className="rounded-xl border border-white/15 bg-[#08090D]/95 px-3 py-2 font-mono text-[11px] shadow-xl">
                          <div className="mb-1 font-semibold text-white">
                            Turn {label} ({pt.turnTokens.toLocaleString()} tok)
                          </div>
                          <div className="text-emerald-400">
                            With cache: {fmtUsd(pt.cachedCumulative)}
                          </div>
                          <div className="text-rose-400">
                            No cache: {fmtUsd(pt.uncachedCumulative)}
                          </div>
                          <div className="mt-0.5 text-amber-300">
                            Saved: {fmtUsd(Math.max(0, pt.uncachedCumulative - pt.cachedCumulative))}
                          </div>
                        </div>
                      )
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="uncachedCumulative"
                    stroke="#f43f5e"
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                    fill="url(#uncachedGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="cachedCumulative"
                    stroke="#10b981"
                    strokeWidth={2}
                    fill="url(#cachedGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-[#0B0C10] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-zinc-300">
                Frontier vs Flash Comparison (Click row to switch)
              </h3>
              <div className="flex items-center gap-3 font-mono text-[10px] text-zinc-400">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-sm bg-sky-400" /> Uncached
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-sm bg-emerald-500" /> Cached
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-sm bg-amber-500" /> Output
                </span>
              </div>
            </div>

            <div className="mb-3 h-44 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={barData}
                  layout="vertical"
                  margin={{ top: 2, right: 16, left: 6, bottom: 2 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
                  <XAxis
                    type="number"
                    stroke="#71717a"
                    tick={{ fontSize: 10, fill: '#9ca3af' }}
                    tickFormatter={(v: number) => (v < 0.01 ? `$${v.toFixed(3)}` : `$${v.toFixed(2)}`)}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={120}
                    stroke="#71717a"
                    tick={{ fontSize: 11, fill: '#d4d4d8' }}
                  />
                  <RechartsTooltip
                    cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                    contentStyle={{
                      backgroundColor: '#08090D',
                      border: '1px solid rgba(255,255,255,0.14)',
                      borderRadius: '10px',
                      fontSize: '11px',
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                  />
                  <Bar dataKey="Uncached" stackId="a" fill="#38bdf8" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="Cached" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="Output" stackId="a" fill="#f59e0b" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-white/[0.07] text-zinc-500">
                    <th className="pb-2">Model</th>
                    <th className="pb-2 text-right">Session</th>
                    <th className="pb-2 text-right">Monthly</th>
                    <th className="pb-2 text-right">Cache Save</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {comparison.map(({ model, res }) => (
                    <tr
                      key={model.id}
                      onClick={() => setSelectedId(model.id)}
                      className={`cursor-pointer transition hover:bg-white/[0.04] ${
                        model.id === selectedModel.id ? 'bg-amber-500/[0.08]' : ''
                      }`}
                    >
                      <td className="py-2 pr-3 text-zinc-200">{model.name}</td>
                      <td className="py-2 text-right text-white">{fmtUsd(res.sessionCost)}</td>
                      <td className="py-2 text-right text-amber-400">{fmtUsd(res.monthlyCost)}</td>
                      <td className="py-2 text-right text-emerald-400">{res.savingsPercent.toFixed(0)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
