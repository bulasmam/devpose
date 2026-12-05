import { useEffect, useRef, useState } from 'react'
import { renderPhishCard } from '../lib/phishCard'
import { detectLang, localizeEvidence, localizeText, uiStrings, verdictText, type Lang, type PhishEvidence, type PhishVerdict } from '../lib/phishI18n'

type UrlInspection = {
  input: string
  host?: string
  registrableDomain?: string
  valid: boolean
  score: number
  verdict: PhishVerdict
  evidence: PhishEvidence[]
}

type Assessment = {
  score: number
  verdict: PhishVerdict
  summary: string
  evidence: PhishEvidence[]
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

function worstDomain(result: Assessment): string | undefined {
  const worst = [...result.urls].filter((item) => item.score > 0).sort((a, b) => b.score - a.score)[0]
  return worst?.registrableDomain ?? worst?.input
}

function reportText(result: Assessment, lang: Lang): string {
  const t = uiStrings(lang)
  const lines = [
    t.reportTitle,
    `${t.riskScore.replace('# ', '')}: ${result.score}/100`,
    `${t.passiveVerdict.replace('# ', '')}: ${verdictText(result.verdict, lang)}`,
    '',
    localizeText(result.summary, lang),
    '',
    `${t.strongestEvidence.replace('# ', '')}:`,
    ...result.evidence.slice(0, 6).map((item) => `- ${localizeEvidence(item, lang)}`),
  ]
  if (result.urls.length > 0) {
    lines.push('', `${t.inspectedUrls.replace('# ', '')}:`, ...result.urls.slice(0, 5).map((item) => `- ${item.input} (${item.score}/100)`))
  }
  lines.push('', `${t.safeNextSteps.replace('# ', '')}:`, ...result.recommendedActions.map((item) => `- ${localizeText(item, lang)}`), '', t.reportLimitation)
  return lines.join('\n')
}

const SAMPLE_MESSAGE = 'Dear customer, your PayPal account will be suspended within 24 hours. Verify your account immediately and confirm your password: https://paypal-account-security-verify.top/login'

const SAMPLES: Array<{ id: string; label: Record<Lang, string>; sender: string; message: string }> = [
  { id: 'paypal', label: { en: 'paypal email', tr: 'paypal e-posta' }, sender: 'PayPal Security <security@paypal-alerts.example>', message: SAMPLE_MESSAGE },
  {
    id: 'cargo',
    label: { en: 'cargo SMS', tr: 'kargo SMS' },
    sender: 'PTT Kargo',
    message: 'PTT: Kargonuz adres eksikliği nedeniyle teslim edilemedi. Paketinizin iade edilmemesi için 24 saat içinde adresinizi güncelleyin ve 14,90 TL yeniden teslimat ücretini ödeyin: https://ptt-kargo-teslimat.example/odeme',
  },
  {
    id: 'bank',
    label: { en: 'bank SMS', tr: 'banka SMS' },
    sender: 'Ziraat Bankası',
    message: 'Ziraat Bankası: Hesabınız güvenlik nedeniyle bloke edilmiştir. Blokeyi kaldırmak için hemen internet bankacılığı şifrenizi ve SMS doğrulama kodunuzu girin: https://ziraat-hesap-dogrulama.example/giris',
  },
  {
    id: 'edevlet',
    label: { en: 'e-Devlet refund', tr: 'e-Devlet iade' },
    sender: 'e-Devlet',
    message: 'e-Devlet: Adınıza 1.250 TL vergi iadesi tanımlanmıştır. İadenizi almak için son gün bugün, kimlik ve kart bilgilerinizle başvurun: https://edevlet-iade-sorgula.example/basvuru',
  },
  {
    id: 'trendyol',
    label: { en: 'Trendyol gift', tr: 'Trendyol hediye' },
    sender: 'Trendyol',
    message: 'Trendyol: Tebrikler! 5.000 TL değerinde hediye çeki kazandınız. Ödülünüzü 24 saat içinde kart bilgilerinizi girerek alın: https://trendyol-hediye-kampanya.example',
  },
  {
    id: 'whatsapp',
    label: { en: 'WhatsApp “new number”', tr: 'WhatsApp “yeni numaram”' },
    sender: '+90 5xx xxx xx xx',
    message: 'Anne selam, telefonum bozuldu bu yeni numaram, eskisini silebilirsin. Acil bir ödeme yapmam lazım, 4.500 TL’yi şu IBAN’a atar mısın? Akşam geri veririm, kimseye söyleme.',
  },
]

export default function PhishXrayDemo() {
  const [lang, setLang] = useState<Lang>('en')
  const [message, setMessage] = useState('')
  const [sender, setSender] = useState('')
  const [result, setResult] = useState<Assessment | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState('')
  const [canShareFiles, setCanShareFiles] = useState(false)
  const loadedHash = useRef(false)
  const t = uiStrings(lang)

  useEffect(() => {
    setLang(detectLang())
    try {
      const probe = new File([new Uint8Array(1)], 'probe.png', { type: 'image/png' })
      setCanShareFiles(typeof navigator.canShare === 'function' && navigator.canShare({ files: [probe] }))
    } catch {
      setCanShareFiles(false)
    }
  }, [])

  function chooseLang(next: Lang) {
    setLang(next)
    try {
      window.localStorage.setItem('phish-xray-lang', next)
    } catch {
      // Storage can be blocked in private modes; the choice still applies for this visit.
    }
  }

  function flash(kind: string, ms = 1800) {
    setCopied(kind)
    window.setTimeout(() => setCopied(''), ms)
  }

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
    await navigator.clipboard.writeText(reportText(result, lang))
    flash('report')
  }

  async function copyShareLink() {
    if (!message.trim()) return
    if (message.length > 4000) {
      flash('too-long', 2400)
      return
    }
    const url = `${window.location.origin}${window.location.pathname}${encodeSharedInput(message, sender)}`
    await navigator.clipboard.writeText(url)
    flash('share')
  }

  async function exportCard(mode: 'save' | 'share') {
    if (!result) return
    try {
      const blob = await renderPhishCard({ score: result.score, verdict: result.verdict, evidence: result.evidence, domain: worstDomain(result) }, lang)
      const fileName = `phish-xray-${result.score}.png`
      if (mode === 'share') {
        const file = new File([blob], fileName, { type: 'image/png' })
        await navigator.share({ files: [file], text: `${t.cardTitle}: ${result.score}/100 · ${verdictText(result.verdict, lang)} · https://devpose.net/#phish-xray` })
        return
      }
      const href = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = href
      link.download = fileName
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(href), 1000)
      flash('card', 2400)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'card export failed')
    }
  }

  return (
    <div className="border-t border-[var(--color-rule)] bg-[var(--color-paper)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-rule-2)] px-4 py-2.5 text-xs leading-relaxed text-[var(--color-muted)]">
        <span>{t.banner}</span>
        <div role="group" aria-label="Language" className="flex shrink-0 border border-[var(--color-rule)]">
          {(['en', 'tr'] as const).map((code) => (
            <button
              key={code}
              type="button"
              aria-pressed={lang === code}
              onClick={() => chooseLang(code)}
              className={`px-2.5 py-1 text-[11px] uppercase transition-colors duration-75 [transition-timing-function:steps(1)] ${
                lang === code ? 'bg-[var(--color-accent)] text-[var(--color-accent-ink)]' : 'text-[var(--color-muted)] hover:text-[var(--color-accent)]'
              }`}
            >
              {code}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 lg:divide-x lg:divide-[var(--color-rule)]">
        <div className="p-4">
          <input
            aria-label="Visible sender"
            value={sender}
            onChange={(event) => setSender(event.target.value)}
            placeholder={t.senderPlaceholder}
            className="mb-3 w-full border border-[var(--color-rule)] bg-[var(--color-paper-2)] px-3 py-2 text-xs text-[var(--color-ink)] placeholder:text-[var(--color-muted)] focus:outline-none"
          />
          <textarea
            aria-label="Suspicious message"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            spellCheck={false}
            placeholder={t.messagePlaceholder}
            className="min-h-[150px] w-full resize-y border border-[var(--color-rule)] bg-[var(--color-paper-2)] p-3 text-xs leading-relaxed text-[var(--color-ink)] placeholder:text-[var(--color-muted)] focus:outline-none"
          />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void analyze()}
              disabled={!message.trim() || loading}
              className="t-btn-primary px-4 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? t.analyzing : t.analyze}
            </button>
            <button type="button" onClick={copyShareLink} disabled={!message.trim()} className="t-btn-secondary px-3 py-2 text-xs disabled:opacity-50">
              {t.copyShare}
            </button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-[var(--color-muted)]">{t.samples}</span>
            {SAMPLES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                disabled={loading}
                onClick={() => {
                  setMessage(sample.message)
                  setSender(sample.sender)
                  setResult(null)
                  setError('')
                  setCopied('')
                }}
                className="t-btn-secondary px-2.5 py-1.5 text-[11px] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {sample.label[lang]}
              </button>
            ))}
          </div>
          {copied === 'share' && <div className="mt-2 text-[11px] text-[var(--color-accent)]">{t.shareCopied}</div>}
          {copied === 'too-long' && <div className="mt-2 text-[11px] text-[var(--color-accent)]">{t.tooLong}</div>}
          <div className="mt-3 break-words text-[11px] leading-relaxed text-[var(--color-muted)]">{t.disclaimer}</div>
        </div>

        <div className="min-h-[220px] p-4 text-xs">
          {!result && !error && (
            <div className="flex h-full items-center justify-center text-center text-[var(--color-muted)]">{t.empty}</div>
          )}
          {error && <div className="border border-[var(--color-rule)] p-3 text-[var(--color-accent)]">{t.error}: {error}</div>}
          {result && (
            <div className="space-y-4">
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" onClick={() => void exportCard('save')} className="t-btn-primary px-3 py-1.5 text-[11px]">{t.saveCard}</button>
                {canShareFiles && (
                  <button type="button" onClick={() => void exportCard('share')} className="t-btn-secondary px-3 py-1.5 text-[11px]">{t.shareCard}</button>
                )}
                <button type="button" onClick={copyReport} className="t-btn-secondary px-3 py-1.5 text-[11px]">{t.copyReport}</button>
                <button type="button" onClick={copyShareLink} className="t-btn-secondary px-3 py-1.5 text-[11px]">{t.copyShare}</button>
              </div>
              {copied === 'report' && <div className="text-right text-[11px] text-[var(--color-accent)]">{t.reportCopied}</div>}
              {copied === 'card' && <div className="text-right text-[11px] text-[var(--color-accent)]">{t.cardSaved}</div>}
              <div className="grid grid-cols-2 divide-x divide-[var(--color-rule)] border border-[var(--color-rule)]">
                <div className="p-3">
                  <div className="t-figure text-2xl text-[var(--color-accent)]">{result.score}</div>
                  <div className="mt-1 text-[11px] text-[var(--color-muted)]">{t.riskScore}</div>
                </div>
                <div className="p-3">
                  <div className="text-sm text-[var(--color-ink)]">{verdictText(result.verdict, lang)}</div>
                  <div className="mt-1 text-[11px] text-[var(--color-muted)]">{t.passiveVerdict}</div>
                </div>
              </div>
              <p className="leading-relaxed text-[var(--color-ink-2)]">{localizeText(result.summary, lang)}</p>
              <div>
                <div className="mb-2 text-[var(--color-muted)]">{t.strongestEvidence}</div>
                <ul className="space-y-2">
                  {result.evidence.slice(0, 5).map((item) => (
                    <li key={`${item.code}-${item.detail}`} className="border-l-2 border-[var(--color-accent)] pl-3 leading-relaxed text-[var(--color-ink-2)]">
                      {localizeEvidence(item, lang)}
                    </li>
                  ))}
                </ul>
              </div>
              {result.urls.length > 0 && (
                <div>
                  <div className="mb-2 text-[var(--color-muted)]">{t.inspectedUrls}</div>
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
                <div className="mb-2 text-[var(--color-muted)]">{t.safeNextSteps}</div>
                <ul className="list-disc space-y-1.5 pl-5 leading-relaxed text-[var(--color-ink-2)]">
                  {result.recommendedActions.slice(0, 4).map((action) => <li key={action}>{localizeText(action, lang)}</li>)}
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
