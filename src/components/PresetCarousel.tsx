import { useCallback, useEffect, useState } from 'react'
import useEmblaCarousel from 'embla-carousel-react'
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { WORKFLOW_PRESETS, WorkflowPreset } from '../lib/presets'

interface PresetCarouselProps {
  onSelectPreset: (preset: WorkflowPreset) => void
}

const ACCENT_STYLES: Record<WorkflowPreset['accent'], string> = {
  amber: 'border-[#1D33F2]/50 bg-[#1D33F2]/15 text-[#7EB6FF]',
  emerald: 'border-[#00E5A0]/40 bg-[#00E5A0]/12 text-[#00E5A0]',
  sky: 'border-[#3B82F6]/45 bg-[#3B82F6]/15 text-[#93C5FD]',
  rose: 'border-rose-500/40 bg-rose-500/12 text-rose-300',
}

export function PresetCarousel({ onSelectPreset }: PresetCarouselProps) {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: 'start',
    containScroll: 'trimSnaps',
    dragFree: false,
  })
  const [selectedSnap, setSelectedSnap] = useState(0)
  const [snapCount, setSnapCount] = useState(0)
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(false)

  const syncState = useCallback(() => {
    if (!emblaApi) return
    setSelectedSnap(emblaApi.selectedScrollSnap())
    setSnapCount(emblaApi.scrollSnapList().length)
    setCanPrev(emblaApi.canScrollPrev())
    setCanNext(emblaApi.canScrollNext())
  }, [emblaApi])

  useEffect(() => {
    if (!emblaApi) return
    syncState()
    emblaApi.on('select', syncState)
    emblaApi.on('reInit', syncState)
    return () => {
      emblaApi.off('select', syncState)
      emblaApi.off('reInit', syncState)
    }
  }, [emblaApi, syncState])

  return (
    <section id="playbooks" aria-label="Quick-start playbooks" className="bg-black py-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#00E5A0]">
              Audited Templates
            </p>
            <h2 className="mt-2 font-display text-2xl font-extrabold uppercase tracking-[-0.02em] text-white sm:text-3xl">
              Quick-Start Playbooks
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {snapCount > 1 && (
              <div className="mr-1 hidden items-center gap-1.5 sm:flex" aria-hidden="true">
                {Array.from({ length: snapCount }).map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => emblaApi?.scrollTo(idx)}
                    tabIndex={-1}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === selectedSnap
                        ? 'w-5 bg-[#00E5A0]'
                        : 'w-1.5 bg-slate-700 hover:bg-slate-500'
                    }`}
                  />
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => emblaApi?.scrollPrev()}
              disabled={!canPrev}
              aria-label="Previous playbooks"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-[#070B16] text-slate-300 transition hover:border-[#00E5A0] hover:text-[#00E5A0] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => emblaApi?.scrollNext()}
              disabled={!canNext}
              aria-label="Next playbooks"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-[#070B16] text-slate-300 transition hover:border-[#00E5A0] hover:text-[#00E5A0] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="embla__viewport" ref={emblaRef}>
          <div className="embla__container -ml-4">
            {WORKFLOW_PRESETS.map((preset) => (
              <div
                key={preset.key}
                className="embla__slide flex-[0_0_88%] pl-4 sm:flex-[0_0_48%] lg:flex-[0_0_32%]"
              >
                <button
                  type="button"
                  onClick={() => onSelectPreset(preset)}
                  onMouseMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect()
                    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`)
                    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`)
                  }}
                  style={
                    {
                      '--spotlight-color': 'rgba(29, 51, 242, 0.24)',
                      '--spotlight-border': 'rgba(0, 229, 160, 0.52)',
                    } as React.CSSProperties
                  }
                  className="dp-spotlight-card group flex h-full w-full flex-col justify-between rounded-2xl p-5 text-left"
                >
                  <div className="relative z-10">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${ACCENT_STYLES[preset.accent]}`}
                      >
                        {preset.badge}
                      </span>
                      <ArrowUpRight className="h-4 w-4 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#00E5A0]" />
                    </div>
                    <div className="font-display text-sm font-bold tracking-tight text-white">
                      {preset.title}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-300">
                      {preset.description}
                    </p>
                  </div>
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
