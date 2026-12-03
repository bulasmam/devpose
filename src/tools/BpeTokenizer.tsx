import { useEffect, useState } from 'react'
import { Check, Copy, Link2 } from 'lucide-react'
import { toast } from 'sonner'
import { FileDropZone } from '../components/FileDropZone'
import {
  BpeAnalysisResult,
  BpeEncodingId,
  BpeTokenSpan,
  SAMPLE_BPE_TEXT,
  analyzeBpeText,
  countExactBpeTokens,
} from '../lib/bpe'
import { encodeShareHash } from '../lib/share'

export interface BpePresetPayload {
  id: number
  text: string
  encoding?: BpeEncodingId
}

interface BpeTokenizerProps {
  preset?: BpePresetPayload | null
}

const BAND_STYLES = [
  'bg-[#132318] border-[#264130]',
  'bg-[#1b3423] border-[#345940]',
  'bg-[#22432c] border-[#427051]',
  'bg-[#172c1e] border-[#2d4e38]',
]

const SAMPLE_JSON_PAYLOAD = `{
  "model": "gpt-4.1",
  "parallel_tool_calls": true,
  "tools": [
    {
      "name": "query_metrics",
      "strict": true,
      "parameters": {
        "cluster": "prod-eu-west-1",
        "windowMinutes": 15,
        "includeCached": true
      }
    }
  ]
}`

function formatTokenGlyph(piece: string): string {
  if (piece === '\n') return '↵'
  return piece.replace(/ /g, '·').replace(/\t/g, '→   ').replace(/\r/g, '␍')
}

