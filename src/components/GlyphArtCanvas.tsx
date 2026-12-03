import { useEffect, useRef } from 'react'

const CORPUS =
  'mcpServers hermes.yaml codex.toml cursor.json strict:true cache_read SKILL.md devpose.net bulasmam zero-upload 100%-local openrouter additionalProperties required sanitizeServers parseMcpConfig simulateSessionCost '

const GLYPH_HEX = [
  '#1f3d29',
  '#2c593b',
  '#3b7a4e',
  '#4e9d64',
  '#63c27b',
  '#7de393',
  '#9af8ac',
  '#d4ffe0',
]

const COLS = 74
const ROWS = 42

interface Cell {
  level: number
  ch: string
}

/**
 * Raymarch a tilted sculptural trefoil-torus knot into quantized phosphor luminance levels 0..8.
 */
function buildSculptureGrid(): Cell[] {
  const cells: Cell[] = new Array(COLS * ROWS)
  let corpusIdx = 0

  const sdfTrefoil = (px: number, py: number, pz: number): number => {
    // Rotate slightly for iconic 3/4 silhouette
    const ca = Math.cos(0.42)
    const sa = Math.sin(0.42)
    const cb = Math.cos(-0.28)
    const sb = Math.sin(-0.28)

    const y1 = py * ca - pz * sa
    const z1 = py * sa + pz * ca
    const x = px * cb + z1 * sb
    const z = -px * sb + z1 * cb
    const y = y1

    // Smooth twisted torus knot approximation via closest angle search
    let minD = 99
    const steps = 44
    for (let i = 0; i < steps; i++) {
      const t = (i / steps) * Math.PI * 2
      const kx = (Math.sin(t) + 2.0 * Math.sin(2 * t)) * 0.34
      const ky = (Math.cos(t) - 2.0 * Math.cos(2 * t)) * 0.34
      const kz = -Math.sin(3 * t) * 0.42
      const dx = x - kx
      const dy = y - ky
      const dz = z - kz
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) - 0.27
      if (dist < minD) minD = dist
    }
    return minD
  }

  const calcNormal = (px: number, py: number, pz: number): [number, number, number] => {
    const e = 0.012
    const nx = sdfTrefoil(px + e, py, pz) - sdfTrefoil(px - e, py, pz)
    const ny = sdfTrefoil(px, py + e, pz) - sdfTrefoil(px, py - e, pz)
    const nz = sdfTrefoil(px, py, pz + e) - sdfTrefoil(px, py, pz - e)
    const len = Math.hypot(nx, ny, nz) || 1
    return [nx / len, ny / len, nz / len]
  }

  const lightDir = [-0.45, -0.58, 0.68]
  const lLen = Math.hypot(...lightDir)
  const lx = lightDir[0] / lLen
  const ly = lightDir[1] / lLen
  const lz = lightDir[2] / lLen

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      // Cell aspect ratio ~1.85 tall as wide
      const uvx = ((c + 0.5) / COLS - 0.5) * 2.55
      const uvy = (((r + 0.5) / ROWS - 0.5) * 2.55 * (ROWS * 1.85)) / COLS

      // Raymarch from camera along +z
      let t = -2.2
      let hit = false
      for (let step = 0; step < 26; step++) {
        const d = sdfTrefoil(uvx, uvy, t)
        if (d < 0.018) {
          hit = true
          break
        }
        if (t > 2.2) break
        t += Math.max(0.03, d * 0.8)
      }

      if (!hit) {
        cells[r * COLS + c] = { level: 0, ch: ' ' }
        continue
      }

      const [nx, ny, nz] = calcNormal(uvx, uvy, t)
      const diff = Math.max(0, -(nx * lx + ny * ly + nz * lz))
      const rim = Math.pow(Math.max(0, 1 - Math.abs(nz)), 1.8) * 0.55
      const spec = Math.pow(Math.max(0, diff), 6) * 0.45
      const lum = Math.min(1, 0.16 + diff * 0.72 + rim + spec)
      const level = Math.max(1, Math.min(8, Math.round(lum * 8)))

      let ch = CORPUS[corpusIdx % CORPUS.length]
      corpusIdx++
      if (ch === ' ') {
        ch = CORPUS[corpusIdx % CORPUS.length]
        corpusIdx++
      }
      cells[r * COLS + c] = { level, ch }
    }
  }

  return cells
}

