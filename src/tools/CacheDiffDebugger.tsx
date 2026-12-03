import { useEffect, useState } from 'react'
import { Check, Link2 } from 'lucide-react'
import { toast } from 'sonner'
import { BpeEncodingId } from '../lib/bpe'
import {
  CacheDiffResult,
  SAMPLE_CACHE_CLEAN_APPEND,
  SAMPLE_CACHE_TIMESTAMP_BREAK,
  SAMPLE_CACHE_TOOL_SHUFFLE,
  analyzeCachePrefixDiff,
} from '../lib/cacheDiff'
import { encodeShareHash } from '../lib/share'

export interface CacheDiffPresetPayload {
  id: number
  turnA: string
  turnB: string
}

interface CacheDiffDebuggerProps {
  preset?: CacheDiffPresetPayload | null
}

export default function CacheDiffDebugger({ preset }: CacheDiffDebuggerProps) {
  const [turnA, setTurnA] = useState(SAMPLE_CACHE_TIMESTAMP_BREAK.turnA)
  const [turnB, setTurnB] = useState(SAMPLE_CACHE_TIMESTAMP_BREAK.turnB)
  const [encoding, setEncoding] = useState<BpeEncodingId>('o200k_base')
  const [diff, setDiff] = useState<CacheDiffResult | null>(null)
  const [copiedLink, setCopiedLink] = useState(false)

  useEffect(() => {
    if (!preset) return
    setTurnA(preset.turnA)
    setTurnB(preset.turnB)
  }, [preset?.id])

  useEffect(() => {
    let cancelled = false
    analyzeCachePrefixDiff(turnA, turnB, encoding).then((res) => {
      if (!cancelled) setDiff(res)
    })
    return () => {
      cancelled = true
    }
  }, [turnA, turnB, encoding])

  const handleShare = async () => {
    const hash = await encodeShareHash({
      v: 2,
      tool: 'diff',
      payload: JSON.stringify({ turnA, turnB }),
      meta: { encoding },
    })
    const url = `${window.location.origin}/cache-diff${hash}`
    window.history.replaceState({}, '', `/cache-diff${hash}`)
    await navigator.clipboard.writeText(url)
    setCopiedLink(true)
    toast.success('copied cache-diff share URL')
    setTimeout(() => setCopiedLink(false), 1500)
  }

  const sonnetWaste = diff?.wastedUsdPer10kTurns.find((w) => w.model.includes('Sonnet'))?.extraUsd ?? 0

  return (
    <div className="space-y-4">
      <div className="t-well flex flex-wrap items-center justify-between gap-3 px-4 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setTurnA(SAMPLE_CACHE_TIMESTAMP_BREAK.turnA)
              setTurnB(SAMPLE_CACHE_TIMESTAMP_BREAK.turnB)
              toast.info('loaded timestamp + UUID prefix break sample')
            }}
            className="t-btn-secondary px-3 py-1 text-xs"
          >
            timestamp break
          </button>
          <button
            type="button"
            onClick={() => {
              setTurnA(SAMPLE_CACHE_TOOL_SHUFFLE.turnA)
              setTurnB(SAMPLE_CACHE_TOOL_SHUFFLE.turnB)
              toast.info('loaded non-deterministic tool order sample')
            }}
            className="t-btn-secondary px-3 py-1 text-xs"
          >
            tool-order break
          </button>
          <button
            type="button"
            onClick={() => {
              setTurnA(SAMPLE_CACHE_CLEAN_APPEND.turnA)
              setTurnB(SAMPLE_CACHE_CLEAN_APPEND.turnB)
              toast.info('loaded clean 100% cache hit sample')
            }}
            className="t-btn-secondary px-3 py-1 text-xs"
          >
            clean 100% append
          </button>
          <button
            type="button"
            onClick={() => {
              setTurnA(turnB)
              setTurnB(turnA)
            }}
            className="t-btn-secondary px-3 py-1 text-xs"
          >
            swap A/B
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setEncoding((e) => (e === 'o200k_base' ? 'cl100k_base' : 'o200k_base'))}
            className="t-btn-secondary px-3 py-1 text-xs"
          >
            bpe: {encoding}
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 border border-[var(--color-rule)] bg-[var(--color-paper)] px-3 py-1 text-xs text-[var(--color-accent)] hover:border-[var(--color-accent)]"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
            {copiedLink ? 'link copied' : 'share url'}
          </button>
        </div>
      </div>

      {/* 4-cell KPI strip */}
      <div className="grid grid-cols-2 divide-y divide-[var(--color-rule)] border border-[var(--color-rule)] bg-[var(--color-paper-2)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-3.5">
          <div className="text-[11px] text-[var(--color-muted)]"># kv prefix hit rate</div>
          <div
            className={`t-figure mt-1 text-xl ${
              (diff?.hitRatePct ?? 100) >= 99 ? 'text-[var(--color-accent)]' : 'text-[var(--color-ink)]'
            }`}
          >
            {diff ? `${diff.hitRatePct}%` : '...'}
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] text-[var(--color-muted)]"># cached / missed tokens</div>
          <div className="t-figure mt-1 text-xl text-[var(--color-ink)]">
            {diff ? `${diff.cachedPrefixTokens} / ${diff.missedTokens}` : '...'}
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] text-[var(--color-muted)]"># exact break point</div>
          <div className="t-figure mt-1 text-sm text-[var(--color-accent)] sm:text-base">
            {diff
              ? diff.breakTokenIndex !== null
                ? `tok #${diff.breakTokenIndex} (L${diff.breakLine}:C${diff.breakColumn})`
                : 'no break (append)'
              : '...'}
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] text-[var(--color-muted)]"># sonnet waste / 10k turns</div>
          <div className="t-figure mt-1 text-xl text-[var(--color-ink)]">
            ${sonnetWaste.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Dual Turn Inputs */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="t-well flex flex-col">
          <div className="flex items-center justify-between border-b border-[var(--color-rule-2)] px-4 py-2 text-xs text-[var(--color-muted)]">
            <span>turn 1 · cached baseline prompt</span>
            <span>{diff ? `${diff.turnATokens} tok` : ''}</span>
          </div>
          <textarea
            aria-label="Turn 1 prompt prefix"
            value={turnA}
            onChange={(e) => setTurnA(e.target.value)}
            spellCheck={false}
            className="min-h-[220px] w-full flex-1 resize-none bg-[var(--color-paper)] p-4 text-xs leading-relaxed text-[var(--color-ink)] focus:outline-none"
          />
        </div>

        <div className="t-well flex flex-col">
          <div className="flex items-center justify-between border-b border-[var(--color-rule-2)] px-4 py-2 text-xs text-[var(--color-muted)]">
            <span>turn 2 · next request prompt</span>
            <span>{diff ? `${diff.turnBTokens} tok` : ''}</span>
          </div>
          <textarea
            aria-label="Turn 2 prompt prefix"
            value={turnB}
            onChange={(e) => setTurnB(e.target.value)}
            spellCheck={false}
            className="min-h-[220px] w-full flex-1 resize-none bg-[var(--color-paper)] p-4 text-xs leading-relaxed text-[var(--color-ink)] focus:outline-none"
          />
        </div>
      </div>

      {/* Visual Token Break & Diagnosis */}
      {diff && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="t-well lg:col-span-7">
            <div className="border-b border-[var(--color-rule-2)] px-4 py-2 text-xs text-[var(--color-muted)]">
              # byte-exact KV prefix boundary ({diff.cachedPrefixTokens} identical tokens reused)
            </div>
            <div className="max-h-[280px] space-y-3 overflow-auto bg-[var(--color-paper)] p-4 text-xs leading-relaxed">
              {diff.cachedPrefixText && (
                <div>
                  <div className="mb-1 text-[11px] text-[var(--color-accent)]">
                    [KV CACHE HIT · {diff.cachedPrefixTokens} tokens]
                  </div>
                  <pre className="whitespace-pre-wrap border border-[var(--color-rule)] bg-[var(--color-accent-wash)] p-3 text-[var(--color-ink)]">
                    {diff.cachedPrefixText}
                  </pre>
                </div>
              )}

              {(diff.divergentAText || diff.divergentBText) && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 text-[11px] text-[var(--color-ink)]">
                      [TURN 1 MISS FROM TOK #{diff.cachedPrefixTokens}]
                    </div>
                    <pre className="whitespace-pre-wrap border border-[var(--color-rule-2)] bg-[var(--color-paper-2)] p-3 text-[var(--color-ink-2)]">
                      {diff.divergentAText || '(end of turn 1)'}
                    </pre>
                  </div>
                  <div>
                    <div className="mb-1 text-[11px] text-[var(--color-accent)]">
                      [TURN 2 DIVERGED / APPENDED]
                    </div>
                    <pre className="whitespace-pre-wrap border border-[var(--color-rule-2)] bg-[var(--color-paper-2)] p-3 text-[var(--color-ink-2)]">
                      {diff.divergentBText || '(end of turn 2)'}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="t-well flex flex-col justify-between lg:col-span-5">
            <div>
              <div className="border-b border-[var(--color-rule-2)] px-4 py-2 text-xs text-[var(--color-muted)]">
                # diagnosis &amp; model waste per 10k turns
              </div>
              <div className="divide-y divide-[var(--color-rule)] text-xs">
                {diff.diagnoses.map((d, idx) => (
                  <div key={idx} className="p-4">
                    <div className="text-[var(--color-accent)]">{d.cause}</div>
                    <p className="mt-1.5 leading-relaxed text-[var(--color-ink-2)]">{d.advice}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-[var(--color-rule-2)] bg-[var(--color-paper-2)] px-4 py-3 text-xs">
              <div className="mb-2 text-[11px] text-[var(--color-muted)]">
                # uncached penalty across 10,000 turns ({diff.missedTokens} invalidated tok/turn)
              </div>
              <div className="space-y-1.5">
                {diff.wastedUsdPer10kTurns.map((row) => (
                  <div key={row.model} className="flex items-center justify-between">
                    <span className="text-[var(--color-ink-2)]">{row.model}</span>
                    <span className="t-figure text-[var(--color-accent)]">${row.extraUsd.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