export default function BpeTokenizer({ preset }: BpeTokenizerProps) {
  const [text, setText] = useState(SAMPLE_BPE_TEXT)
  const [encoding, setEncoding] = useState<BpeEncodingId>('o200k_base')
  const [viewMode, setViewMode] = useState<'spans' | 'ids'>('spans')
  const [analysis, setAnalysis] = useState<BpeAnalysisResult | null>(null)
  const [altCount, setAltCount] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [hovered, setHovered] = useState<BpeTokenSpan | null>(null)
  const [copiedIds, setCopiedIds] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)

  useEffect(() => {
    if (!preset) return
    setText(preset.text)
    if (preset.encoding) setEncoding(preset.encoding)
  }, [preset?.id])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    const otherEnc: BpeEncodingId = encoding === 'o200k_base' ? 'cl100k_base' : 'o200k_base'

    Promise.all([
      analyzeBpeText(text, encoding, 2400),
      countExactBpeTokens(text, otherEnc),
    ])
      .then(([res, other]) => {
        if (cancelled) return
        setAnalysis(res)
        setAltCount(other)
        setHovered(null)
        setLoading(false)
      })
      .catch(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [text, encoding])

  const altEncoding: BpeEncodingId = encoding === 'o200k_base' ? 'cl100k_base' : 'o200k_base'
  const tokenCount = analysis?.tokenCount ?? 0
  const deltaPct =
    altCount && altCount > 0 ? (((tokenCount - altCount) / altCount) * 100).toFixed(1) : '0.0'

  const handleCopyIds = async () => {
    if (!analysis) return
    await navigator.clipboard.writeText(JSON.stringify(analysis.tokenIds))
    setCopiedIds(true)
    toast.success(`copied ${analysis.tokenIds.length} BPE token IDs`)
    setTimeout(() => setCopiedIds(false), 1400)
  }

  const handleShareUrl = async () => {
    const hash = await encodeShareHash({
      v: 2,
      tool: 'bpe',
      payload: text,
      meta: { encoding },
    })
    const url = `${window.location.origin}/bpe-tokenizer${hash}`
    window.history.replaceState({}, '', `/bpe-tokenizer${hash}`)
    await navigator.clipboard.writeText(url)
    setCopiedLink(true)
    toast.success('copied zero-server share URL (state lives in #fragment)')
    setTimeout(() => setCopiedLink(false), 1600)
  }

  return (
    <div className="space-y-4">
      <div className="t-well flex flex-wrap items-center justify-between gap-3 px-4 py-0">
        <div className="flex flex-wrap items-center gap-5">
          {(['o200k_base', 'cl100k_base'] as const).map((enc) => (
            <button
              key={enc}
              type="button"
              onClick={() => setEncoding(enc)}
              className={`border-b-2 py-3 text-xs transition-colors duration-75 [transition-timing-function:steps(1)] ${
                encoding === enc
                  ? 'border-[var(--color-accent)] text-[var(--color-ink)]'
                  : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink-2)]'
              }`}
            >
              {enc} {enc === 'o200k_base' ? '(GPT-4o / 4.1 / 5)' : '(GPT-4 / legacy)'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 py-2">
          <button
            type="button"
            onClick={() => setText(SAMPLE_BPE_TEXT)}
            className="t-btn-secondary px-3 py-1 text-xs"
          >
            code sample
          </button>
          <button
            type="button"
            onClick={() => setText(SAMPLE_JSON_PAYLOAD)}
            className="t-btn-secondary px-3 py-1 text-xs"
          >
            json sample
          </button>
          <button
            type="button"
            onClick={() => setText('')}
            className="t-btn-secondary px-3 py-1 text-xs"
          >
            clear
          </button>
          <button
            type="button"
            onClick={handleShareUrl}
            className="inline-flex items-center gap-1.5 border border-[var(--color-rule)] bg-[var(--color-paper)] px-3 py-1 text-xs text-[var(--color-accent)] hover:border-[var(--color-accent)]"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
            {copiedLink ? 'link copied' : 'share url'}
          </button>
        </div>
      </div>

      {/* Exact BPE KPI Strip */}
      <div className="grid grid-cols-2 divide-y divide-[var(--color-rule)] border border-[var(--color-rule)] bg-[var(--color-paper-2)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-3.5">
          <div className="text-[11px] text-[var(--color-muted)]"># exact {encoding} tokens</div>
          <div className="t-figure mt-1 text-xl text-[var(--color-accent)]">
            {loading ? '...' : tokenCount.toLocaleString()}
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] text-[var(--color-muted)]"># vs {altEncoding}</div>
          <div className="t-figure mt-1 text-xl text-[var(--color-ink)]">
            {altCount === null ? '...' : `${altCount.toLocaleString()} (${Number(deltaPct) > 0 ? '+' : ''}${deltaPct}%)`}
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] text-[var(--color-muted)]"># chars / token</div>
          <div className="t-figure mt-1 text-xl text-[var(--color-ink)]">
            {analysis ? analysis.charsPerToken : '0'}
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] text-[var(--color-muted)]"># chars / utf-8 bytes</div>
          <div className="t-figure mt-1 text-xl text-[var(--color-ink-2)]">
            {analysis ? `${analysis.charCount} / ${analysis.byteCount}` : '0 / 0'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div>
          <FileDropZone
            label="load prompt or code file"
            onFileText={(content) => setText(content)}
          >
            <div className="t-well flex flex-col">
              <div className="flex items-center justify-between border-b border-[var(--color-rule-2)] px-4 py-2 text-xs text-[var(--color-muted)]">
                <span>stdin · text to tokenize</span>
                <span>{text.split(/\r?\n/).length} lines</span>
              </div>
              <textarea
                aria-label="Text for exact BPE tokenization"
                value={text}
                onChange={(e) => setText(e.target.value)}
                spellCheck={false}
                placeholder="Paste English, Turkish, JSON, code, or prompts to inspect exact BPE boundaries..."
                className="min-h-[360px] w-full flex-1 resize-none bg-[var(--color-paper)] p-4 text-xs leading-relaxed text-[var(--color-ink)] focus:outline-none"
              />
            </div>
          </FileDropZone>
        </div>

        <div className="t-well flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-rule-2)] px-4 py-1.5 text-xs">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setViewMode('spans')}
                className={`border-b-2 py-1 text-xs ${
                  viewMode === 'spans'
                    ? 'border-[var(--color-accent)] text-[var(--color-ink)]'
                    : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink-2)]'
                }`}
              >
                visual spans
              </button>
              <button
                type="button"
                onClick={() => setViewMode('ids')}
                className={`border-b-2 py-1 text-xs ${
                  viewMode === 'ids'
                    ? 'border-[var(--color-accent)] text-[var(--color-ink)]'
                    : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink-2)]'
                }`}
              >
                token IDs
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopyIds}
              className="inline-flex items-center gap-1 border border-[var(--color-rule)] bg-[var(--color-paper)] px-2.5 py-1 text-xs text-[var(--color-ink-2)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
            >
              {copiedIds ? <Check className="h-3.5 w-3.5 text-[var(--color-accent)]" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedIds ? 'ok' : 'copy IDs'}
            </button>
          </div>

          <div className="min-h-[360px] max-h-[430px] flex-1 overflow-auto bg-[var(--color-paper)] p-4">
            {viewMode === 'spans' ? (
              analysis && analysis.tokens.length > 0 ? (
                <div className="flex flex-wrap items-baseline gap-y-1 text-xs leading-relaxed">
                  {analysis.tokens.map((tok) => {
                    const isNewline = tok.text.includes('\n')
                    const band = BAND_STYLES[tok.index % BAND_STYLES.length]
                    const active = hovered?.index === tok.index
                    return (
                      <span key={tok.index} className="contents">
                        <span
                          onMouseEnter={() => setHovered(tok)}
                          onClick={() => setHovered(tok)}
                          title={`#${tok.index} | id: ${tok.id} | ${JSON.stringify(tok.text)}`}
                          className={`inline-block cursor-crosshair border px-0.5 whitespace-pre ${band} ${
                            active
                              ? 'border-[var(--color-accent)] text-[var(--color-accent)]'
                              : 'text-[var(--color-ink)]'
                          }`}
                        >
                          {formatTokenGlyph(tok.text)}
                        </span>
                        {isNewline && <span className="basis-full h-0" />}
                      </span>
                    )
                  })}
                  {analysis.truncatedVisual && (
                    <div className="mt-3 basis-full text-[11px] text-[var(--color-muted)]">
                      # visual span view capped at 2,400 tokens (exact count &amp; IDs include all {analysis.tokenCount.toLocaleString()} tokens)
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-xs text-[var(--color-muted)]">
                  # paste text on the left to inspect exact BPE token slices
                </div>
              )
            ) : (
              <pre className="whitespace-pre-wrap break-all text-xs leading-relaxed text-[var(--color-ink-2)]">
                {analysis ? JSON.stringify(analysis.tokenIds) : '[]'}
              </pre>
            )}
          </div>

          <div className="border-t border-[var(--color-rule-2)] bg-[var(--color-paper-2)] px-4 py-2 text-[11px] text-[var(--color-muted)]">
            {hovered ? (
              <span>
                token <span className="text-[var(--color-accent)]">#{hovered.index}</span> · bpe id{' '}
                <span className="text-[var(--color-ink)]">{hovered.id}</span> · {hovered.bytes} B · raw{' '}
                <span className="text-[var(--color-ink-2)]">{JSON.stringify(hovered.text)}</span>
              </span>
            ) : (
              <span># hover or click any token slice to inspect exact BPE integer ID</span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
