# DevPose — Client-Side AI & Agent Developer Toolkit

[![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](LICENSE)
[![100% Client-Side](https://img.shields.io/badge/Privacy-100%25%20Client--Side-10b981.svg)](#privacy)

**Live at [devpose.net](https://devpose.net)** · **GitHub: [github.com/bulasmam/devpose](https://github.com/bulasmam/devpose)**

DevPose is a fast, zero-telemetry, 100% browser-side workbench built for AI and coding-agent engineers. Paste configs, tool schemas, or `SKILL.md` prompts without leaking credentials or sending payloads to any backend server.

## Included Tools

1. **MCP Config Studio** (`/mcp-converter`)
   - Convert seamlessly between **Claude Code / Desktop (`.mcp.json`)**, **Cursor (`.cursor/mcp.json`)**, **Windsurf**, **OpenAI Codex CLI (`config.toml`)**, and **Hermes Agent (`config.yaml`)**.
   - Reorder or disable MCP servers via drag-and-drop and estimate initial context bloat.
   - Detects plaintext API keys (`sk-`, `xpl_`, `ghp_`, `AIza`, `Bearer`, DB URIs) with 1-click `${ENV_VAR}` redaction.

2. **Agent Cost & Cache Simulator** (`/agent-cost-calculator`)
   - Pulls live pricing directly in the browser from the OpenRouter `/api/v1/models` catalog (with offline presets).
   - Models multi-turn agent loops: prefix size, per-turn context growth, **prompt-cache hit ratio**, and **reasoning/thinking verbosity** vs. uncached cost.

3. **Tool & JSON Schema Compatibility Fixer** (`/tool-schema-fixer`)
   - Accepts raw JSON examples, JSON Schemas, or TypeScript interfaces.
   - Audits and auto-fixes schemas for **OpenAI Strict Mode** (`additionalProperties: false`, `required` coverage, nullable optional fields), **Anthropic Tool Use**, and **Gemini Function Calling** (strips unsupported `$schema`, `default`, `additionalProperties`, `const`).

4. **`SKILL.md` / `AGENTS.md` Token & Cache Profiler** (`/skill-md-profiler`)
   - Breaks down token footprints per Markdown section across `32K`, `128K`, `200K`, and `1M` context windows.
   - Flags and strips prefix-cache-busting dynamic values (timestamps, `{{date}}`, UUIDs) near the top of system instructions.

5. **JSON ↔ TOON Token Optimizer** (`/toon-converter`)
   - Bidirectional converter between JSON and **TOON (Token-Oriented Object Notation)** with live JSON vs. YAML vs. TOON token reduction metrics.

6. **LLM JSON Repair & Schema Generator** (`/json-repair`)
   - Repairs malformed or truncated LLM JSON (markdown fences, comments, trailing commas, single quotes, Python `True`/`False`/`None`, unclosed brackets) and emits **TypeScript**, **Zod**, or **Pydantic v2** models.

## Local Development

```bash
npm install
npm run dev
```

## Production Build & Docker

```bash
npm run build
docker compose -f deploy/compose.yaml up -d --build
```

## Privacy

All parsing, token estimation, secret scanning, and schema rewriting run strictly in browser memory. The only external network call is an optional client-side `GET https://openrouter.ai/api/v1/models` request inside the Cost Simulator to load public model pricing.

## License

[MIT](LICENSE)