export function GlyphArtCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const wrapRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return

    const grid = buildSculptureGrid()
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const startTime = performance.now()
    const revealDuration = reducedMotion ? 0 : 1400

    let pointerCol = -100
    let pointerRow = -100
    let pointerActiveUntil = 0
    let rafId = 0

    const resize = () => {
      const rect = wrap.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.floor(rect.width * dpr))
      canvas.height = Math.max(1, Math.floor(rect.height * dpr))
    }

    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(wrap)

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      pointerCol = ((e.clientX - rect.left) / rect.width) * COLS
      pointerRow = ((e.clientY - rect.top) / rect.height) * ROWS
      pointerActiveUntil = performance.now() + 700
    }

    const onPointerLeave = () => {
      pointerCol = -100
      pointerRow = -100
    }

    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerleave', onPointerLeave)

    const draw = (now: number) => {
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = canvas.width
      const h = canvas.height
      ctx.clearRect(0, 0, w, h)

      const cellW = w / COLS
      const cellH = h / ROWS
      const baseFontPx = Math.max(8 * dpr, Math.min(cellH * 0.88, cellW * 1.45))
      const dimFontPx = Math.max(6 * dpr, baseFontPx * 0.64)

      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'

      const elapsed = now - startTime
      const revealedRows =
        revealDuration === 0 ? ROWS + 4 : (elapsed / revealDuration) * (ROWS + 4)

      const hasPointer = now < pointerActiveUntil

      for (let r = 0; r < ROWS; r++) {
        if (r > revealedRows) continue
        const rowNoise = r > revealedRows - 2.5

        for (let c = 0; c < COLS; c++) {
          const cell = grid[r * COLS + c]
          if (cell.level === 0) continue

          let level = cell.level
          let ch = cell.ch

          if (rowNoise && !reducedMotion) {
            const hash = (r * 73 + c * 37 + Math.floor(now / 45)) % 19
            if (hash > 10) continue
            level = Math.max(1, (hash % 5) + 1)
            ch = CORPUS[(r * 13 + c * 7 + Math.floor(now / 50)) % CORPUS.length] || ':'
          }

          if (hasPointer) {
            const dist = Math.hypot(c - pointerCol, (r - pointerRow) * 1.7)
            if (dist < 6.5) {
              const boost = Math.round((1 - dist / 6.5) * 4)
              level = Math.min(8, level + boost)
            }
          }

          const isDim = level <= 3
          ctx.font = `400 ${isDim ? dimFontPx : baseFontPx}px "Martian Mono", ui-monospace, monospace`
          ctx.fillStyle = GLYPH_HEX[level - 1]
          ctx.fillText(ch, (c + 0.5) * cellW, (r + 0.5) * cellH)
        }
      }

      if (elapsed < revealDuration + 120 || now < pointerActiveUntil) {
        rafId = requestAnimationFrame(draw)
      } else {
        // Keep idle cleanly stopped until pointer moves
        rafId = 0
      }
    }

    const wakeLoop = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(draw)
      }
    }

    canvas.addEventListener('pointermove', wakeLoop)
    rafId = requestAnimationFrame(draw)

    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      ro.disconnect()
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerleave', onPointerLeave)
      canvas.removeEventListener('pointermove', wakeLoop)
    }
  }, [])

  return (
    <div
      ref={wrapRef}
      aria-label="Interactive phosphor glyph sculpture"
      className="relative h-[320px] w-full select-none sm:h-[400px] lg:h-[440px]"
    >
      <canvas ref={canvasRef} className="h-full w-full cursor-crosshair" />
    </div>
  )
}
