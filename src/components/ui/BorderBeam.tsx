interface BorderBeamProps {
  className?: string
}

/**
 * Magic UI-inspired masked perimeter light beam implemented in pure CSS.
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
            'conic-gradient(from 0deg, transparent 0deg 260deg, rgba(245, 158, 11, 0.55) 305deg, rgba(56, 189, 248, 0.4) 338deg, transparent 360deg)',
        }}
      />
    </div>
  )
}
