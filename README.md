# DevPose — Client-Side AI & Agent Developer Workbench

[![Utilities: 11](https://img.shields.io/badge/Utilities-11%20Local%20Tools-9af8ac.svg)](#11-browser-native-utilities)
[![BPE Engine: Exact](https://img.shields.io/badge/BPE-o200k%20%2B%20cl100k-63c27b.svg)](#exact-bpe--zero-server-sharing)
[![License: MIT](https://img.shields.io/badge/License-MIT-9af8ac.svg)](LICENSE)
[![100% Client-Side](https://img.shields.io/badge/Privacy-100%25%20Browser%20RAM-2c593b.svg)](#privacy)

**Live App:** [devpose.net](https://devpose.net) · **Source:** [github.com/bulasmam/devpose](https://github.com/bulasmam/devpose) · **LLMs Index:** [devpose.net/llms.txt](https://devpose.net/llms.txt)

DevPose is a fast, zero-telemetry, 100% browser-side toolkit built for AI engineers and coding-agent workflows. Inspect exact `o200k_base`/`cl100k_base` BPE tokens, debug KV prompt-cache breaks, pack local repos into XML/Markdown prompts, convert MCP/agent configs, repair truncated LLM JSON, and reassemble SSE streams — all strictly in browser RAM without uploading anything to a server.

## 11 Browser-Native Utilities

| Key | Tool | Live Permalink | What It Does |
| --- | --- | --- | --- |
| `1` | **MCP Config Studio** | [devpose.net/mcp-converter](https://devpose.net/mcp-converter) | Convert between Claude Code (`.mcp.json`), Cursor, Windsurf, Codex CLI (`config.toml`), and Hermes (`config.yaml`), drag-reorder servers, estimate context bloat, and redact plaintext API keys to `${ENV_VAR}`. |
| `2` | **Agent Cost & Cache Simulator** | [devpose.net/agent-cost-calculator](https://devpose.net/agent-cost-calculator) | Model multi-turn agent loops with live OpenRouter `/api/v1/models` pricing, KV prompt-cache hit ratios, prefix size, per-turn growth, and reasoning multipliers. |
| `3` | **Tool Schema Fixer** | [devpose.net/tool-schema-fixer](https://devpose.net/tool-schema-fixer) | Convert TypeScript interfaces or sample JSON and recursively auto-fix schemas for OpenAI Strict Mode, Anthropic `input_schema`, and Gemini `functionDeclarations`. |
| `4` | **`SKILL.md` / `AGENTS.md` Profiler** | [devpose.net/skill-md-profiler](https://devpose.net/skill-md-profiler) | Measure per-section token footprints across `32K`–`1M` context windows, drag-load files, and strip prefix-cache-busting timestamps or UUIDs near line 1. |
| `5` | **JSON ↔ TOON Optimizer** | [devpose.net/toon-converter](https://devpose.net/toon-converter) | Bidirectional JSON ↔ TOON (Token-Oriented Object Notation) converter with JSON vs. YAML vs. TOON token reduction metrics and `$USD / 1M calls` savings estimates. |
| `6` | **LLM JSON Repair & Schema Gen** | [devpose.net/json-repair](https://devpose.net/json-repair) | Strip markdown fences, comments, trailing commas, Python `True`/`False`/`None`, single quotes, and auto-close truncated brackets — then emit JSON, TypeScript, Zod, or Pydantic v2. |
| `7` | **Agent Rules Sync** | [devpose.net/agent-rules-converter](https://devpose.net/agent-rules-converter) | Sync rules between `CLAUDE.md`, Cursor `.cursor/rules/project.mdc` (with live YAML frontmatter editor), `AGENTS.md`, `.windsurfrules`, and `.github/copilot-instructions.md` + quality lint. |
| `8` | **AI SSE Stream Inspector** | [devpose.net/sse-stream-inspector](https://devpose.net/sse-stream-inspector) | Paste or drop raw `text/event-stream` logs from OpenAI, Anthropic Messages, Gemini, or OpenRouter to reassemble assistant text, reasoning traces, and fragmented tool-call JSON payloads. |
| `9` | **Visual BPE Tokenizer** | [devpose.net/bpe-tokenizer](https://devpose.net/bpe-tokenizer) | Inspect exact `o200k_base` & `cl100k_base` BPE token slices, integer IDs, cross-encoding delta, UTF-8 bytes, and copy zero-server `#s=` share links. |
| `0` | **KV Cache Prefix Diff Debugger** | [devpose.net/cache-diff](https://devpose.net/cache-diff) | Diff Turn 1 vs Turn 2 prompts token-by-token using real BPE IDs to locate the exact line/token where prompt caching broke and calculate wasted spend per 10k turns. |
| `r` | **Browser Repo-to-Prompt Packer** | [devpose.net/repo-packer](https://devpose.net/repo-packer) | Pick or drag-and-drop a local codebase folder directly in the browser to emit XML, Markdown, or token-tree prompts with `.git`, `node_modules`, binaries, and `.env` auto-skipped. |

## Exact BPE & Zero-Server Sharing

- **Real BPE Engine (`gpt-tokenizer`):** Lazily loads `o200k_base` and `cl100k_base` merge tables on demand so initial page loads stay fast while counting/diffing tokens with byte-level accuracy.
- **Zero-Server URL `#s=` Sharing:** Uses native browser `CompressionStream('deflate-raw')` inside URL hash fragments (`#s=z....`), which browsers never transmit in HTTP requests.

## Keyboard Shortcuts

- `1`–`9`, `0`, `r`: Switch directly between all 11 utilities (when focus is outside text inputs)
- `⌘K` / `Ctrl+K`: Open the command palette to jump to any tool or load sample playbooks

## Local Development & Tests

```bash
git clone https://github.com/bulasmam/devpose.git
cd devpose
npm install
npm run dev
```

Run tests, type-check, and static SEO build:

```bash
npm test
npx tsc --noEmit
npm run build
```

## Production Build & Self-Hosting (Docker / Nginx)

```bash
npm run build
docker compose -f deploy/compose.yaml up -d --build
```

`npm run build` compiles the code-split React/Vite bundle and executes `scripts/postbuild-seo.mjs` to emit 12 static pre-rendered HTML routes with canonical URLs, JSON-LD graphs (`WebSite`, `SoftwareApplication`, `FAQPage`, `BreadcrumbList`), and SSR fallback markup.

## Privacy

Every parser, BPE tokenizer, KV cache diff pass, folder packer, secret scanner, TOON serializer, rule converter, SSE stream reassembler, and JSON repair pass executes strictly inside browser JavaScript memory. Zero cookies, zero analytics beacons, and zero user payloads leave your machine. The sole optional outbound call is a client-side `GET https://openrouter.ai/api/v1/models` request inside the Cost Simulator to sync public model rates (with built-in offline presets).

## Contributing & License

Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines. Licensed under the [MIT License](LICENSE).
