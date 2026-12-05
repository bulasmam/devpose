export type Lang = 'en' | 'tr'

export type PhishEvidence = {
  code: string
  severity: 'low' | 'medium' | 'high'
  detail: string
  weight: number
}

export type PhishVerdict = 'low' | 'suspicious' | 'high'

const UI = {
  en: {
    banner: 'live browser demo · paste only the suspicious message, never passwords or MFA codes',
    senderPlaceholder: 'sender (optional): PayPal Security <security@example>',
    messagePlaceholder: 'paste a suspicious email, SMS, DM or chat message',
    analyze: 'analyze passively',
    analyzing: 'analyzing…',
    samples: 'samples:',
    copyShare: 'copy share link',
    copyReport: 'copy report',
    saveCard: 'save card',
    shareCard: 'share card',
    shareCopied: 'share link copied · input stays in the URL fragment',
    tooLong: 'message is too long for a practical share link',
    reportCopied: 'report copied',
    cardSaved: 'card saved · it holds the verdict, never the message text',
    disclaimer:
      'This demo sends the pasted text to the public connector for analysis. The service is passive and does not log message content, but do not paste secrets or unrelated private data. Share links carry the pasted input in the URL fragment, so only share them when that content is safe to disclose.',
    empty: 'verdict, evidence and safe next steps appear here',
    error: 'error',
    riskScore: '# risk score',
    passiveVerdict: '# passive verdict',
    strongestEvidence: '# strongest evidence',
    inspectedUrls: '# inspected urls',
    safeNextSteps: '# safe next steps',
    verdict: { high: 'high risk', suspicious: 'suspicious', low: 'low signal' },
    reportTitle: 'phish-xray passive phishing report',
    reportLimitation: 'passive limitation: destination pages were not fetched or executed.',
    cardTitle: 'passive phishing verdict',
    cardFooter: 'checked without clicking the link · devpose.net/#phish-xray',
  },
  tr: {
    banner: 'canlı tarayıcı demosu · yalnızca şüpheli mesajı yapıştırın, asla şifre veya doğrulama kodu değil',
    senderPlaceholder: 'gönderen (isteğe bağlı): Ziraat Bankası, PTT Kargo, +90 5xx…',
    messagePlaceholder: 'şüpheli e-posta, SMS, WhatsApp veya DM mesajını yapıştırın',
    analyze: 'pasif analiz et',
    analyzing: 'analiz ediliyor…',
    samples: 'örnekler:',
    copyShare: 'paylaşım linkini kopyala',
    copyReport: 'raporu kopyala',
    saveCard: 'kartı kaydet',
    shareCard: 'kartı paylaş',
    shareCopied: 'paylaşım linki kopyalandı · mesaj yalnızca URL parçasında durur',
    tooLong: 'mesaj paylaşım linki için fazla uzun',
    reportCopied: 'rapor kopyalandı',
    cardSaved: 'kart kaydedildi · kartta mesaj metni değil yalnızca sonuç var',
    disclaimer:
      'Bu demo yapıştırdığınız metni analiz için herkese açık connector’a gönderir. Servis pasiftir ve mesaj içeriğini kaydetmez, yine de gizli bilgi veya alakasız özel veri yapıştırmayın. Paylaşım linkleri mesajı URL parçasında taşır; yalnızca içeriği paylaşmak güvenliyse paylaşın.',
    empty: 'karar, kanıtlar ve güvenli adımlar burada görünecek',
    error: 'hata',
    riskScore: '# risk puanı',
    passiveVerdict: '# pasif karar',
    strongestEvidence: '# en güçlü kanıtlar',
    inspectedUrls: '# incelenen linkler',
    safeNextSteps: '# güvenli adımlar',
    verdict: { high: 'yüksek risk', suspicious: 'şüpheli', low: 'zayıf sinyal' },
    reportTitle: 'phish-xray pasif oltalama raporu',
    reportLimitation: 'pasif sınır: hedef sayfalar açılmadı ve çalıştırılmadı.',
    cardTitle: 'pasif oltalama kararı',
    cardFooter: 'linke tıklamadan kontrol edildi · devpose.net/#phish-xray',
  },
} as const

export type UiStrings = (typeof UI)['en']

export function uiStrings(lang: Lang): UiStrings {
  return UI[lang] as UiStrings
}

export function detectLang(): Lang {
  if (typeof window === 'undefined') return 'en'
  const stored = window.localStorage?.getItem('phish-xray-lang')
  if (stored === 'en' || stored === 'tr') return stored
  return (navigator.language || '').toLowerCase().startsWith('tr') ? 'tr' : 'en'
}

type Template = string | [RegExp, (m: RegExpMatchArray) => string]

