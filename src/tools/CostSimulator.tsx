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
      label: 'Turns / agent session',
      min: 1,
      max: 80,
      step: 1,
      display: `${params.turns} turns`,
      tooltip: undefined,
    },
    {
      key: 'prefixTokens' as const,
      label: 'System + MCP tool prefix',
      min: 500,
      max: 40000,
      step: 500,
      display: `${params.prefixTokens.toLocaleString()} tok`,
      tooltip:
        'Static system instructions plus attached MCP tool JSON schemas sent at the start of every turn.',
    },
    {
      key: 'growthPerTurn' as const,
      label: 'Context growth / turn',
      min: 200,
      max: 5000,
      step: 100,
      display: `+${params.growthPerTurn.toLocaleString()} tok`,
      tooltip: undefined,
    },
    {
      key: 'cacheHitRate' as const,
      label: 'Prompt cache hit rate',
      min: 0,
      max: 0.95,
      step: 0.05,
      display: `${Math.round(params.cacheHitRate * 100)}%`,
      tooltip:
        'Fraction of repeated input tokens served from KV prompt cache at 75-95% discount.',
    },
    {
      key: 'thinkingMultiplier' as const,
      label: 'Reasoning / verbosity multiplier',
      min: 1,
      max: 4,
      step: 0.25,
      display: `${params.thinkingMultiplier}x`,
      tooltip:
        'Scales billed output tokens for hidden chain-of-thought reasoning tokens (e.g. 1.5x-3x).',
    },
    {
      key: 'sessionsPerDay' as const,
      label: 'Sessions / day',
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
        <div className="space-y-4 rounded-xl border border-white/[0.08] bg-[#141715] p-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-[#F2F4F3]">
              Model &amp; pricing source
            </h3>
            <button
              type="button"
              onClick={() => void loadLiveCatalog(true)}
              disabled={loadingLive}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0B0B0B] px-2.5 py-1 text-[11px] font-medium text-[#A3ADA7] transition-colors hover:border-[#80FCB0]/50 hover:text-[#80FCB0]"
            >
              <RefreshCw className={`h-3 w-3 ${loadingLive ? 'animate-spin text-[#80FCB0]' : ''}`} />
              {liveStatus === 'live'
                ? `Live OpenRouter (${models.length})`
                : liveStatus === 'error'
                  ? 'Offline fallback'
                  : 'Preset rates'}
            </button>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#7D8680]" />
            <input
              type="text"
              aria-label="Search OpenRouter models"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search OpenRouter models (e.g. ling, deepseek, claude, gpt)..."
              className="w-full rounded-lg border border-white/10 bg-[#0B0B0B] py-2 pl-8 pr-3 text-xs text-[#F2F4F3] placeholder:text-[#7D8680] focus:border-[#80FCB0] focus:outline-none"
            />
          </div>

          <select
            aria-label="Select model"
            value={selectedModel.id}
            onChange={(e) => setSelectedId(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-[#0B0B0B] px-3 py-2 font-mono text-xs text-[#F2F4F3] focus:border-[#80FCB0] focus:outline-none"
          >
            {filteredModels.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} (${m.inputPerM}/${m.outputPerM} per 1M)
              </option>
            ))}
          </select>

          <div className="grid grid-cols-3 gap-2 rounded-lg border border-white/[0.07] bg-[#0B0B0B] p-3 font-mono text-xs tabular-nums">
            <div>
              <div className="text-[10px] text-[#7D8680]">Input / 1M</div>
              <div className="font-semibold text-[#F2F4F3]">${selectedModel.inputPerM}</div>
            </div>
            <div>
              <div className="text-[10px] text-[#7D8680]">Cached / 1M</div>
              <div className="font-semibold text-[#80FCB0]">${selectedModel.cacheReadPerM}</div>
            </div>
            <div>
              <div className="text-[10px] text-[#7D8680]">Output / 1M</div>
              <div className="font-semibold text-[#FFB020]">${selectedModel.outputPerM}</div>
            </div>
          </div>

          <div className="space-y-3.5 pt-1">
            {sliderConfigs.map((s) => (
              <div key={s.key}>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 text-[#A3ADA7]">
                    {s.label}
                    {s.tooltip && <InfoTooltip content={s.tooltip} label={`About ${s.label}`} />}
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-[#F2F4F3]">{s.display}</span>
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
            <div className="rounded-xl border border-white/[0.08] bg-[#141715] p-4">
              <div className="text-xs text-[#A3ADA7]">Cost per session</div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-[#F2F4F3]">
                {fmtUsd(sim.sessionCost)}
              </div>
              <div className="mt-1 font-mono text-[11px] tabular-nums text-[#7D8680]">
                Uncached: {fmtUsd(sim.noCacheSessionCost)}
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-[#141715] p-4">
              <div className="text-xs text-[#A3ADA7]">30-day monthly cost</div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-[#7CE4FF]">
                {fmtUsd(sim.monthlyCost)}
              </div>
              <div className="mt-1 font-mono text-[11px] tabular-nums text-[#7D8680]">
                {params.sessionsPerDay * 30} sessions / mo
              </div>
            </div>
            <div className="rounded-xl border border-[#80FCB0]/30 bg-[#80FCB0]/[0.06] p-4">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#80FCB0]">
                <TrendingDown className="h-3.5 w-3.5" />
                Cache savings
              </div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-[#80FCB0]">
                {sim.savingsPercent.toFixed(1)}%
              </div>
              <div className="mt-1 font-mono text-[11px] tabular-nums text-[#80FCB0]/80">
                {sim.cachedInputTokens.toLocaleString()} cached tok/run
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-[#141715] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#F2F4F3]">
                Cumulative session cost curve
              </span>
              <span className="font-mono text-[11px] text-[#7D8680]">
                Turn 1 warms cache, turns 2–{params.turns} hit {Math.round(params.cacheHitRate * 100)}%
              </span>
            </div>
            <div className="h-52 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={turnSeries} margin={{ top: 8, right: 10, left: -6, bottom: 0 }}>
                  <defs>
                    <linearGradient id="cachedGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#80FCB0" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#80FCB0" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="uncachedGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#FF7A7A" stopOpacity={0.16} />
                      <stop offset="95%" stopColor="#FF7A7A" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis
                    dataKey="turn"
                    stroke="#7D8680"
                    tick={{ fontSize: 11, fill: '#A3ADA7' }}
                    tickFormatter={(v) => `T${v}`}
                  />
                  <YAxis
                    stroke="#7D8680"
                    tick={{ fontSize: 11, fill: '#A3ADA7' }}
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
                        <div className="rounded-xl border border-white/15 bg-[#0B0B0B] px-3 py-2 font-mono text-[11px] shadow-xl">
                          <div className="mb-1 font-semibold text-[#F2F4F3]">
                            Turn {label} ({pt.turnTokens.toLocaleString()} tok)
                          </div>
                          <div className="text-[#80FCB0]">
                            With cache: {fmtUsd(pt.cachedCumulative)}
                          </div>
                          <div className="text-[#FF7A7A]">
                            No cache: {fmtUsd(pt.uncachedCumulative)}
                          </div>
                          <div className="mt-0.5 text-[#FFB020]">
                            Saved: {fmtUsd(Math.max(0, pt.uncachedCumulative - pt.cachedCumulative))}
                          </div>
                        </div>
                      )
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="uncachedCumulative"
                    stroke="#FF7A7A"
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                    fill="url(#uncachedGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="cachedCumulative"
                    stroke="#80FCB0"
                    strokeWidth={2}
                    fill="url(#cachedGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-[#141715] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#F2F4F3]">
                Model comparison <span className="font-normal text-[#7D8680]">(click row to select)</span>
              </h3>
              <div className="flex items-center gap-3 font-mono text-[10px] text-[#A3ADA7]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-sm bg-[#7CE4FF]" /> Uncached
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-sm bg-[#80FCB0]" /> Cached
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-sm bg-[#FFB020]" /> Output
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
                    stroke="#7D8680"
                    tick={{ fontSize: 10, fill: '#A3ADA7' }}
                    tickFormatter={(v: number) => (v < 0.01 ? `$${v.toFixed(3)}` : `$${v.toFixed(2)}`)}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={120}
                    stroke="#7D8680"
                    tick={{ fontSize: 11, fill: '#F2F4F3' }}
                  />
                  <RechartsTooltip
                    cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                    contentStyle={{
                      backgroundColor: '#0B0B0B',
                      border: '1px solid rgba(255,255,255,0.14)',
                      borderRadius: '10px',
                      fontSize: '11px',
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                  />
                  <Bar dataKey="Uncached" stackId="a" fill="#7CE4FF" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="Cached" stackId="a" fill="#80FCB0" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="Output" stackId="a" fill="#FFB020" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[#7D8680]">
                    <th className="pb-2">Model</th>
                    <th className="pb-2 text-right">Session</th>
                    <th className="pb-2 text-right">Monthly</th>
                    <th className="pb-2 text-right">Cache save</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {comparison.map(({ model, res }) => (
                    <tr
                      key={model.id}
                      onClick={() => setSelectedId(model.id)}
                      className={`cursor-pointer transition-colors hover:bg-white/[0.04] ${
                        model.id === selectedModel.id ? 'bg-[#80FCB0]/[0.08]' : ''
                      }`}
                    >
                      <td className="py-2 pr-3 text-[#F2F4F3]">{model.name}</td>
                      <td className="py-2 text-right text-[#F2F4F3]">{fmtUsd(res.sessionCost)}</td>
                      <td className="py-2 text-right text-[#7CE4FF]">{fmtUsd(res.monthlyCost)}</td>
                      <td className="py-2 text-right text-[#80FCB0]">{res.savingsPercent.toFixed(0)}%</td>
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
