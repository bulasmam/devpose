# DevPose — Client-Side AI & Agent Developer Workbench

[![Utilities: 8](https://img.shields.io/badge/Utilities-8%20Local%20Tools-9af8ac.svg)](#8-browser-native-utilities)
[![License: MIT](https://img.shields.io/badge/License-MIT-9af8ac.svg)](LICENSE)
[![100% Client-Side](https://img.shields.io/badge/Privacy-100%25%20Browser%20RAM-2c593b.svg)](#privacy)

**Live App:** [devpose.net](https://devpose.net) · **Source:** [github.com/bulasmam/devpose](https://github.com/bulasmam/devpose) · **LLMs Index:** [devpose.net/llms.txt](https://devpose.net/llms.txt)

DevPose is a fast, zero-telemetry, 100% browser-side toolkit built for AI engineers and coding-agent workflows. Convert configs, lint rules, compress payloads, repair truncated JSON, simulate prompt-cache spend, and reassemble SSE streams — all locally in browser RAM without uploading secrets to a third-party server.

## 8 Browser-Native Utilities

| Key | Tool | Live Permalink | What It Does |
| --- | --- | --- | --- |
| `1` | **MCP Config Studio** | [devpose.net/mcp-converter](https://devpose.net/mcp-converter) | Convert between Claude Code (`.mcp.json`), Cursor, Windsurf, Codex CLI (`config.toml`), and Hermes (`config.yaml`), reorder/toggle servers via drag-and-drop, estimate token bloat, and redact plaintext API keys to `${ENV_VAR}`. |
| `2` | **Agent Cost & Cache Simulator** | [devpose.net/agent-cost-calculator](https://devpose.net/agent-cost-calculator) | Model multi-turn agent loops with live OpenRouter `/api/v1/models` pricing, KV prompt-cache hit ratios, prefix size, per-turn growth, and reasoning multipliers. |
| `3` | **Tool Schema Fixer** | [devpose.net/tool-schema-fixer](https://devpose.net/tool-schema-fixer) | Convert TypeScript interfaces or sample JSON and recursively auto-fix schemas for OpenAI Strict Mode, Anthropic `input_schema`, and Gemini `functionDeclarations`. |
| `4` | **`SKILL.md` / `AGENTS.md` Profiler** | [devpose.net/skill-md-profiler](https://devpose.net/skill-md-profiler) | Measure per-section token footprints across `32K`–`1M` context windows and strip prefix-cache-busting timestamps or UUIDs near line 1. |
| `5` | **JSON ↔ TOON Optimizer** | [devpose.net/toon-converter](https://devpose.net/toon-converter) | Bidirectional JSON ↔ TOON (Token-Oriented Object Notation) converter with JSON vs. YAML vs. TOON token reduction metrics and `$USD / 1M calls` savings estimates. |
| `6` | **LLM JSON Repair & Schema Gen** | [devpose.net/json-repair](https://devpose.net/json-repair) | Strip markdown fences, comments, trailing commas, Python `True`/`False`/`None`, single quotes, and auto-close truncated brackets — then emit JSON, TypeScript, Zod, or Pydantic v2. |
| `7` | **Agent Rules Sync** | [devpose.net/agent-rules-converter](https://devpose.net/agent-rules-converter) | Sync rules between `CLAUDE.md`, Cursor `.cursor/rules/project.mdc` (with live YAML frontmatter editor), `AGENTS.md`, `.windsurfrules`, and `.github/copilot-instructions.md` + quality lint. |
| `8` | **AI SSE Stream Inspector** | [devpose.net/sse-stream-inspector](https://devpose.net/sse-stream-inspector) | Paste raw `text/event-stream` logs from OpenAI, Anthropic Messages, Gemini, or OpenRouter to reassemble assistant text, reasoning traces, and fragmented tool-call JSON payloads. |

## Keyboard Shortcuts

- `1`–`8`: Switch directly between utilities (when focus is outside text inputs)
- `⌘K` / `Ctrl+K`: Open the command palette to jump to any tool or load sample playbooks

## Local Development

```bash
git clone https://github.com/bulasmam/devpose.git
cd devpose
npm install
npm run dev
```

## Production Build & Self-Hosting (Docker / Nginx)

```bash
npx tsc --noEmit
npm run build
docker compose -f deploy/compose.yaml up -d --build
```

`npm run build` compiles the React/Vite bundle and executes `scripts/postbuild-seo.mjs` to emit static per-route HTML shells with canonical URLs, JSON-LD graphs (`WebSite`, `SoftwareApplication`, `FAQPage`, `BreadcrumbList`), and SSR fallback markup.

## Privacy

Every parser, secret scanner, TOON serializer, rule converter, SSE stream reassembler, and JSON repair pass executes strictly inside browser JavaScript memory. Zero cookies, zero analytics beacons, and zero user payloads leave your machine. The sole optional outbound call is a client-side `GET https://openrouter.ai/api/v1/models` request inside the Cost Simulator to sync public model rates (with built-in offline presets).

## Contributing & License

Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines. Licensed under the [MIT License](LICENSE).
