interface BorderBeamProps {
  className?: string
}

/**
 * Pure CSS masked perimeter light beam in warm Signal Amber -> Copper -> Ice Cyan.
 */
export function BorderBeam({ className = '' }: BorderBeamProps) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] ${className}`}
      style={{
        padding: '1px',
        WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
        WebkitMaskComposite: 'xor',
        maskComposite: 'exclude',
      }}
    >
      <div
        className="border-beam-rotator absolute left-1/2 top-1/2 h-[220%] w-[220%]"
        style={{
          background:
            'conic-gradient(from 0deg, transparent 0deg 255deg, rgba(245, 158, 11, 0.72) 298deg, rgba(234, 88, 12, 0.65) 326deg, rgba(56, 189, 248, 0.45) 348deg, transparent 360deg)',
        }}
      />
    </div>
  )
}
