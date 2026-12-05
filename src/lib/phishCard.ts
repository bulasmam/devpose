import { localizeEvidence, uiStrings, verdictText, type Lang, type PhishEvidence, type PhishVerdict } from './phishI18n'

export type CardInput = {
  score: number
  verdict: PhishVerdict
  evidence: PhishEvidence[]
  domain?: string
}

const W = 1200
const H = 675
const BG = '#080f0a'
const PANEL = '#0f1812'
const RULE = '#1e3324'
const ACCENT = '#9af8ac'
const ACCENT_INK = '#0b140d'
const INK = '#e4f5e8'
const MUTED = '#7fa58a'
const FONT = '"Martian Mono", ui-monospace, Menlo, Consolas, monospace'

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (ctx.measureText(next).width <= maxWidth) {
      line = next
      continue
    }
    if (line) lines.push(line)
    line = word
    if (lines.length === maxLines) break
  }
  if (lines.length < maxLines && line) lines.push(line)
  if (lines.length === maxLines && words.join(' ') !== lines.join(' ')) {
    let last = lines[maxLines - 1]
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1)
    lines[maxLines - 1] = `${last.trimEnd()}…`
  }
  return lines
}

export function cardEvidence(evidence: PhishEvidence[], lang: Lang, limit = 3): string[] {
  const seen = new Set<string>()
  const picked: string[] = []
  for (const item of evidence) {
    const text = localizeEvidence(item, lang).replace(/^(?:Link evidence|Link kanıtı): /, '')
    if (seen.has(text)) continue
    seen.add(text)
    picked.push(text)
    if (picked.length === limit) break
  }
  return picked
}

export async function renderPhishCard(input: CardInput, lang: Lang): Promise<Blob> {
  const t = uiStrings(lang)
  if (document.fonts?.load) {
    await Promise.allSettled([document.fonts.load(`700 64px ${FONT}`), document.fonts.load(`400 22px ${FONT}`)])
  }
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas unavailable')

  ctx.fillStyle = BG
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = RULE
  ctx.lineWidth = 2
  ctx.strokeRect(24, 24, W - 48, H - 48)

  ctx.fillStyle = ACCENT
  ctx.fillRect(24, 24, 230, 64)
  ctx.fillStyle = ACCENT_INK
  ctx.font = `700 26px ${FONT}`
  ctx.textBaseline = 'middle'
  ctx.fillText('phish-xray', 48, 57)
  ctx.fillStyle = MUTED
  ctx.font = `400 20px ${FONT}`
  ctx.textAlign = 'right'
  ctx.fillText(`# ${t.cardTitle}`, W - 52, 57)
  ctx.textAlign = 'left'
  ctx.strokeStyle = RULE
  ctx.beginPath()
  ctx.moveTo(24, 89)
  ctx.lineTo(W - 24, 89)
  ctx.stroke()

  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = ACCENT
  ctx.font = `700 168px ${FONT}`
  const scoreText = String(input.score)
  ctx.fillText(scoreText, 60, 300)
  const scoreWidth = ctx.measureText(scoreText).width
  ctx.fillStyle = MUTED
  ctx.font = `400 30px ${FONT}`
  ctx.fillText('/100', 72 + scoreWidth, 300)
  ctx.fillStyle = INK
  ctx.font = `700 40px ${FONT}`
  ctx.fillText(verdictText(input.verdict, lang), 60, 370)
  ctx.fillStyle = MUTED
  ctx.font = `400 18px ${FONT}`
  ctx.fillText(t.riskScore, 60, 410)

  if (input.domain) {
    ctx.fillStyle = PANEL
    ctx.fillRect(60, 450, 400, 92)
    ctx.strokeStyle = RULE
    ctx.strokeRect(60, 450, 400, 92)
    ctx.fillStyle = MUTED
    ctx.font = `400 16px ${FONT}`
    ctx.fillText(lang === 'tr' ? '# şüpheli alan adı' : '# suspicious domain', 78, 480)
    ctx.fillStyle = INK
    ctx.font = `400 20px ${FONT}`
    ctx.fillText(wrap(ctx, input.domain, 364, 1)[0] ?? '', 78, 518)
  }

  ctx.strokeStyle = RULE
  ctx.beginPath()
  ctx.moveTo(500, 89)
  ctx.lineTo(500, H - 96)
  ctx.stroke()

  ctx.fillStyle = MUTED
  ctx.font = `400 18px ${FONT}`
  ctx.fillText(t.strongestEvidence, 536, 140)
  let y = 184
  ctx.font = `400 21px ${FONT}`
  for (const text of cardEvidence(input.evidence, lang)) {
    const room = Math.floor((H - 130 - y) / 32) + 1
    if (room < 1) break
    const lines = wrap(ctx, text, 600, Math.min(4, room))
    ctx.fillStyle = ACCENT
    ctx.fillRect(536, y - 22, 4, lines.length * 32)
    ctx.fillStyle = INK
    lines.forEach((line, index) => ctx.fillText(line, 558, y + index * 32))
    y += lines.length * 32 + 30
  }

  ctx.strokeStyle = RULE
  ctx.beginPath()
  ctx.moveTo(24, H - 96)
  ctx.lineTo(W - 24, H - 96)
  ctx.stroke()
  ctx.fillStyle = MUTED
  ctx.font = `400 19px ${FONT}`
  ctx.fillText(t.cardFooter, 60, H - 52)

  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('card export failed'))), 'image/png'))
}
