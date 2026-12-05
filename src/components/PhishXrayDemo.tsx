import { useEffect, useRef, useState } from 'react'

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



type SharedInput = {
  v: 1
  message: string
  sender?: string
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function base64UrlToBytes(encoded: string): Uint8Array {
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4)
  const binary = atob(padded)
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

function encodeSharedInput(message: string, sender: string): string {
  const snapshot: SharedInput = { v: 1, message, ...(sender.trim() ? { sender: sender.trim() } : {}) }
  return `#phish=p.${bytesToBase64Url(new TextEncoder().encode(JSON.stringify(snapshot)))}`
}

function decodeSharedInput(hash: string): SharedInput | null {
  const clean = hash.startsWith('#') ? hash.slice(1) : hash
  if (!clean.startsWith('phish=p.')) return null
  try {
    const parsed = JSON.parse(new TextDecoder().decode(base64UrlToBytes(clean.slice(8)))) as SharedInput
    if (parsed?.v === 1 && typeof parsed.message === 'string' && parsed.message.length <= 8000) return parsed
  } catch {
    return null
  }
  return null
}

function reportText(result: Assessment): string {
  const lines = [
    'phish-xray passive phishing report',
    `risk score: ${result.score}/100`,
    `verdict: ${verdictLabel(result.verdict)}`,
    '',
    result.summary,
    '',
    'strongest evidence:',
    ...result.evidence.slice(0, 6).map((item) => `- ${item.detail}`),
  ]
  if (result.urls.length > 0) {
    lines.push('', 'inspected urls:', ...result.urls.slice(0, 5).map((item) => `- ${item.input} (${item.score}/100)`))
  }
  lines.push('', 'safe next steps:', ...result.recommendedActions.map((item) => `- ${item}`), '', 'passive limitation: destination pages were not fetched or executed.')
  return lines.join('\n')
}

const SAMPLE_MESSAGE = 'Dear customer, your PayPal account will be suspended within 24 hours. Verify your account immediately and confirm your password: https://paypal-account-security-verify.top/login'
const SAMPLES = [
  { label: 'sample', sender: 'PayPal Security <security@paypal-alerts.example>', message: SAMPLE_MESSAGE },
  { label: 'kargo SMS', sender: 'PTT Kargo', message: 'PTT: Kargonuz adres eksikliği nedeniyle teslim edilemedi. Paketinizin iade edilmemesi için 24 saat içinde adresinizi güncelleyin ve 14,90 TL yeniden teslimat ücretini ödeyin: https://ptt-kargo-teslimat.example/odeme' },
  { label: 'banka SMS', sender: 'Ziraat Bankası', message: 'Ziraat Bankası: Hesabınız güvenlik nedeniyle bloke edilmiştir. Blokeyi kaldırmak için hemen internet bankacılığı şifrenizi ve SMS doğrulama kodunuzu girin: https://ziraat-hesap-dogrulama.example/giris' },
]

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
  const [copied, setCopied] = useState('')
  const loadedHash = useRef(false)

  async function analyze(messageOverride?: string, senderOverride?: string) {
    const messageText = messageOverride ?? message
    const senderText = senderOverride ?? sender
    if (!messageText.trim() || loading) return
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
              message: messageText,
              sender: senderText.trim() || undefined,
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

  useEffect(() => {
    if (loadedHash.current) return
    loadedHash.current = true
    const shared = decodeSharedInput(window.location.hash)
    if (!shared) return
    const sharedSender = shared.sender ?? ''
    setMessage(shared.message)
    setSender(sharedSender)
    document.getElementById('phish-xray')?.scrollIntoView({ block: 'start' })
    void analyze(shared.message, sharedSender)
  }, [])

  async function copyReport() {
    if (!result) return
    await navigator.clipboard.writeText(reportText(result))
    setCopied('report')
    window.setTimeout(() => setCopied(''), 1800)
  }

  async function copyShareLink() {
    if (!message.trim()) return
    if (message.length > 4000) {
      setCopied('too-long')
      window.setTimeout(() => setCopied(''), 2400)
      return
    }
    const url = `${window.location.origin}${window.location.pathname}${encodeSharedInput(message, sender)}`
    await navigator.clipboard.writeText(url)
    setCopied('share')
    window.setTimeout(() => setCopied(''), 1800)
  }

  return (
    <div className="border-t border-[var(--color-rule)] bg-[var(--color-paper)]">
      <div className="border-b border-[var(--color-rule-2)] px-4 py-2.5 text-xs leading-relaxed text-[var(--color-muted)]">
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
              onClick={() => void analyze()}
              disabled={!message.trim() || loading}
              className="t-btn-primary px-4 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? 'analyzing…' : 'analyze passively'}
            </button>
            {SAMPLES.map((sample) => <button
              key={sample.label}
              type="button"
              disabled={loading}
              onClick={() => {
                setMessage(sample.message)
                setSender(sample.sender)
                setResult(null)
                setError('')
                setCopied('')
              }}
              className="t-btn-secondary px-3 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50"
            >
              {sample.label}
            </button>)}
            <button type="button" onClick={copyShareLink} disabled={!message.trim()} className="t-btn-secondary px-3 py-2 text-xs disabled:opacity-50">
              copy share link
            </button>
          </div>
          {copied === 'share' && <div className="mt-2 text-[11px] text-[var(--color-accent)]">share link copied · input stays in the URL fragment</div>}
          {copied === 'too-long' && <div className="mt-2 text-[11px] text-[var(--color-accent)]">message is too long for a practical share link</div>}
          <div className="mt-3 break-words text-[11px] leading-relaxed text-[var(--color-muted)]">
            This demo sends the pasted text to the public connector for analysis. The service is passive and does not log message content, but do not paste secrets or unrelated private data. Share links carry the pasted input in the URL fragment, so only share them when that content is safe to disclose.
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
              <div className="flex justify-end gap-2">
                <button type="button" onClick={copyReport} className="t-btn-secondary px-3 py-1.5 text-[11px]">copy report</button>
                <button type="button" onClick={copyShareLink} className="t-btn-secondary px-3 py-1.5 text-[11px]">copy share link</button>
              </div>
              {copied === 'report' && <div className="text-right text-[11px] text-[var(--color-accent)]">report copied</div>}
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
