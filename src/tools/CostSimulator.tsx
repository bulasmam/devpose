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
          toast.success(`synced ${live.length} openrouter models`)
        }
      }
    } catch {
      setLiveStatus('error')
      if (manual) {
        toast.warning('openrouter unreachable — using bundled fallback rates')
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
      label: 'turns / session',
      min: 1,
      max: 80,
      step: 1,
      display: `${params.turns}`,
      tooltip: undefined,
    },
    {
      key: 'prefixTokens' as const,
      label: 'system + mcp prefix',
      min: 500,
      max: 40000,
      step: 500,
      display: `${params.prefixTokens.toLocaleString()} tok`,
      tooltip:
        'Static system instructions plus attached MCP tool JSON schemas sent at the start of every turn.',
    },
    {
      key: 'growthPerTurn' as const,
      label: 'growth / turn',
      min: 200,
      max: 5000,
      step: 100,
      display: `+${params.growthPerTurn.toLocaleString()} tok`,
      tooltip: undefined,
    },
    {
      key: 'cacheHitRate' as const,
      label: 'prompt cache hit',
      min: 0,
      max: 0.95,
      step: 0.05,
      display: `${Math.round(params.cacheHitRate * 100)}%`,
      tooltip:
        'Fraction of repeated input tokens served from KV prompt cache at 75-95% discount.',
    },
    {
      key: 'thinkingMultiplier' as const,
      label: 'reasoning multiplier',
      min: 1,
      max: 4,
      step: 0.25,
      display: `${params.thinkingMultiplier}x`,
      tooltip:
        'Scales billed output tokens for hidden chain-of-thought reasoning tokens (e.g. 1.5x-3x).',
    },
    {
      key: 'sessionsPerDay' as const,
      label: 'sessions / day',
      min: 1,
      max: 200,
      step: 1,
      display: `${params.sessionsPerDay}/d`,
      tooltip: undefined,
    },
  ]

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="t-well space-y-4 p-4 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[var(--color-rule)] pb-2.5 text-xs">
            <span className="text-[var(--color-ink)]">model catalog</span>
            <button
              type="button"
              onClick={() => void loadLiveCatalog(true)}
              disabled={loadingLive}
              className="t-btn-secondary px-2.5 py-1 text-[11px]"
            >
              {loadingLive
                ? 'syncing...'
                : liveStatus === 'live'
                  ? `openrouter (${models.length})`
                  : liveStatus === 'error'
                    ? 'fallback rates'
                    : 'sync live'}
            </button>
          </div>

          <input
            type="text"
            aria-label="Search OpenRouter models"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="filter model (ling, deepseek, claude, gpt)..."
            className="w-full border border-[var(--color-rule)] bg-[var(--color-paper)] px-3 py-2 text-xs text-[var(--color-ink)] placeholder:text-[var(--color-muted)] focus:border-[var(--color-accent)] focus:outline-none"
          />

          <select
            aria-label="Select model"
            value={selectedModel.id}
            onChange={(e) => setSelectedId(e.target.value)}
            className="w-full border border-[var(--color-rule)] bg-[var(--color-paper)] px-3 py-2 text-xs text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
          >
            {filteredModels.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} (${m.inputPerM}/${m.outputPerM} per 1M)
              </option>
            ))}
          </select>

          <div className="grid grid-cols-3 divide-x divide-[var(--color-rule)] border border-[var(--color-rule)] bg-[var(--color-paper)] p-3 text-xs tabular-nums">
            <div className="pr-2">
              <div className="text-[10px] text-[var(--color-muted)]"># input/1m</div>
              <div className="text-[var(--color-ink)]">${selectedModel.inputPerM}</div>
            </div>
            <div className="px-2">
              <div className="text-[10px] text-[var(--color-muted)]"># cache/1m</div>
              <div className="text-[var(--color-accent)]">${selectedModel.cacheReadPerM}</div>
            </div>
            <div className="pl-2">
              <div className="text-[10px] text-[var(--color-muted)]"># output/1m</div>
              <div className="text-[var(--color-ink-2)]">${selectedModel.outputPerM}</div>
            </div>
          </div>

          <div className="space-y-3.5 pt-1">
            {sliderConfigs.map((s) => (
              <div key={s.key}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 text-[var(--color-muted)]">
                    {s.label}
                    {s.tooltip && <InfoTooltip content={s.tooltip} label={`About ${s.label}`} />}
                  </span>
                  <span className="tabular-nums text-[var(--color-ink)]">{s.display}</span>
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
          <div className="t-well grid grid-cols-1 divide-y divide-[var(--color-rule)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="p-4">
              <div className="t-figure text-2xl text-[var(--color-ink)]">
                {fmtUsd(sim.sessionCost)}
              </div>
              <div className="mt-2 text-[11px] text-[var(--color-muted)]">
                # session ({fmtUsd(sim.noCacheSessionCost)} uncached)
              </div>
            </div>
            <div className="p-4">
              <div className="t-figure text-2xl text-[var(--color-ink)]">
                {fmtUsd(sim.monthlyCost)}
              </div>
              <div className="mt-2 text-[11px] text-[var(--color-muted)]">
                # 30-day ({params.sessionsPerDay * 30} runs)
              </div>
            </div>
            <div className="bg-[var(--color-accent-wash)] p-4">
              <div className="t-figure text-2xl text-[var(--color-accent)]">
                {sim.savingsPercent.toFixed(1)}%
              </div>
              <div className="mt-2 text-[11px] text-[var(--color-ink-2)]">
                # cache savings ({sim.cachedInputTokens.toLocaleString()} tok)
              </div>
            </div>
          </div>

          <div className="t-well p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[var(--color-ink)]">cumulative session curve (cached vs uncached)</span>
              <span className="text-[11px] text-[var(--color-muted)]">
                turns 1..{params.turns} @ {Math.round(params.cacheHitRate * 100)}% hit
              </span>
            </div>
            <div className="h-52 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={turnSeries} margin={{ top: 8, right: 10, left: -6, bottom: 0 }}>
                  <defs>
                    <linearGradient id="termCachedGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#9af8ac" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#9af8ac" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(125,227,147,0.12)" />
                  <XAxis
                    dataKey="turn"
                    stroke="#4e9d64"
                    tick={{ fontSize: 10, fill: '#63c27b' }}
                    tickFormatter={(v) => `T${v}`}
                  />
                  <YAxis
                    stroke="#4e9d64"
                    tick={{ fontSize: 10, fill: '#63c27b' }}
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
                        <div className="border border-[var(--color-rule-2)] bg-[var(--color-paper)] px-3 py-2 text-[11px]">
                          <div className="mb-1 text-[var(--color-ink)]">
                            turn {label} ({pt.turnTokens.toLocaleString()} tok)
                          </div>
                          <div className="text-[var(--color-accent)]">
                            + cached: {fmtUsd(pt.cachedCumulative)}
                          </div>
                          <div className="text-[var(--color-muted)]">
                            - uncached: {fmtUsd(pt.uncachedCumulative)}
                          </div>
                        </div>
                      )
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="uncachedCumulative"
                    stroke="#4e9d64"
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                    fill="transparent"
                  />
                  <Area
                    type="monotone"
                    dataKey="cachedCumulative"
                    stroke="#9af8ac"
                    strokeWidth={2}
                    fill="url(#termCachedGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="t-well p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[var(--color-ink)]">benchmark table (click row to select)</span>
              <div className="flex items-center gap-3 text-[10px] text-[var(--color-muted)]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 bg-[#3b7a4e]" /> uncached
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 bg-[#7de393]" /> cached
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 bg-[#d4ffe0]" /> output
                </span>
              </div>
            </div>

            <div className="mb-4 h-44 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={barData}
                  layout="vertical"
                  margin={{ top: 2, right: 16, left: 6, bottom: 2 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(125,227,147,0.1)" horizontal={false} />
                  <XAxis
                    type="number"
                    stroke="#4e9d64"
                    tick={{ fontSize: 10, fill: '#63c27b' }}
                    tickFormatter={(v: number) => (v < 0.01 ? `$${v.toFixed(3)}` : `$${v.toFixed(2)}`)}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={120}
                    stroke="#4e9d64"
                    tick={{ fontSize: 10, fill: '#d4ffe0' }}
                  />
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
                  <Bar dataKey="Uncached" stackId="a" fill="#3b7a4e" />
                  <Bar dataKey="Cached" stackId="a" fill="#7de393" />
                  <Bar dataKey="Output" stackId="a" fill="#d4ffe0" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-[var(--color-rule-2)] text-[var(--color-muted)]">
                    <th className="pb-2 font-normal">model</th>
                    <th className="pb-2 text-right font-normal">session</th>
                    <th className="pb-2 text-right font-normal">monthly</th>
                    <th className="pb-2 text-right font-normal">save</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-rule)]">
                  {comparison.map(({ model, res }) => (
                    <tr
                      key={model.id}
                      onClick={() => setSelectedId(model.id)}
                      className={`cursor-pointer transition-colors duration-75 [transition-timing-function:steps(1)] hover:bg-[var(--color-paper-3)] ${
                        model.id === selectedModel.id ? 'bg-[var(--color-accent-wash)]' : ''
                      }`}
                    >
                      <td className="py-2 pr-3 text-[var(--color-ink)]">{model.name}</td>
                      <td className="py-2 text-right text-[var(--color-ink-2)]">{fmtUsd(res.sessionCost)}</td>
                      <td className="py-2 text-right text-[var(--color-ink)]">{fmtUsd(res.monthlyCost)}</td>
                      <td className="py-2 text-right text-[var(--color-accent)]">{res.savingsPercent.toFixed(0)}%</td>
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
