import { useCallback, useEffect, useState } from 'react'
import useEmblaCarousel from 'embla-carousel-react'
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { WORKFLOW_PRESETS, WorkflowPreset } from '../lib/presets'

interface PresetCarouselProps {
  onSelectPreset: (preset: WorkflowPreset) => void
}

const ACCENT_STYLES: Record<WorkflowPreset['accent'], string> = {
  amber: 'border-[#FFB020]/30 bg-[#FFB020]/10 text-[#FFB020]',
  emerald: 'border-[#80FCB0]/35 bg-[#80FCB0]/10 text-[#80FCB0]',
  sky: 'border-[#7CE4FF]/30 bg-[#7CE4FF]/10 text-[#7CE4FF]',
  rose: 'border-[#FF7A7A]/35 bg-[#FF7A7A]/10 text-[#FF7A7A]',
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
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold tracking-tight text-[#F2F4F3]">
            Quick-start playbooks
          </h2>
          <p className="mt-0.5 text-sm text-[#A3ADA7]">
            Pre-loaded scenarios you can run and edit immediately.
          </p>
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
                      ? 'w-5 bg-[#80FCB0]'
                      : 'w-1.5 bg-[#2A302C] hover:bg-[#5E6862]'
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
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#111412] text-[#A3ADA7] transition-colors hover:border-[#80FCB0]/50 hover:text-[#80FCB0] disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => emblaApi?.scrollNext()}
            disabled={!canNext}
            aria-label="Next playbooks"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#111412] text-[#A3ADA7] transition-colors hover:border-[#80FCB0]/50 hover:text-[#80FCB0] disabled:cursor-not-allowed disabled:opacity-35"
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
                className="group flex h-full w-full flex-col justify-between rounded-xl border border-white/[0.09] bg-[#111412] p-4 text-left transition-colors hover:border-[#80FCB0]/45 hover:bg-[#151916]"
              >
                <div>
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium ${ACCENT_STYLES[preset.accent]}`}
                    >
                      {preset.badge}
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-[#7D8680] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#80FCB0]" />
                  </div>
                  <div className="font-display text-sm font-semibold text-[#F2F4F3]">
                    {preset.title}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#A3ADA7]">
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
