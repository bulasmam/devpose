import { useCallback, useEffect, useState } from 'react'
import useEmblaCarousel from 'embla-carousel-react'
import { ArrowUpRight, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react'
import { WORKFLOW_PRESETS, WorkflowPreset } from '../lib/presets'

interface PresetCarouselProps {
  onSelectPreset: (preset: WorkflowPreset) => void
}

const ACCENT_STYLES: Record<WorkflowPreset['accent'], string> = {
  amber: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
  emerald: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
  sky: 'border-sky-500/35 bg-sky-500/10 text-sky-300',
  rose: 'border-rose-500/35 bg-rose-500/10 text-rose-300',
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
    <section id="playbooks" aria-label="Quick-start playbooks" className="mt-10">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-400">
            <Sparkles className="h-3.5 w-3.5" />
            Ready-to-Run Presets
          </div>
          <h2 className="mt-1 font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
            Quick-Start Playbooks
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          {snapCount > 1 && (
            <div className="mr-1.5 hidden items-center gap-1.5 sm:flex" aria-hidden="true">
              {Array.from({ length: snapCount }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => emblaApi?.scrollTo(idx)}
                  tabIndex={-1}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === selectedSnap
                      ? 'w-5 bg-amber-400'
                      : 'w-1.5 bg-zinc-700 hover:bg-zinc-500'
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
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#0B0C10] text-zinc-300 transition hover:border-amber-500/50 hover:text-amber-300 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => emblaApi?.scrollNext()}
            disabled={!canNext}
            aria-label="Next playbooks"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#0B0C10] text-zinc-300 transition hover:border-amber-500/50 hover:text-amber-300 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="embla__viewport" ref={emblaRef}>
        <div className="embla__container -ml-3.5">
          {WORKFLOW_PRESETS.map((preset) => (
            <div
              key={preset.key}
              className="embla__slide flex-[0_0_88%] pl-3.5 sm:flex-[0_0_48%] lg:flex-[0_0_32%]"
            >
              <button
                type="button"
                onClick={() => onSelectPreset(preset)}
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect()
                  e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`)
                  e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`)
                }}
                className="dp-bento-card group flex h-full w-full flex-col justify-between rounded-2xl p-4 text-left"
              >
                <div className="relative z-10">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${ACCENT_STYLES[preset.accent]}`}
                    >
                      {preset.badge}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-zinc-500 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-amber-400" />
                  </div>
                  <div className="font-display text-sm font-bold tracking-tight text-white">
                    {preset.title}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                    {preset.description}
                  </p>
                </div>
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
