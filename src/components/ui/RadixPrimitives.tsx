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
          className="inline-flex h-4 w-4 items-center justify-center text-[var(--color-muted)] transition-colors duration-75 [transition-timing-function:steps(1)] hover:text-[var(--color-accent)]"
        >
          <HelpCircle className="h-3.5 w-3.5" />
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          sideOffset={6}
          className="z-50 max-w-xs border border-[var(--color-rule-2)] bg-[var(--color-paper-2)] px-3 py-2 text-xs leading-relaxed text-[var(--color-ink)]"
        >
          {content}
          <Tooltip.Arrow className="fill-[var(--color-rule-2)]" />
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
}

export function ToggleSwitch({
  id,
  checked,
  onCheckedChange,
  ariaLabel,
}: ToggleSwitchProps) {
  return (
    <Switch.Root
      id={id}
      checked={checked}
      onCheckedChange={onCheckedChange}
      aria-label={ariaLabel}
      className="relative inline-flex h-5 w-10 shrink-0 cursor-pointer items-center border border-[var(--color-rule-2)] bg-[var(--color-paper)] transition-colors duration-75 [transition-timing-function:steps(1)] data-[state=checked]:border-[var(--color-accent)] data-[state=checked]:bg-[var(--color-accent)]"
    >
      <Switch.Thumb className="pointer-events-none block h-3.5 w-3.5 translate-x-0.5 bg-[var(--color-ink-2)] transition-transform duration-75 [transition-timing-function:steps(1)] data-[state=checked]:translate-x-[20px] data-[state=checked]:bg-[var(--color-accent-ink)]" />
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
      <Slider.Track className="relative h-1 w-full grow bg-[var(--color-rule)]">
        <Slider.Range className="absolute h-full bg-[var(--color-accent)]" />
      </Slider.Track>
      <Slider.Thumb className="block h-3.5 w-3.5 border border-[var(--color-paper)] bg-[var(--color-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)]" />
    </Slider.Root>
  )
}

export type TooltipProviderProps = React.ComponentProps<typeof Tooltip.Provider>
