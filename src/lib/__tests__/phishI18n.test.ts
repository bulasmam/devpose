import { describe, expect, it } from 'vitest'
import { localizeEvidence, localizeText, verdictText } from '../phishI18n'

describe('phish-xray Turkish localization', () => {
  it('translates parameterized link evidence and keeps the link prefix', () => {
    const text = localizeEvidence(
      {
        code: 'brand-impersonation',
        severity: 'high',
        weight: 24,
        detail: 'Link evidence: The link references ptt but the real registrable domain is ptt-kargo-teslimat.example, not an official ptt domain.',
      },
      'tr'
    )
    expect(text).toBe('Link kanıtı: Link ptt adını kullanıyor ama gerçek alan adı ptt-kargo-teslimat.example; resmî bir ptt alan adı değil.')
  })

  it('translates sender mismatch and brand claim evidence', () => {
    expect(
      localizeEvidence({ code: 'sender-link-mismatch', severity: 'medium', weight: 10, detail: 'The sender domain paypal-alerts.example does not match the first link domain paypal-account-security-verify.top.' }, 'tr')
    ).toBe('Gönderen alan adı paypal-alerts.example, ilk linkin alan adı paypal-account-security-verify.top ile uyuşmuyor.')
    expect(
      localizeEvidence({ code: 'brand-claim-link-mismatch', severity: 'medium', weight: 10, detail: 'The message names ziraat, but none of its links go to an official ziraat domain.' }, 'tr')
    ).toContain('ziraat adı geçiyor')
  })

  it('falls back to English for unknown codes or unmatched details', () => {
    const unknown = { code: 'future-code', severity: 'low' as const, weight: 1, detail: 'Some new English evidence.' }
    expect(localizeEvidence(unknown, 'tr')).toBe('Some new English evidence.')
    const changed = { code: 'risky-tld', severity: 'low' as const, weight: 5, detail: 'Reworded upstream text.' }
    expect(localizeEvidence(changed, 'tr')).toBe('Reworded upstream text.')
  })

  it('leaves English untouched and translates summaries and verdicts', () => {
    const detail = 'The message uses urgency, account suspension, or unusual-activity pressure.'
    expect(localizeEvidence({ code: 'urgency-pressure', severity: 'medium', weight: 12, detail }, 'en')).toBe(detail)
    expect(localizeText('Do not click embedded links or open attachments.', 'tr')).toBe('Mesajdaki linklere tıklamayın, ekleri açmayın.')
    expect(localizeText('unmapped', 'tr')).toBe('unmapped')
    expect(verdictText('high', 'tr')).toBe('yüksek risk')
  })
})
