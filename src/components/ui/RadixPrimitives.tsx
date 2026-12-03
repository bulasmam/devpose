import * as React from 'react'
import * as Slider from '@radix-ui/react-slider'
import * as Switch from '@radix-ui/react-switch'
import * as Tooltip from '@radix-ui/react-tooltip'
import { HelpCircle } from 'lucide-react'

interface InfoTooltipProps {
  content: string
  label?: string
}

export function InfoTooltip({ content, label = 'More info' }: InfoTooltipProps) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button
          type="button"
          aria-label={label}
          className="inline-flex h-4 w-4 items-center justify-center rounded-full text-zinc-500 transition hover:text-amber-400 focus-visible:outline-none"
        >
          <HelpCircle className="h-3.5 w-3.5" />
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          sideOffset={6}
          className="z-50 max-w-xs rounded-lg border border-white/15 bg-[#121621] px-3 py-2 text-xs leading-relaxed text-zinc-200 shadow-xl shadow-black/60"
        >
          {content}
          <Tooltip.Arrow className="fill-[#121621]" />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

interface ToggleSwitchProps {
  id?: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  ariaLabel: string
  accent?: 'amber' | 'emerald'
}

export function ToggleSwitch({
  id,
  checked,
  onCheckedChange,
  ariaLabel,
  accent = 'amber',
}: ToggleSwitchProps) {
  const checkedBg =
    accent === 'emerald'
      ? 'data-[state=checked]:bg-emerald-500/80 data-[state=checked]:border-emerald-400/50'
      : 'data-[state=checked]:bg-amber-500 data-[state=checked]:border-amber-400/60'

  return (
    <Switch.Root
      id={id}
      checked={checked}
      onCheckedChange={onCheckedChange}
      aria-label={ariaLabel}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-white/10 bg-[#171B26] transition-colors ${checkedBg}`}
    >
      <Switch.Thumb className="pointer-events-none block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-white shadow transition-transform duration-150 data-[state=checked]:translate-x-[18px]" />
    </Switch.Root>
  )
}

interface RangeSliderProps {
  value: number
  min: number
  max: number
  step: number
  onValueChange: (val: number) => void
  ariaLabel: string
}

export function RangeSlider({
  value,
  min,
  max,
  step,
  onValueChange,
  ariaLabel,
}: RangeSliderProps) {
  return (
    <Slider.Root
      value={[value]}
      min={min}
      max={max}
      step={step}
      onValueChange={(vals: number[]) => {
        if (typeof vals[0] === 'number') onValueChange(vals[0])
      }}
      aria-label={ariaLabel}
      className="relative flex h-5 w-full touch-none select-none items-center cursor-pointer"
    >
      <Slider.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-[#191E2B]">
        <Slider.Range className="absolute h-full bg-gradient-to-r from-amber-500 to-amber-400" />
      </Slider.Track>
      <Slider.Thumb className="block h-4 w-4 rounded-full border border-amber-300 bg-zinc-950 shadow-[0_0_0_3px_rgba(245,158,11,0.18)] transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400" />
    </Slider.Root>
  )
}

export type TooltipProviderProps = React.ComponentProps<typeof Tooltip.Provider>