const EVIDENCE_TR: Record<string, Template> = {
  'urgency-pressure': 'Mesaj aciliyet, hesap askıya alma veya olağandışı işlem baskısı kuruyor.',
  'credential-request': 'Mesaj şifre, doğrulama kodu, kart bilgisi veya kurtarma bilgisi istiyor ya da bunlardan söz ediyor.',
  'lookalike-brand-link': 'Bir link, benzer görünen karakterlerle alakasız bir alan adını bilinen bir marka gibi gösteriyor.',
  'typosquat-brand-link': 'Bir link, bilinen bir marka alan adının yanlış yazılmış kopyasına gidiyor.',
  'brand-named-link': 'Bir link, markanın sahibi olmadığı bir alan adında marka adını kullanıyor.',
  'payment-lure': 'Mesaj ödeme, iade, fatura, kripto veya hediye çeki yemi kullanıyor.',
  'delivery-lure': 'Mesaj bekleyen kargo, gümrük veya yeniden teslimat ücreti hikâyesi anlatıyor; çok yaygın bir SMS dolandırıcılığı kalıbı.',
  'hidden-link-with-lure': 'Baskı veya ödeme hikâyesi, gerçek hedefi gizlenmiş bir linkle birlikte geliyor.',
  'threat-pressure': 'Mesaj tehdit veya son uyarı baskısı kullanıyor.',
  'generic-greeting': 'Mesaj doğrulanmış bir müşteri adı yerine genel bir hitap kullanıyor.',
  'scam-phraseology': 'İfadeler yaygın dolandırıcılık şablonlarına benziyor.',
  'qr-code-lure': 'Mesaj karekod okutmaya yönlendiriyor; karekod hedefi normal link kontrolünden gizleyebilir.',
  'suspicious-attachment-reference': 'Mesaj çalıştırılabilir dosya, kurulum dosyası, arşiv veya disk imajı türünde bir eke işaret ediyor.',
  'new-number-claim': 'Gönderen, tanıdık biri olduğunu ve yeni bir numaradan yazdığını söylüyor.',
  'money-transfer-request': 'Mesaj havale, IBAN’a ödeme veya para gönderilmesini istiyor.',
  'secrecy-request': 'Mesaj isteğin gizli tutulmasını istiyor; bu, başkasına sorup doğrulamanızı engeller.',
  'contact-impersonation-money': '“Yeni numaram” diyen bir tanıdık para istiyor; klasik aile/arkadaş taklidi dolandırıcılığı.',
  'sender-link-mismatch': [
    /sender domain (\S+) does not match the first link domain (\S+?)\.?$/,
    (m) => `Gönderen alan adı ${m[1]}, ilk linkin alan adı ${m[2]} ile uyuşmuyor.`,
  ],
  'sender-brand-mismatch': [
    /references (\S+), but the sender domain is (\S+), not/,
    (m) => `Görünen gönderen ${m[1]} adını kullanıyor ama gönderen alan adı ${m[2]}; resmî bir ${m[1]} alan adı değil.`,
  ],
  'brand-context-mismatch': [
    /presents itself as (\S+),/,
    (m) => `Mesaj kendini ${m[1]} olarak tanıtıyor ama ne gönderen ne de link resmî bir alan adına işaret ediyor.`,
  ],
  'brand-claim-link-mismatch': [
    /names (\S+), but/,
    (m) => `Mesajda ${m[1]} adı geçiyor ama linklerin hiçbiri resmî bir ${m[1]} alan adına gitmiyor.`,
  ],
  'invalid-url': 'URL güvenli şekilde ayrıştırılamadı.',
  'scheme-unspecified': 'Hedef, açık bir HTTPS şeması olmadan çıplak alan adı olarak yazılmış.',
  'not-https': 'Link HTTPS kullanmıyor.',
  'ip-host': 'Link normal bir alan adı yerine ham IP adresi kullanıyor.',
  'url-userinfo': 'URL içine gömülü kullanıcı bilgisi var; klasik bir oltalama gizleme yöntemi.',
  'punycode-host': 'Alan adı punycode kullanıyor; benzer görünen karakterleri gizleyebilir.',
  'unicode-host': 'Alan adında ASCII dışı karakterler var; harf taklidi olabilir.',
  'url-shortener': 'Link kısaltıcı gerçek hedefi gizliyor.',
  'risky-tld': [/The \.(\S+) TLD/, (m) => `.${m[1]} uzantısı ucuz oltalama kampanyalarında sık kötüye kullanılıyor.`],
  'deep-subdomain': 'URL çok sayıda alt alan adı kullanıyor; gerçek alan adını gizlemek için sık kullanılır.',
  'unusual-port': 'URL alışılmadık bir ağ portu kullanıyor.',
  'encoded-path': 'URL yolu veya parametreleri hedefi gizleyebilecek kodlanmış karakterler içeriyor.',
  'trust-keyword-subdomain': 'Alt alan adında güven kelimeleri var; alakasız bir alan adını resmî gösterebilir.',
  'long-tokenized-url': 'URL uzun bir token parametresi taşıyor; beklenen bir kanaldan gelip gelmediğini doğrulayın.',
  'nested-redirect-url': 'URL başka bir hedefi yönlendirme parametresine gömüyor; nereye düşeceğinizi gizliyor.',
  'executable-download': 'Link doğrudan çalıştırılabilir veya kurulum dosyasına gidiyor.',
  'archive-download': 'Link doğrudan arşiv veya disk imajına gidiyor; yaygın bir zararlı yazılım dağıtım şekli.',
  'brand-lookalike-domain': [
    /uses (\S+), which visually resembles (\S+) but belongs to (\S+?)\.?$/,
    (m) => `Alan adı ${m[1]} kullanıyor; ${m[2]} markasına benziyor ama aslında ${m[3]} adresine ait.`,
  ],
  'brand-typosquat-domain': [
    /uses (\S+), which visually resembles (\S+) but belongs to (\S+?)\.?$/,
    (m) => `Alan adı ${m[1]} kullanıyor; ${m[2]} markasına benziyor ama aslında ${m[3]} adresine ait.`,
  ],
  'brand-impersonation': [
    /references (\S+) but the real registrable domain is (\S+), not/,
    (m) => `Link ${m[1]} adını kullanıyor ama gerçek alan adı ${m[2]}; resmî bir ${m[1]} alan adı değil.`,
  ],
}

