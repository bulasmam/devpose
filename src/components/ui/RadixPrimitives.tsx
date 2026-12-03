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
          className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[#7D8680] transition-colors hover:text-[#80FCB0]"
        >
          <HelpCircle className="h-3.5 w-3.5" />
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          sideOffset={6}
          className="z-50 max-w-xs rounded-xl border border-white/12 bg-[#141715] px-3 py-2 text-xs leading-relaxed text-[#F2F4F3] shadow-xl shadow-black/70"
        >
          {content}
          <Tooltip.Arrow className="fill-[#141715]" />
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
  accent?: 'mint' | 'amber'
}

export function ToggleSwitch({
  id,
  checked,
  onCheckedChange,
  ariaLabel,
  accent = 'mint',
}: ToggleSwitchProps) {
  const checkedBg =
    accent === 'amber'
      ? 'data-[state=checked]:bg-[#FFB020] data-[state=checked]:border-[#FFB020]'
      : 'data-[state=checked]:bg-[#80FCB0] data-[state=checked]:border-[#80FCB0]'

  return (
    <Switch.Root
      id={id}
      checked={checked}
      onCheckedChange={onCheckedChange}
      aria-label={ariaLabel}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-white/15 bg-[#161917] transition-colors ${checkedBg}`}
    >
      <Switch.Thumb className="pointer-events-none block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-[#F2F4F3] transition-transform duration-150 data-[state=checked]:translate-x-[18px] data-[state=checked]:bg-[#0B0B0B]" />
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
      <Slider.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-[#1C211E]">
        <Slider.Range className="absolute h-full bg-[#80FCB0]" />
      </Slider.Track>
      <Slider.Thumb className="block h-4 w-4 rounded-full border-2 border-[#0B0B0B] bg-[#80FCB0] transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#80FCB0]" />
    </Slider.Root>
  )
}

export type TooltipProviderProps = React.ComponentProps<typeof Tooltip.Provider>
