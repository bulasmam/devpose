export type ToolId = 'mcp' | 'cost' | 'schema' | 'prompt' | 'toon' | 'repair'

export interface RouteSeoMeta {
  id: ToolId | 'home'
  path: string
  tool: ToolId
  title: string
  description: string
  keywords: string
  h1Lead: string
  faqs: Array<{ q: string; a: string }>
}

export const SITE_ORIGIN = 'https://devpose.net'

export const ROUTE_META: RouteSeoMeta[] = [
  {
    id: 'home',
    path: '/',
    tool: 'mcp',
    title: 'DevPose — Free Client-Side AI & Agent Developer Workbench',
    description:
      'Open-source, 100% browser-side utilities for AI engineers: MCP config converter, OpenRouter prompt-cache cost calculator, OpenAI strict schema fixer, SKILL.md profiler, TOON converter, and LLM JSON repair.',
    keywords:
      'AI developer tools, MCP config converter, OpenRouter cost calculator, OpenAI strict schema fixer, JSON to TOON converter, fix broken LLM JSON, SKILL.md token counter',
    h1Lead: 'Your agent stack, audited in one local shell.',
    faqs: [
      {
        q: 'Does DevPose upload my API keys, MCP configs, or prompts to a server?',
        a: 'No. Every parser, secret redactor, JSON repair pass, TOON serializer, and schema validator runs strictly inside browser JavaScript memory. The only outbound network request is an optional browser fetch to OpenRouter public model pricing.',
      },
      {
        q: 'Which AI coding agents are supported by the MCP Config Studio?',
        a: 'Claude Code and Claude Desktop (.mcp.json), Cursor (.cursor/mcp.json), Windsurf (mcp_config.json), OpenAI Codex CLI (config.toml), and Hermes Agent (config.yaml).',
      },
      {
        q: 'Why does DevPose include TOON conversion and KV prefix linting?',
        a: 'Uniform JSON payloads and dynamic timestamps near line 1 silently multiply LLM input costs. Converting repetitive JSON arrays to TOON cuts token bloat by 30-55%, while keeping prefixes static preserves 80-90% KV prompt-cache hit rates.',
      },
    ],
  },
  {
    id: 'mcp',
    path: '/mcp-converter',
    tool: 'mcp',
    title: 'MCP Config Converter & Secret Scanner (Claude, Cursor, Codex, Hermes) | DevPose',
    description:
      'Convert MCP server configurations instantly between Claude Code .mcp.json, Cursor, Windsurf, OpenAI Codex config.toml, and Hermes YAML. Detect leaked API keys and reorder servers locally.',
    keywords:
      'MCP config converter, Claude mcp.json to Cursor, Codex config.toml MCP, Hermes agent MCP yaml, MCP secret scanner, MCP token bloat calculator',
    h1Lead: 'Convert MCP server configs & scrub leaked secrets locally.',
    faqs: [
      {
        q: 'How do I convert Claude Code .mcp.json to OpenAI Codex config.toml or Hermes YAML?',
        a: 'Paste your JSON, YAML, or TOML MCP block into the input pane, toggle or drag-reorder the servers you want to keep, and pick your target agent tab to copy or download the exact config file.',
      },
      {
        q: 'How does the MCP secret scanner protect credentials?',
        a: 'It scans env maps, HTTP headers, and CLI arguments for OpenAI, GitHub, Google, Experiential, Bearer tokens, and database password URIs, letting you redact them to ${ENV_VAR} placeholders in one click.',
      },
    ],
  },
  {
    id: 'cost',
    path: '/agent-cost-calculator',
    tool: 'cost',
    title: 'AI Agent Cost & Prompt Cache Simulator (Live OpenRouter Rates) | DevPose',
    description:
      'Model multi-turn AI agent costs using live OpenRouter pricing. Simulate system prefix overhead, per-turn context growth, KV prompt-cache hit ratios, and reasoning multipliers.',
    keywords:
      'AI agent cost calculator, prompt caching calculator, OpenRouter pricing calculator, DeepSeek vs Claude cost comparison, multi-turn LLM token cost simulator',
    h1Lead: 'Simulate multi-turn agent bills & prompt-cache savings.',
    faqs: [
      {
        q: 'Why do multi-turn coding agents cost much more than single-turn chat?',
        a: 'Every tool-call turn resends the entire system prompt, MCP schemas, and conversation history. Over 20-40 turns, quadratic context growth dominates spend unless KV prompt caching hits above 80%.',
      },
      {
        q: 'Where do the model rates come from?',
        a: 'DevPose fetches live per-token input, output, and cache-read pricing directly from the public OpenRouter /api/v1/models endpoint inside your browser, with offline fallback presets.',
      },
    ],
  },
  {
    id: 'schema',
    path: '/tool-schema-fixer',
    tool: 'schema',
    title: 'OpenAI Strict, Anthropic & Gemini Tool JSON Schema Fixer | DevPose',
    description:
      'Fix tool-calling JSON Schema errors automatically. Convert TypeScript interfaces or sample JSON into OpenAI Strict Mode, Anthropic input_schema, and Gemini functionDeclarations.',
    keywords:
      'OpenAI strict mode json schema fixer, Gemini function calling schema validator, Anthropic tool use input_schema converter, TypeScript interface to OpenAI tool schema',
    h1Lead: 'Auto-fix tool JSON schemas for OpenAI, Anthropic & Gemini.',
    faqs: [
      {
        q: 'Why does OpenAI Strict Mode reject my JSON Schema?',
        a: 'OpenAI structured outputs require additionalProperties: false on every object node and every property key listed inside required. Optional fields must be typed as ["string", "null"]. DevPose applies these fixes recursively.',
      },
      {
        q: 'Which JSON Schema keywords does Gemini reject in functionDeclarations?',
        a: 'Gemini rejects $schema, additionalProperties, default, const, $defs, and definitions inside function parameter schemas. Selecting Gemini automatically strips unsupported keys and converts const to enum.',
      },
    ],
  },
  {
    id: 'prompt',
    path: '/skill-md-profiler',
    tool: 'prompt',
    title: 'SKILL.md & System Prompt Token Profiler + KV Cache Linter | DevPose',
    description:
      'Measure system prompt, AGENTS.md, and SKILL.md token footprint across 32K-1M context windows. Catch cache-busting timestamps and UUIDs near the top of your prompt prefix.',
    keywords:
      'SKILL.md token counter, AGENTS.md analyzer, prompt cache linter, KV cache prefix invalidation checker, system prompt token breakdown',
    h1Lead: 'Profile SKILL.md token weight & catch cache-busting prefixes.',
    faqs: [
      {
        q: 'How does a single timestamp or UUID ruin LLM prompt caching?',
        a: 'Provider KV caches require an identical byte-for-byte prefix from token 0. Placing current timestamps or session UUIDs near line 1 invalidates caching for the entire instruction block beneath it.',
      },
      {
        q: 'How does Strip Dynamic Lines work?',
        a: 'It removes dynamic ISO timestamps, template date variables, and session UUIDs from the top 25 lines of your prompt while preserving every rule and formatting section intact.',
      },
    ],
  },
  {
    id: 'toon',
    path: '/toon-converter',
    tool: 'toon',
    title: 'JSON to TOON Converter & LLM Token Optimizer | DevPose',
    description:
      'Convert JSON to TOON (Token-Oriented Object Notation) and back in your browser. Cut LLM API token usage by 30-55% on structured arrays and compare JSON vs TOON vs YAML costs.',
    keywords:
      'JSON to TOON converter, TOON format online, Token-Oriented Object Notation, reduce LLM JSON tokens, TOON to JSON parser',
    h1Lead: 'Compress structured JSON into TOON & cut LLM tokens.',
    faqs: [
      {
        q: 'What is TOON (Token-Oriented Object Notation)?',
        a: 'TOON is a compact human-readable data format built for LLM prompts. It combines indentation-based objects with CSV-style tabular headers like items[3]{id,name,status}: to eliminate repeated JSON keys and braces.',
      },
      {
        q: 'How many tokens does TOON save compared to pretty JSON?',
        a: 'On uniform arrays of objects such as search chunks, telemetry logs, or database rows, TOON typically cuts token count by 35% to 55% while remaining trivial for frontier and flash models to parse.',
      },
    ],
  },
  {
    id: 'repair',
    path: '/json-repair',
    tool: 'repair',
    title: 'LLM JSON Repair & TypeScript / Zod / Pydantic Generator | DevPose',
    description:
      'Fix malformed or truncated LLM JSON output instantly: strips Markdown fences, comments, trailing commas, Python True/None literals, single quotes, and auto-closes broken brackets.',
    keywords:
      'fix broken LLM JSON, malformed JSON repair online, truncated JSON fixer, JSON to Zod schema, JSON to Pydantic v2, JSON to TypeScript interface',
    h1Lead: 'Repair broken LLM JSON & generate TS, Zod or Pydantic models.',
    faqs: [
      {
        q: 'What kinds of broken LLM JSON can DevPose repair?',
        a: 'It strips prose and markdown code fences, removes JS comments and trailing commas, converts Python True/False/None and single-quoted strings, quotes bare keys, and balances unclosed brackets caused by max_tokens truncation.',
      },
      {
        q: 'Can I generate TypeScript, Zod, or Pydantic schemas from the repaired JSON?',
        a: 'Yes. Switch the output tab between Validated JSON, TypeScript Interface, Zod Schema, and Pydantic v2 BaseModel with zero server calls.',
      },
    ],
  },
]

export function getRouteByPath(pathname: string): RouteSeoMeta {
  const clean = pathname.replace(/\/+$/, '') || '/'
  return ROUTE_META.find((r) => r.path === clean) ?? ROUTE_META[0]
}

export function getRouteByTool(tool: ToolId): RouteSeoMeta {
  return ROUTE_META.find((r) => r.id === tool) ?? ROUTE_META[0]
}
