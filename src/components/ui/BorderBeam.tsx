interface BorderBeamProps {
  className?: string
}

/**
 * Masked perimeter light beam in pure CSS matching the Cyber Emerald -> Electric Cobalt palette.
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
            'conic-gradient(from 0deg, transparent 0deg 250deg, rgba(0, 229, 160, 0.72) 295deg, rgba(29, 51, 242, 0.78) 330deg, rgba(125, 249, 255, 0.55) 350deg, transparent 360deg)',
        }}
      />
    </div>
  )
}
