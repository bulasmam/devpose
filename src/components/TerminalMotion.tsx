import { useEffect, useRef, useState } from 'react'
import { useInView, useReducedMotion } from 'motion/react'

interface TypewriterCommandProps {
  command: string
  stdoutLine?: string
}

export function TypewriterCommand({ command, stdoutLine }: TypewriterCommandProps) {
  const prefersReduced = useReducedMotion()
  const [typedLen, setTypedLen] = useState(prefersReduced ? command.length : 0)

  useEffect(() => {
    if (prefersReduced) {
      setTypedLen(command.length)
      return
    }
    setTypedLen(0)
    const timer = window.setInterval(() => {
      setTypedLen((prev) => {
        if (prev >= command.length) {
          window.clearInterval(timer)
          return prev
        }
        return prev + 1
      })
    }, 20)
    return () => window.clearInterval(timer)
  }, [command, prefersReduced])

  const done = typedLen >= command.length

  return (
    <div className="min-w-0 flex-1">
      <div className="break-words text-xs leading-relaxed sm:text-sm">
        <span className="mr-2 text-[var(--color-muted)]">$</span>
        <span className="text-[var(--color-ink)]">{command.slice(0, typedLen)}</span>
        <span
          aria-hidden="true"
          className={`ml-0.5 inline-block h-[1.05em] w-[0.55em] align-[-0.18em] bg-[var(--color-accent)] ${
            done ? 'animate-pulse' : ''
          }`}
        />
      </div>
      {stdoutLine && (
        <div
          className={`mt-1.5 break-words text-[11px] text-[var(--color-muted)] transition-opacity duration-200 ${
            done ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {stdoutLine}
        </div>
      )}
    </div>
  )
}

interface GlyphScrambleTextProps {
  text: string
  className?: string
}

const SCRAMBLE_CHARS = '01x#$:_/-+'

export function GlyphScrambleText({ text, className = '' }: GlyphScrambleTextProps) {
  const ref = useRef<HTMLSpanElement | null>(null)
  const inView = useInView(ref, { once: true, amount: 0.3 })
  const prefersReduced = useReducedMotion()
  const [display, setDisplay] = useState(text)

  useEffect(() => {
    if (prefersReduced || !inView) {
      setDisplay(text)
      return
    }

    let frame = 0
    const totalFrames = 18
    const timer = window.setInterval(() => {
      frame++
      const progress = frame / totalFrames
      const resolvedCount = Math.floor(progress * text.length)
      let next = ''
      for (let i = 0; i < text.length; i++) {
        if (text[i] === ' ' || i < resolvedCount) {
          next += text[i]
        } else {
          next += SCRAMBLE_CHARS[(frame + i * 3) % SCRAMBLE_CHARS.length]
        }
      }
      setDisplay(next)
      if (frame >= totalFrames) {
        setDisplay(text)
        window.clearInterval(timer)
      }
    }, 30)

    return () => window.clearInterval(timer)
  }, [text, inView, prefersReduced])

  return (
    <span ref={ref} className={className}>
      {display}
    </span>
  )
}
