import { motion } from 'motion/react'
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
  'json-to-toon-traces': {
    cmd: 'devpose toon',
    flags: 'traces.json --tabular',
  },
  'repair-truncated-zod': {
    cmd: 'devpose repair',
    flags: 'llm-output.txt --emit zod',
  },
  'claude-md-to-cursor-mdc': {
    cmd: 'devpose rules',
    flags: '--from claude --to cursor-mdc',
  },
  'inspect-anthropic-sse': {
    cmd: 'devpose sse',
    flags: 'stream.log --reassemble',
  },
  'bpe-multilingual-inspect': {
    cmd: 'devpose bpe',
    flags: '--encoding o200k_base --visual',
  },
  'kv-cache-timestamp-diff': {
    cmd: 'devpose diff',
    flags: 'turn1.txt turn2.txt --kv-break',
  },
  'repo-pack-demo-xml': {
    cmd: 'devpose repo',
    flags: './agent-gateway --format xml',
  },
}

/**
 * Man-page synopsis reference rows with staggered scroll entrance and phosphor hover prompt.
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

        <div className="divide-y divide-[var(--color-rule)] border-y border-[var(--color-rule)]">
          {WORKFLOW_PRESETS.map((preset, idx) => {
            const syn = SYNOPSIS_MAP[preset.key] ?? { cmd: 'devpose run', flags: `--${preset.key}` }
            return (
              <motion.button
                key={preset.key}
                type="button"
                onClick={() => onSelectPreset(preset)}
                initial={{ opacity: 0, x: -12 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.22, delay: idx * 0.04, ease: 'easeOut' }}
                className="group flex w-full flex-col justify-between gap-2 px-3 py-4 text-left transition-colors duration-75 [transition-timing-function:steps(1)] hover:bg-[var(--color-accent-wash)] lg:flex-row lg:items-center lg:gap-6"
              >
                <div className="t-wide flex flex-wrap items-baseline gap-2.5 text-sm sm:text-base">
                  <span className="inline-block w-3 text-[var(--color-muted)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[var(--color-accent)]">
                    <span className="group-hover:hidden">$</span>
                    <span className="hidden group-hover:inline">&gt;</span>
                  </span>
                  <span className="text-[var(--color-ink)]">{syn.cmd}</span>
                  <span className="text-xs text-[var(--color-accent)] sm:text-sm">
                    {syn.flags}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4 text-xs lg:justify-end">
                  <span className="text-[var(--color-muted)] group-hover:text-[var(--color-ink-2)]">
                    # {preset.description}
                  </span>
                  <span className="shrink-0 border border-[var(--color-rule-2)] px-2 py-0.5 text-[11px] text-[var(--color-ink-2)] group-hover:border-[var(--color-accent)] group-hover:bg-[var(--color-accent)] group-hover:text-[var(--color-accent-ink)]">
                    run
                  </span>
                </div>
              </motion.button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
