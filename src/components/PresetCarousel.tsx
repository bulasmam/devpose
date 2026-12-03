import { WORKFLOW_PRESETS, WorkflowPreset } from '../lib/presets'

interface PresetCarouselProps {
  onSelectPreset: (preset: WorkflowPreset) => void
}

const SYNOPSIS_MAP: Record<string, { cmd: string; flags: string }> = {
  'claude-to-hermes': {
    cmd: 'devpose mcp',
    flags: '--from claude --to hermes --redact',
  },
  'codex-to-cursor': {
    cmd: 'devpose mcp',
    flags: '--from codex-toml --to cursor',
  },
  'cache-audit-25': {
    cmd: 'devpose cost',
    flags: '--turns 25 --prefix 14k --cache 0.90',
  },
  'ts-to-openai-strict': {
    cmd: 'devpose schema',
    flags: '--from ts --target openai-strict --fix',
  },
  'skill-cache-lint': {
    cmd: 'devpose lint',
    flags: 'SKILL.md --check-kv-prefix',
  },
}

/**
 * Man-page synopsis reference rows following the Hallmark Terminal spec.
 */
export function PresetCarousel({ onSelectPreset }: PresetCarouselProps) {
  return (
    <section id="playbooks" aria-label="Command playbooks" className="border-b border-[var(--color-rule)] py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <h2 className="text-2xl sm:text-3xl">
            Playbook reference.
          </h2>
          <p className="max-w-md text-xs text-[var(--color-ink-2)]">
            Select any command synopsis to pre-load its sample payload directly into the workbench.
          </p>
        </div>

        <div className="border-y border-[var(--color-rule)] divide-y divide-[var(--color-rule)]">
          {WORKFLOW_PRESETS.map((preset) => {
            const syn = SYNOPSIS_MAP[preset.key] ?? { cmd: 'devpose run', flags: `--${preset.key}` }
            return (
              <button
                key={preset.key}
                type="button"
                onClick={() => onSelectPreset(preset)}
                className="group flex w-full flex-col justify-between gap-2 px-3 py-4 text-left transition-colors duration-75 [transition-timing-function:steps(1)] hover:bg-[var(--color-accent-wash)] lg:flex-row lg:items-center lg:gap-6"
              >
                <div className="t-wide flex flex-wrap items-baseline gap-2.5 text-sm sm:text-base">
                  <span className="text-[var(--color-muted)]">$</span>
                  <span className="text-[var(--color-ink)]">{syn.cmd}</span>
                  <span className="text-xs text-[var(--color-accent)] sm:text-sm">
                    {syn.flags}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4 text-xs lg:justify-end">
                  <span className="text-[var(--color-muted)] group-hover:text-[var(--color-ink-2)]">
                    # {preset.description}
                  </span>
                  <span className="shrink-0 border border-[var(--color-rule-2)] px-2 py-0.5 text-[11px] text-[var(--color-ink-2)] group-hover:border-[var(--color-accent)] group-hover:text-[var(--color-accent)]">
                    run
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
