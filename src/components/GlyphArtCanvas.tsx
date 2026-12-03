import { useEffect, useRef, useState } from 'react'
import type { ToolId } from '../lib/routes'

export type SculptureMode = ToolId

const SHAPES: SculptureMode[] = [
  'mcp',
  'cost',
  'schema',
  'prompt',
  'toon',
  'repair',
  'rules',
  'sse',
  'bpe',
  'diff',
  'repo',
]

const SHAPE_LABELS: Record<SculptureMode, string> = {
  mcp: 'trefoil-knot',
  cost: 'gyro-rings',
  schema: 'torus-matrix',
  prompt: 'double-helix',
  toon: 'icosa-orbit',
  repair: 'braided-ring',
  rules: 'lattice-grid',
  sse: 'wave-ribbon',
  bpe: 'token-prism',
  diff: 'split-helix',
  repo: 'tree-lattice',
}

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
const ROWS = 40

interface GlyphArtCanvasProps {
  mode?: SculptureMode
}

export function GlyphArtCanvas({ mode = 'mcp' }: GlyphArtCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const [overrideMode, setOverrideMode] = useState<SculptureMode | null>(null)
  const activeMode = overrideMode ?? mode

  // Reset manual override whenever parent switches tool tab
  useEffect(() => {
    setOverrideMode(null)
  }, [mode])

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return

    const zBuf = new Float32Array(COLS * ROWS)
    const lumBuf = new Uint8Array(COLS * ROWS)
    const charBuf = new Uint16Array(COLS * ROWS)
    for (let i = 0; i < charBuf.length; i++) {
      let cIdx = i % CORPUS.length
      if (CORPUS[cIdx] === ' ') cIdx = (cIdx + 1) % CORPUS.length
      charBuf[i] = cIdx
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const bootStart = performance.now()
    const bootDuration = reducedMotion ? 0 : 1050

    let rotY = 0.4
    let rotX = 0.35
    let targetTiltX = 0
    let targetTiltY = 0
    let pointerCol = -100
    let pointerRow = -100
    let pointerEnergy = 0
    let isVisible = true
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

    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true
      },
      { threshold: 0.05 }
    )
    io.observe(wrap)

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      const nx = (e.clientX - rect.left) / rect.width
      const ny = (e.clientY - rect.top) / rect.height
      targetTiltY = (nx - 0.5) * 0.55
      targetTiltX = (ny - 0.5) * 0.45
      pointerCol = nx * COLS
      pointerRow = ny * ROWS
      pointerEnergy = 1
    }

    const onPointerLeave = () => {
      targetTiltX = 0
      targetTiltY = 0
      pointerCol = -100
      pointerRow = -100
    }

    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerleave', onPointerLeave)

    const plotPoint = (
      x: number,
      y: number,
      z: number,
      nx: number,
      ny: number,
      nz: number,
      cosY: number,
      sinY: number,
      cosX: number,
      sinX: number,
      scale: number
    ) => {
      // Rotate Y then X
      const rx1 = x * cosY - z * sinY
      const rz1 = x * sinY + z * cosY
      const ry2 = y * cosX - rz1 * sinX
      const rz2 = y * sinX + rz1 * cosX

      const rnx1 = nx * cosY - nz * sinY
      const rnz1 = nx * sinY + nz * cosY
      const rny2 = ny * cosX - rnz1 * sinX
      const rnz2 = ny * sinX + rnz1 * cosX

      const camDist = 3.55
      const ooz = 1 / (camDist + rz2)
      const col = Math.floor(COLS * 0.5 + rx1 * scale * ooz)
      const row = Math.floor(ROWS * 0.5 + ry2 * (scale / 1.85) * ooz)

      if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return
      const idx = row * COLS + col
      if (ooz <= zBuf[idx]) return
      zBuf[idx] = ooz

      // Key light (-0.45, -0.6, -0.68) + rim + specular highlight
      const diff = Math.max(0, -(rnx1 * -0.45 + rny2 * -0.6 + rnz2 * 0.66))
      const rim = Math.pow(Math.max(0, 1 - Math.abs(rnz2)), 1.6) * 0.42
      const spec = Math.pow(diff, 5) * 0.35
      const lum = Math.min(1, 0.16 + diff * 0.72 + rim + spec)
      lumBuf[idx] = Math.max(1, Math.min(8, Math.round(lum * 8)))
    }

    const sampleTorus = (
      R: number,
      r: number,
      flipAxes: boolean,
      cosY: number,
      sinY: number,
      cosX: number,
      sinX: number,
      scale: number
    ) => {
      const uSteps = 78
      const vSteps = 28
      for (let iu = 0; iu < uSteps; iu++) {
        const u = (iu / uSteps) * Math.PI * 2
        const cu = Math.cos(u)
        const su = Math.sin(u)
        for (let iv = 0; iv < vSteps; iv++) {
          const v = (iv / vSteps) * Math.PI * 2
          const cv = Math.cos(v)
          const sv = Math.sin(v)
          const px = (R + r * cv) * cu
          const py = (R + r * cv) * su
          const pz = r * sv
          const pnx = cv * cu
          const pny = cv * su
          const pnz = sv
          if (flipAxes) {
            plotPoint(px, pz, py, pnx, pnz, pny, cosY, sinY, cosX, sinX, scale)
          } else {
            plotPoint(px, py, pz, pnx, pny, pnz, cosY, sinY, cosX, sinX, scale)
          }
        }
      }
    }

    const renderFrame = (now: number) => {
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      if (!reducedMotion && isVisible) {
        rotY += 0.011
        rotX += (0.34 + targetTiltX - rotX) * 0.08
        rotY += targetTiltY * 0.025
        pointerEnergy *= 0.94
      }

      zBuf.fill(-999)
      lumBuf.fill(0)

      const cosY = Math.cos(rotY)
      const sinY = Math.sin(rotY)
      const cosX = Math.cos(rotX)
      const sinX = Math.sin(rotX)
      const scale = 72

      if (activeMode === 'mcp') {
        // Thick Braided 3D Trefoil Knot
        const uSteps = 140
        const vSteps = 22
        const tubeR = 0.25
        for (let iu = 0; iu < uSteps; iu++) {
          const t = (iu / uSteps) * Math.PI * 2
          const dt = 0.01
          const p0x = (Math.sin(t) + 2 * Math.sin(2 * t)) * 0.36
          const p0y = (Math.cos(t) - 2 * Math.cos(2 * t)) * 0.36
          const p0z = -Math.sin(3 * t) * 0.42

          const p1x = (Math.sin(t + dt) + 2 * Math.sin(2 * (t + dt))) * 0.36
          const p1y = (Math.cos(t + dt) - 2 * Math.cos(2 * (t + dt))) * 0.36
          const p1z = -Math.sin(3 * (t + dt)) * 0.42

          let tx = p1x - p0x
          let ty = p1y - p0y
          let tz = p1z - p0z
          const tLen = Math.hypot(tx, ty, tz) || 1
          tx /= tLen
          ty /= tLen
          tz /= tLen

          // Orthogonal frame (N, B)
          let bx = ty * 0 - tz * 0
          let by = tz * 1 - tx * 0
          let bz = tx * 0 - ty * 1
          if (Math.hypot(bx, by, bz) < 0.05) {
            bx = 0
            by = 1
            bz = 0
          }
          const bLen = Math.hypot(bx, by, bz) || 1
          bx /= bLen
          by /= bLen
          bz /= bLen
          const nxAxis = ty * bz - tz * by
          const nyAxis = tz * bx - tx * bz
          const nzAxis = tx * by - ty * bx

          for (let iv = 0; iv < vSteps; iv++) {
            const v = (iv / vSteps) * Math.PI * 2
            const cv = Math.cos(v)
            const sv = Math.sin(v)
            const nrmX = nxAxis * cv + bx * sv
            const nrmY = nyAxis * cv + by * sv
            const nrmZ = nzAxis * cv + bz * sv
            plotPoint(
              p0x + tubeR * nrmX,
              p0y + tubeR * nrmY,
              p0z + tubeR * nrmZ,
              nrmX,
              nrmY,
              nrmZ,
              cosY,
              sinY,
              cosX,
              sinX,
              scale
            )
          }
        }
      } else if (activeMode === 'cost') {
        // Dual Orthogonal Gyroscope Torus Rings
        sampleTorus(0.92, 0.21, false, cosY, sinY, cosX, sinX, scale)
        sampleTorus(0.68, 0.17, true, cosY * 0.9, sinY * 1.1, cosX + 0.3, sinX, scale)
      } else if (activeMode === 'schema' || activeMode === 'toon') {
        // Faceted Torus Matrix + Inner Orbital Ring
        sampleTorus(0.84, 0.31, false, cosY, sinY, cosX, sinX, scale)
        sampleTorus(0.36, 0.12, true, cosY, sinY, cosX, sinX, scale)
      } else if (activeMode === 'rules' || activeMode === 'repo') {
        // 3D Octahedral / Cubic Lattice Cage
        const s = 0.78
        const segs = 28
        const edges: Array<[number, number, number, number, number, number]> = [
          [-s, -s, -s, s, -s, -s],
          [s, -s, -s, s, s, -s],
          [s, s, -s, -s, s, -s],
          [-s, s, -s, -s, -s, -s],
          [-s, -s, s, s, -s, s],
          [s, -s, s, s, s, s],
          [s, s, s, -s, s, s],
          [-s, s, s, -s, -s, s],
          [-s, -s, -s, -s, -s, s],
          [s, -s, -s, s, -s, s],
          [s, s, -s, s, s, s],
          [-s, s, -s, -s, s, s],
          [-s, 0, -s, s, 0, s],
          [s, 0, -s, -s, 0, s],
          [0, -s, -s, 0, s, s],
          [0, s, -s, 0, -s, s],
        ]
        for (const [x1, y1, z1, x2, y2, z2] of edges) {
          for (let i = 0; i <= segs; i++) {
            const t = i / segs
            const px = x1 + (x2 - x1) * t
            const py = y1 + (y2 - y1) * t
            const pz = z1 + (z2 - z1) * t
            const len = Math.hypot(px, py, pz) || 1
            plotPoint(px, py, pz, px / len, py / len, pz / len, cosY, sinY, cosX, sinX, scale)
          }
        }
      } else if (activeMode === 'sse' || activeMode === 'bpe') {
        // 3D Sinusoidal Harmonic Wave Surface
        const uSteps = 44
        const vSteps = 22
        for (let iu = 0; iu < uSteps; iu++) {
          const u = (iu / uSteps - 0.5) * 2.2
          for (let iv = 0; iv < vSteps; iv++) {
            const v = (iv / vSteps - 0.5) * 1.9
            const phase = Math.sqrt(u * u + v * v) * 3.2 - now * 0.0025
            const y = Math.sin(phase) * 0.36
            const ny = 0.85
            plotPoint(u, y, v, u * 0.25, ny, v * 0.25, cosY, sinY, cosX, sinX, scale)
          }
        }
      } else {
        // 3D Double Helix Ribbon + Rungs (prompt & repair)
        const steps = 120
        const vSteps = 14
        for (let i = 0; i < steps; i++) {
          const u = (i / steps) * Math.PI * 4 - Math.PI * 2
          const yBase = (i / steps - 0.5) * 2.2
          const rad = 0.62
          const cx1 = Math.cos(u) * rad
          const cz1 = Math.sin(u) * rad
          const cx2 = Math.cos(u + Math.PI) * rad
          const cz2 = Math.sin(u + Math.PI) * rad

          for (let iv = 0; iv < vSteps; iv++) {
            const v = (iv / vSteps) * Math.PI * 2
            const cv = Math.cos(v)
            const sv = Math.sin(v)
            const tr = 0.16
            plotPoint(
              cx1 + tr * cv,
              yBase + tr * sv,
              cz1 + tr * sv * 0.4,
              cv,
              sv,
              cv * 0.4,
              cosY,
              sinY,
              cosX,
              sinX,
              scale
            )
            plotPoint(
              cx2 + tr * cv,
              yBase + tr * sv,
              cz2 + tr * sv * 0.4,
              cv,
              sv,
              cv * 0.4,
              cosY,
              sinY,
              cosX,
              sinX,
              scale
            )
          }

          if (i % 10 === 0) {
            for (let k = 0; k <= 14; k++) {
              const f = k / 14
              const rx = cx1 + (cx2 - cx1) * f
              const rz = cz1 + (cz2 - cz1) * f
              plotPoint(rx, yBase, rz, 0, 0.6, 0.8, cosY, sinY, cosX, sinX, scale)
            }
          }
        }
      }

      // Draw quantized phosphor cells onto canvas
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = canvas.width
      const h = canvas.height
      ctx.clearRect(0, 0, w, h)

      const cellW = w / COLS
      const cellH = h / ROWS
      const baseFontPx = Math.max(8 * dpr, Math.min(cellH * 0.9, cellW * 1.48))
      const dimFontPx = Math.max(6 * dpr, baseFontPx * 0.64)

      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'

      const elapsed = now - bootStart
      const revealedRows =
        bootDuration === 0 ? ROWS + 4 : (elapsed / bootDuration) * (ROWS + 4)

      for (let r = 0; r < ROWS; r++) {
        if (r > revealedRows) continue
        const rowNoise = !reducedMotion && r > revealedRows - 2.6

        for (let c = 0; c < COLS; c++) {
          const idx = r * COLS + c
          let level = lumBuf[idx]
          if (level === 0) continue

          let ch = CORPUS[charBuf[idx]]

          if (rowNoise) {
            const hash = (r * 73 + c * 37 + Math.floor(now / 45)) % 17
            if (hash > 10) continue
            level = Math.max(1, (hash % 5) + 1)
            ch = CORPUS[(r * 13 + c * 7 + Math.floor(now / 50)) % CORPUS.length] || ':'
          }

          if (pointerEnergy > 0.04) {
            const dist = Math.hypot(c - pointerCol, (r - pointerRow) * 1.7)
            if (dist < 7) {
              const boost = Math.round((1 - dist / 7) * 4 * pointerEnergy)
              level = Math.min(8, level + boost)
            }
          }

          const isDim = level <= 3
          ctx.font = `400 ${isDim ? dimFontPx : baseFontPx}px "Martian Mono", ui-monospace, monospace`
          ctx.fillStyle = GLYPH_HEX[level - 1]
          ctx.fillText(ch, (c + 0.5) * cellW, (r + 0.5) * cellH)
        }
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(renderFrame)
      }
    }

    rafId = requestAnimationFrame(renderFrame)

    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      ro.disconnect()
      io.disconnect()
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerleave', onPointerLeave)
    }
  }, [activeMode])

  const cycleShape = () => {
    const idx = SHAPES.indexOf(activeMode)
    const next = SHAPES[(idx + 1) % SHAPES.length]
    setOverrideMode(next)
  }

  return (
    <div
      ref={wrapRef}
      onClick={cycleShape}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          cycleShape()
        }
      }}
      aria-label={`Interactive 3D phosphor glyph sculpture (${SHAPE_LABELS[activeMode]}). Click to cycle geometry.`}
      className="relative h-[320px] w-full cursor-pointer select-none sm:h-[390px] lg:h-[430px]"
    >
      <canvas ref={canvasRef} className="h-full w-full" />
      <div className="pointer-events-none absolute bottom-1 right-1 text-[10px] text-[var(--color-muted)]">
        [{SHAPE_LABELS[activeMode]} · click to morph]
      </div>
    </div>
  )
}
