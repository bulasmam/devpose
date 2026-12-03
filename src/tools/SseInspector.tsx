import { useEffect, useMemo, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { toast } from 'sonner'
import { FileDropZone } from '../components/FileDropZone'
import {
  SAMPLE_ANTHROPIC_SSE,
  SAMPLE_GEMINI_SSE,
  SAMPLE_OPENAI_SSE,
  inspectSseStream,
} from '../lib/sse'

type InspectorTab = 'text' | 'tools' | 'reasoning' | 'chunks'

export interface SsePresetPayload {
  id: number
  rawStream: string
}

interface SseInspectorProps {
  preset?: SsePresetPayload | null
}

export default function SseInspector({ preset }: SseInspectorProps) {
  const [rawStream, setRawStream] = useState(SAMPLE_OPENAI_SSE)
  const [activeTab, setActiveTab] = useState<InspectorTab>('text')
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  useEffect(() => {
    if (!preset) return
    setRawStream(preset.rawStream)
    setActiveTab('text')
  }, [preset?.id])

  const result = useMemo(() => inspectSseStream(rawStream), [rawStream])

  const copyPayload = async (key: string, value: string, label: string) => {
    if (!value) return
    await navigator.clipboard.writeText(value)
    setCopiedKey(key)
    toast.success(`copied ${label}`)
    setTimeout(() => setCopiedKey(null), 1400)
  }

  const transcriptJson = useMemo(
    () =>
      JSON.stringify(
        {
          provider: result.provider,
          model: result.model,
          finishReason: result.finishReason,
          usage: result.usage,
          text: result.text,
          reasoning: result.reasoning || undefined,
          toolCalls: result.toolCalls.map((tc) => ({
            id: tc.id,
            name: tc.name,
            validJson: tc.validJson,
            arguments: tc.validJson ? tc.parsedArgs : tc.rawArgs,
          })),
        },
        null,
        2
      ),
    [result]
  )

  return (
    <div className="space-y-4">
      <div className="t-well flex flex-wrap items-center justify-between gap-3 px-4 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setRawStream(SAMPLE_OPENAI_SSE)
              toast.info('loaded OpenAI tool-call SSE sample')
            }}
            className="t-btn-secondary px-3 py-1 text-xs"
          >
            openai tool-call
          </button>
          <button
            type="button"
            onClick={() => {
              setRawStream(SAMPLE_ANTHROPIC_SSE)
              toast.info('loaded Anthropic thinking + tool SSE sample')
            }}
            className="t-btn-secondary px-3 py-1 text-xs"
          >
            anthropic thinking + tool
          </button>
          <button
            type="button"
            onClick={() => {
              setRawStream(SAMPLE_GEMINI_SSE)
              toast.info('loaded Gemini SSE sample')
            }}
            className="t-btn-secondary px-3 py-1 text-xs"
          >
            gemini sse
          </button>
          <button
            type="button"
            onClick={() => setRawStream('')}
            className="t-btn-secondary px-3 py-1 text-xs"
          >
            clear
          </button>
        </div>

        <button
          type="button"
          onClick={() => copyPayload('transcript', transcriptJson, 'json transcript')}
          className="inline-flex items-center gap-1.5 border border-[var(--color-rule)] bg-[var(--color-paper)] px-3 py-1 text-xs text-[var(--color-ink-2)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
        >
          {copiedKey === 'transcript' ? (
            <Check className="h-3.5 w-3.5 text-[var(--color-accent)]" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          copy json transcript
        </button>
      </div>

      {/* 4-cell KPI strip */}
      <div className="grid grid-cols-2 divide-y divide-[var(--color-rule)] border border-[var(--color-rule)] bg-[var(--color-paper-2)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-3.5">
          <div className="text-[11px] text-[var(--color-muted)]"># provider / model</div>
          <div className="mt-1 truncate text-xs text-[var(--color-accent)]">
            {result.provider} {result.model ? `· ${result.model}` : ''}
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] text-[var(--color-muted)]"># sse chunks</div>
          <div className="t-figure mt-1 text-lg text-[var(--color-ink)]">{result.eventCount}</div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] text-[var(--color-muted)]"># tool calls merged</div>
          <div className="t-figure mt-1 text-lg text-[var(--color-ink)]">
            {result.toolCalls.length}
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] text-[var(--color-muted)]"># usage / stop</div>
          <div className="mt-1 truncate text-xs text-[var(--color-ink-2)]">
            {result.usage.inputTokens ?? '-'} in / {result.usage.outputTokens ?? '-'} out ·{' '}
            {result.finishReason ?? '-'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <FileDropZone
            label="load .log / .txt stream"
            onFileText={(content) => setRawStream(content)}
          >
            <div className="t-well flex flex-col">
              <div className="flex items-center justify-between border-b border-[var(--color-rule-2)] px-4 py-2 text-xs text-[var(--color-muted)]">
                <span>stdin · raw text/event-stream</span>
                <span>{rawStream.split(/\r?\n/).length} lines</span>
              </div>
              <textarea
                aria-label="Raw text/event-stream SSE log"
                value={rawStream}
                onChange={(e) => setRawStream(e.target.value)}
                spellCheck={false}
                placeholder="Paste OpenAI, Anthropic, Gemini, or OpenRouter SSE frames (data: {...})..."
                className="min-h-[360px] w-full flex-1 resize-none bg-[var(--color-paper)] p-4 text-xs leading-relaxed text-[var(--color-ink)] focus:outline-none"
              />
              {result.errors.length > 0 && (
                <div className="border-t border-[var(--color-rule-2)] bg-[var(--color-paper-2)] px-4 py-2 text-xs text-[var(--color-accent)]">
                  ! {result.errors[0]}
                </div>
              )}
            </div>
          </FileDropZone>
        </div>

        <div className="t-well flex flex-col lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-rule-2)] px-4 py-0">
            <div className="flex flex-wrap items-center gap-4">
              {(
                [
                  { id: 'text', label: 'assistant text' },
                  { id: 'tools', label: `tool calls (${result.toolCalls.length})` },
                  { id: 'reasoning', label: 'reasoning' },
                  { id: 'chunks', label: `chunks (${result.events.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`border-b-2 py-2.5 text-xs transition-colors duration-75 [transition-timing-function:steps(1)] ${
                    activeTab === tab.id
                      ? 'border-[var(--color-accent)] text-[var(--color-ink)]'
                      : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink-2)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="min-h-[360px] flex-1 overflow-auto bg-[var(--color-paper)] p-4">
            {activeTab === 'text' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-[var(--color-muted)]">
                  <span># reassembled assistant text</span>
                  <button
                    type="button"
                    onClick={() => copyPayload('text', result.text, 'assistant text')}
                    className="inline-flex items-center gap-1 border border-[var(--color-rule)] bg-[var(--color-paper-2)] px-2 py-0.5 text-xs text-[var(--color-ink-2)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
                  >
                    {copiedKey === 'text' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copiedKey === 'text' ? 'ok' : 'copy'}
                  </button>
                </div>
                <pre className="whitespace-pre-wrap text-xs leading-relaxed text-[var(--color-ink)]">
                  {result.text || '# no assistant text deltas in stream'}
                </pre>
              </div>
            )}

            {activeTab === 'tools' && (
              <div className="space-y-4">
                {result.toolCalls.length === 0 ? (
                  <p className="text-xs text-[var(--color-muted)]">
                    # no streamed tool_calls / tool_use / functionCall blocks found
                  </p>
                ) : (
                  result.toolCalls.map((tc) => {
                    const pretty = tc.validJson
                      ? JSON.stringify(tc.parsedArgs, null, 2)
                      : tc.rawArgs
                    return (
                      <div key={tc.id} className="border border-[var(--color-rule)] bg-[var(--color-paper-2)]">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-rule)] px-3 py-2 text-xs">
                          <div>
                            <span className="text-[var(--color-accent)]">{tc.name}</span>
                            <span className="ml-2 text-[var(--color-muted)]">[{tc.id}]</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={tc.validJson ? 'text-[var(--color-accent)]' : 'text-[var(--color-ink)]'}>
                              {tc.validJson ? '[valid JSON]' : '[partial / invalid JSON]'}
                            </span>
                            <button
                              type="button"
                              onClick={() => copyPayload(tc.id, pretty, `${tc.name} args`)}
                              className="inline-flex items-center gap-1 border border-[var(--color-rule)] bg-[var(--color-paper)] px-2 py-0.5 text-[11px] text-[var(--color-ink-2)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
                            >
                              {copiedKey === tc.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                              copy args
                            </button>
                          </div>
                        </div>
                        <pre className="overflow-auto p-3 text-xs leading-relaxed text-[var(--color-ink-2)]">
                          {pretty || '{}'}
                        </pre>
                      </div>
                    )
                  })
                )}
              </div>
            )}

            {activeTab === 'reasoning' && (
              <pre className="whitespace-pre-wrap text-xs leading-relaxed text-[var(--color-ink-2)]">
                {result.reasoning || '# no reasoning_content or thinking_delta tokens in stream'}
              </pre>
            )}

            {activeTab === 'chunks' && (
              <div className="divide-y divide-[var(--color-rule)] border border-[var(--color-rule)] text-xs">
                {result.events.length === 0 ? (
                  <div className="p-3 text-[var(--color-muted)]"># no SSE frames parsed</div>
                ) : (
                  result.events.map((ev) => (
                    <div key={ev.index} className="grid grid-cols-12 gap-2 px-3 py-2">
                      <span className="col-span-1 text-[var(--color-muted)]">#{ev.index}</span>
                      <span className="col-span-3 truncate text-[var(--color-ink-2)]">
                        {ev.eventType}
                      </span>
                      <span className="col-span-2 truncate text-[var(--color-accent)]">
                        {ev.deltaType}
                      </span>
                      <span className="col-span-6 truncate text-[var(--color-muted)]">
                        {ev.preview}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