const LINK_PREFIX = 'Link evidence: '

export function localizeEvidence(item: PhishEvidence, lang: Lang): string {
  if (lang === 'en') return item.detail
  const isLink = item.detail.startsWith(LINK_PREFIX)
  const detail = isLink ? item.detail.slice(LINK_PREFIX.length) : item.detail
  const template = EVIDENCE_TR[item.code]
  let translated: string | undefined
  if (typeof template === 'string') translated = template
  else if (template) {
    const match = detail.match(template[0])
    if (match) translated = template[1](match)
  }
  if (!translated) return item.detail
  return isLink ? `Link kanıtı: ${translated}` : translated
}

const TEXT_TR: Record<string, string> = {
  'High phishing risk: do not click links, reply, or enter credentials. Verify independently through an official app or typed domain.':
    'Yüksek oltalama riski: linklere tıklamayın, cevap vermeyin, bilgi girmeyin. Resmî uygulama veya elle yazdığınız adres üzerinden kendiniz doğrulayın.',
  'Suspicious message: treat links and requests cautiously and verify through an independent trusted channel.':
    'Şüpheli mesaj: linklere ve isteklere temkinli yaklaşın, bağımsız ve güvenilir bir kanaldan doğrulayın.',
  'No strong phishing pattern detected by passive checks, but absence of evidence is not proof of safety.':
    'Pasif kontroller güçlü bir oltalama kalıbı bulmadı; ama kanıt olmaması güvenli olduğunun kanıtı değildir.',
  'If the message is unexpected, still verify through the official app or a typed bookmarked domain.':
    'Mesajı beklemiyorduysanız yine de resmî uygulama veya yer imindeki adres üzerinden doğrulayın.',
  'Do not share MFA codes, recovery phrases, card numbers, or passwords in response to unsolicited messages.':
    'İstenmeden gelen mesajlara doğrulama kodu, kurtarma kelimesi, kart numarası veya şifre vermeyin.',
  'Before sending any money, call the person on the old number you already know or verify face to face.':
    'Para göndermeden önce kişiyi bildiğiniz eski numarasından arayın veya yüz yüze doğrulayın.',
  'Do not click embedded links or open attachments.': 'Mesajdaki linklere tıklamayın, ekleri açmayın.',
  'Open the service only through its official app or a typed/bookmarked domain and check there.':
    'Hizmete yalnızca resmî uygulamadan veya elle yazdığınız/yer imindeki adresten girip orada kontrol edin.',
  'Report the message to the impersonated organization and your email/SMS provider.':
    'Mesajı taklit edilen kuruma ve e-posta/SMS sağlayıcınıza bildirin.',
  'If you already interacted, change the affected password, revoke sessions, enable MFA, and contact the bank/provider when payment data was involved.':
    'Zaten etkileşime girdiyseniz ilgili şifreyi değiştirin, oturumları kapatın, iki adımlı doğrulamayı açın; ödeme bilgisi verdiyseniz hemen bankanızı arayın.',
}

export function localizeText(text: string, lang: Lang): string {
  return lang === 'tr' ? (TEXT_TR[text] ?? text) : text
}

export function verdictText(verdict: PhishVerdict, lang: Lang): string {
  return uiStrings(lang).verdict[verdict]
}
