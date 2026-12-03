export interface ModelPrice {
  id: string
  name: string
  contextLength: number
  inputPerM: number
  outputPerM: number
  cacheReadPerM: number
  source: 'live' | 'preset'
}

export const FALLBACK_MODELS: ModelPrice[] = [
  {
    id: 'inclusionai/ling-3.1-flash',
    name: 'inclusionAI: Ling 3.1 Flash',
    contextLength: 1_048_576,
    inputPerM: 0.075,
    outputPerM: 0.225,
    cacheReadPerM: 0.015,
    source: 'preset',
  },
  {
    id: 'deepseek/deepseek-v4.1-flash',
    name: 'DeepSeek V4.1 Flash (Gateway Avg)',
    contextLength: 262_144,
    inputPerM: 0.30,
    outputPerM: 1.20,
    cacheReadPerM: 0.008,
    source: 'preset',
  },
  {
    id: 'anthropic/claude-sonnet-4.6',
    name: 'Anthropic: Claude Sonnet 4.6',
    contextLength: 1_000_000,
    inputPerM: 3.00,
    outputPerM: 15.00,
    cacheReadPerM: 0.30,
    source: 'preset',
  },
  {
    id: 'anthropic/claude-opus-4.6',
    name: 'Anthropic: Claude Opus 4.6',
    contextLength: 1_000_000,
    inputPerM: 5.00,
    outputPerM: 25.00,
    cacheReadPerM: 0.50,
    source: 'preset',
  },
  {
    id: 'openai/gpt-5.4-mini',
    name: 'OpenAI: GPT-5.4 Mini',
    contextLength: 400_000,
    inputPerM: 0.40,
    outputPerM: 1.60,
    cacheReadPerM: 0.10,
    source: 'preset',
  },
  {
    id: 'google/gemini-3-flash',
    name: 'Google: Gemini 3 Flash',
    contextLength: 1_048_576,
    inputPerM: 0.15,
    outputPerM: 0.60,
    cacheReadPerM: 0.0375,
    source: 'preset',
  },
  {
    id: 'qwen/qwen3.6-35b-a3b',
    name: 'Qwen: Qwen3.6 35B A3B',
    contextLength: 262_144,
    inputPerM: 0.10,
    outputPerM: 0.40,
    cacheReadPerM: 0.02,
    source: 'preset',
  },
]

interface OpenRouterRawModel {
  id: string
  name?: string
  context_length?: number
  pricing?: {
    prompt?: string
    completion?: string
    input_cache_read?: string
  }
}

export async function fetchOpenRouterPrices(): Promise<ModelPrice[]> {
  const resp = await fetch('https://openrouter.ai/api/v1/models')
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
  const json = (await resp.json()) as { data?: OpenRouterRawModel[] }
  const items = json.data ?? []

  const parsed: ModelPrice[] = []
  for (const m of items) {
    const prompt = Number(m.pricing?.prompt ?? NaN)
    const completion = Number(m.pricing?.completion ?? NaN)
    if (!Number.isFinite(prompt) || !Number.isFinite(completion) || prompt < 0 || completion < 0) continue

    const inputPerM = +(prompt * 1_000_000).toFixed(4)
    const outputPerM = +(completion * 1_000_000).toFixed(4)
    const cacheRaw = Number(m.pricing?.input_cache_read ?? NaN)
    const cacheReadPerM =
      Number.isFinite(cacheRaw) && cacheRaw >= 0
        ? +(cacheRaw * 1_000_000).toFixed(4)
        : +(inputPerM * 0.25).toFixed(4)

    parsed.push({
      id: m.id,
      name: m.name ?? m.id,
      contextLength: m.context_length ?? 128_000,
      inputPerM,
      outputPerM,
      cacheReadPerM,
      source: 'live',
    })
  }

  return parsed.sort((a, b) => a.name.localeCompare(b.name))
}

export interface SimulationParams {
  turns: number
  prefixTokens: number
  growthPerTurn: number
  outputPerTurn: number
  thinkingMultiplier: number
  cacheHitRate: number
  sessionsPerDay: number
}

export interface SimulationResult {
  uncachedInputTokens: number
  cachedInputTokens: number
  outputTokens: number
  uncachedInputCost: number
  cachedInputCost: number
  outputCost: number
  sessionCost: number
  monthlyCost: number
  noCacheSessionCost: number
  savingsPercent: number
}

export interface TurnPoint {
  turn: number
  cachedCumulative: number
  uncachedCumulative: number
  turnTokens: number
}

export function buildTurnSeries(model: ModelPrice, p: SimulationParams): TurnPoint[] {
  const points: TurnPoint[] = []
  let cachedRunning = 0
  let uncachedRunning = 0
  const outputPerTurnTokens = p.outputPerTurn * p.thinkingMultiplier
  const outputTurnCost = (outputPerTurnTokens / 1_000_000) * model.outputPerM

  for (let t = 0; t < p.turns; t++) {
    const turnInput = p.prefixTokens + t * p.growthPerTurn
    const turnUncachedCost = (turnInput / 1_000_000) * model.inputPerM + outputTurnCost

    let turnCachedCost: number
    if (t === 0) {
      turnCachedCost = turnUncachedCost
    } else {
      const hitTokens = Math.round(turnInput * p.cacheHitRate)
      const missTokens = turnInput - hitTokens
      turnCachedCost =
        (missTokens / 1_000_000) * model.inputPerM +
        (hitTokens / 1_000_000) * model.cacheReadPerM +
        outputTurnCost
    }

    cachedRunning += turnCachedCost
    uncachedRunning += turnUncachedCost

    points.push({
      turn: t + 1,
      cachedCumulative: +cachedRunning.toFixed(5),
      uncachedCumulative: +uncachedRunning.toFixed(5),
      turnTokens: Math.round(turnInput + outputPerTurnTokens),
    })
  }

  return points
}

export function simulateSessionCost(model: ModelPrice, p: SimulationParams): SimulationResult {
  let totalInput = 0
  let uncached = 0
  let cached = 0

  for (let t = 0; t < p.turns; t++) {
    const turnInput = p.prefixTokens + t * p.growthPerTurn
    totalInput += turnInput
    if (t === 0) {
      // First turn warms the prefix cache
      uncached += turnInput
    } else {
      const hitTokens = Math.round(turnInput * p.cacheHitRate)
      cached += hitTokens
      uncached += turnInput - hitTokens
    }
  }

  const outputTokens = Math.round(p.turns * p.outputPerTurn * p.thinkingMultiplier)
  const uncachedInputCost = (uncached / 1_000_000) * model.inputPerM
  const cachedInputCost = (cached / 1_000_000) * model.cacheReadPerM
  const outputCost = (outputTokens / 1_000_000) * model.outputPerM
  const sessionCost = uncachedInputCost + cachedInputCost + outputCost

  const noCacheSessionCost =
    (totalInput / 1_000_000) * model.inputPerM + outputCost
  const savingsPercent =
    noCacheSessionCost > 0
      ? Math.max(0, ((noCacheSessionCost - sessionCost) / noCacheSessionCost) * 100)
      : 0

  return {
    uncachedInputTokens: uncached,
    cachedInputTokens: cached,
    outputTokens,
    uncachedInputCost,
    cachedInputCost,
    outputCost,
    sessionCost,
    monthlyCost: sessionCost * p.sessionsPerDay * 30,
    noCacheSessionCost,
    savingsPercent,
  }
}
