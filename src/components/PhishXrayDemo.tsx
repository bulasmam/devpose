import { useState } from 'react'

type Evidence = {
  code: string
  severity: 'low' | 'medium' | 'high'
  detail: string
  weight: number
}

type UrlInspection = {
  input: string
  host?: string
  registrableDomain?: string
  valid: boolean
  score: number
  verdict: 'low' | 'suspicious' | 'high'
  evidence: Evidence[]
}

type Assessment = {
  score: number
  verdict: 'low' | 'suspicious' | 'high'
  summary: string
  evidence: Evidence[]
  urls: UrlInspection[]
  recommendedActions: string[]
  limitations: string[]
}

const SAMPLE_MESSAGE = 'Dear customer, your PayPal account will be suspended within 24 hours. Verify your account immediately and confirm your password: https://paypal-account-security-verify.top/login'

function verdictLabel(verdict: Assessment['verdict']): string {
  if (verdict === 'high') return 'high risk'
  if (verdict === 'suspicious') return 'suspicious'
  return 'low signal'
}

export default function PhishXrayDemo() {
  const [message, setMessage] = useState('')
  const [sender, setSender] = useState('')
  const [result, setResult] = useState<Assessment | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function analyze() {
    if (!message.trim() || loading) return
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const response = await fetch('/phish-xray/mcp', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: Date.now(),
          method: 'tools/call',
          params: {
            name: 'analyze_phishing_message',
            arguments: {
              message,
              sender: sender.trim() || undefined,
            },
          },
        }),
      })
      const payload = await response.json()
      if (!response.ok || payload.error) throw new Error(payload.error?.message ?? `connector returned HTTP ${response.status}`)
      if (payload.result?.isError) throw new Error(payload.result.structuredContent?.error ?? 'analysis failed')
      const structured = payload.result?.structuredContent as Assessment | undefined
      if (!structured) throw new Error('connector returned no structured result')
      setResult(structured)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'analysis failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="border-t border-[var(--color-rule)] bg-[var(--color-paper)]">
      <div className="border-b border-[var(--color-rule-2)] px-4 py-2.5 text-xs text-[var(--color-muted)]">
        live browser demo · paste only the suspicious message, never passwords or MFA codes
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 lg:divide-x lg:divide-[var(--color-rule)]">
        <div className="p-4">
          <input
            aria-label="Visible sender"
            value={sender}
            onChange={(event) => setSender(event.target.value)}
            placeholder="sender (optional): PayPal Security <security@example>"
            className="mb-3 w-full border border-[var(--color-rule)] bg-[var(--color-paper-2)] px-3 py-2 text-xs text-[var(--color-ink)] placeholder:text-[var(--color-muted)] focus:outline-none"
          />
          <textarea
            aria-label="Suspicious message"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            spellCheck={false}
            placeholder="paste a suspicious email, SMS, DM or chat message"
            className="min-h-[150px] w-full resize-y border border-[var(--color-rule)] bg-[var(--color-paper-2)] p-3 text-xs leading-relaxed text-[var(--color-ink)] placeholder:text-[var(--color-muted)] focus:outline-none"
          />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={analyze}
              disabled={!message.trim() || loading}
              className="t-btn-primary px-4 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? 'analyzing…' : 'analyze passively'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMessage(SAMPLE_MESSAGE)
                setSender('PayPal Security <security@paypal-alerts.example>')
                setResult(null)
                setError('')
              }}
              className="t-btn-secondary px-3 py-2 text-xs"
            >
              sample
            </button>
          </div>
          <div className="mt-3 text-[11px] leading-relaxed text-[var(--color-muted)]">
            This demo sends the pasted text to the public connector for analysis. The service is passive and does not log message content, but do not paste secrets or unrelated private data.
          </div>
        </div>

        <div className="min-h-[220px] p-4 text-xs">
          {!result && !error && (
            <div className="flex h-full items-center justify-center text-center text-[var(--color-muted)]">
              verdict, evidence and safe next steps appear here
            </div>
          )}
          {error && <div className="border border-[var(--color-rule)] p-3 text-[var(--color-accent)]">error: {error}</div>}
          {result && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 divide-x divide-[var(--color-rule)] border border-[var(--color-rule)]">
                <div className="p-3">
                  <div className="t-figure text-2xl text-[var(--color-accent)]">{result.score}</div>
                  <div className="mt-1 text-[11px] text-[var(--color-muted)]"># risk score</div>
                </div>
                <div className="p-3">
                  <div className="text-sm text-[var(--color-ink)]">{verdictLabel(result.verdict)}</div>
                  <div className="mt-1 text-[11px] text-[var(--color-muted)]"># passive verdict</div>
                </div>
              </div>
              <p className="leading-relaxed text-[var(--color-ink-2)]">{result.summary}</p>
              <div>
                <div className="mb-2 text-[var(--color-muted)]"># strongest evidence</div>
                <ul className="space-y-2">
                  {result.evidence.slice(0, 5).map((item) => (
                    <li key={`${item.code}-${item.detail}`} className="border-l-2 border-[var(--color-accent)] pl-3 leading-relaxed text-[var(--color-ink-2)]">
                      {item.detail}
                    </li>
                  ))}
                </ul>
              </div>
              {result.urls.length > 0 && (
                <div>
                  <div className="mb-2 text-[var(--color-muted)]"># inspected urls</div>
                  <div className="space-y-2">
                    {result.urls.slice(0, 4).map((item) => (
                      <div key={item.input} className="flex items-center justify-between gap-3 border border-[var(--color-rule)] px-3 py-2">
                        <span className="truncate text-[var(--color-ink-2)]">{item.registrableDomain ?? item.input}</span>
                        <span className="shrink-0 text-[var(--color-accent)]">{item.score}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <div className="mb-2 text-[var(--color-muted)]"># safe next steps</div>
                <ul className="list-disc space-y-1.5 pl-5 leading-relaxed text-[var(--color-ink-2)]">
                  {result.recommendedActions.slice(0, 4).map((action) => <li key={action}>{action}</li>)}
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
