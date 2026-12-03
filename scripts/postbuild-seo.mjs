import fs from 'node:fs'
import path from 'node:path'

const DIST_DIR = path.resolve(process.cwd(), 'dist')
const SITE_ORIGIN = 'https://devpose.net'

const ROUTES = [
  {
    path: '/',
    title: 'DevPose — Free Client-Side AI & Agent Developer Workbench',
    description:
      'Open-source, 100% browser-side workbench for AI engineers: Visual BPE Tokenizer, KV Cache Prefix Diff Debugger, Browser Repo-to-Prompt Packer, MCP Studio, OpenRouter Cost Sim, Strict Schema Fixer, TOON, JSON Repair, Agent Rules Sync & SSE Inspector.',
    keywords:
      'AI developer tools, visual BPE tokenizer o200k_base, KV prompt cache diff debugger, browser repo to prompt packer, MCP config converter, OpenRouter cost calculator, JSON to TOON, fix broken LLM JSON, CLAUDE.md to Cursor mdc',
    h1: 'Your agent stack, audited in one local shell.',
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
    path: '/mcp-converter',
    title: 'MCP Config Converter & Secret Scanner (Claude, Cursor, Codex, Hermes) | DevPose',
    description:
      'Convert MCP server configurations instantly between Claude Code .mcp.json, Cursor, Windsurf, OpenAI Codex config.toml, and Hermes YAML. Detect leaked API keys and reorder servers locally.',
    keywords:
      'MCP config converter, Claude mcp.json to Cursor, Codex config.toml MCP, Hermes agent MCP yaml, MCP secret scanner, MCP token bloat calculator',
    h1: 'MCP Config Converter & Secret Scanner',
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
    path: '/agent-cost-calculator',
    title: 'AI Agent Cost & Prompt Cache Simulator (Live OpenRouter Rates) | DevPose',
    description:
      'Model multi-turn AI agent costs using live OpenRouter pricing. Simulate system prefix overhead, per-turn context growth, KV prompt-cache hit ratios, and reasoning multipliers.',
    keywords:
      'AI agent cost calculator, prompt caching calculator, OpenRouter pricing calculator, DeepSeek vs Claude cost comparison, multi-turn LLM token cost simulator',
    h1: 'AI Agent Cost & Prompt Cache Simulator',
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
    path: '/tool-schema-fixer',
    title: 'OpenAI Strict, Anthropic & Gemini Tool JSON Schema Fixer | DevPose',
    description:
      'Fix tool-calling JSON Schema errors automatically. Convert TypeScript interfaces or sample JSON into OpenAI Strict Mode, Anthropic input_schema, and Gemini functionDeclarations.',
    keywords:
      'OpenAI strict mode json schema fixer, Gemini function calling schema validator, Anthropic tool use input_schema converter, TypeScript interface to OpenAI tool schema',
    h1: 'Tool JSON Schema Compatibility Fixer',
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
    path: '/skill-md-profiler',
    title: 'SKILL.md & System Prompt Token Profiler + KV Cache Linter | DevPose',
    description:
      'Measure system prompt, AGENTS.md, and SKILL.md token footprint across 32K-1M context windows. Catch cache-busting timestamps and UUIDs near the top of your prompt prefix.',
    keywords:
      'SKILL.md token counter, AGENTS.md analyzer, prompt cache linter, KV cache prefix invalidation checker, system prompt token breakdown',
    h1: 'SKILL.md & System Prompt Token Profiler',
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
    path: '/toon-converter',
    title: 'JSON to TOON Converter & LLM Token Optimizer | DevPose',
    description:
      'Convert JSON to TOON (Token-Oriented Object Notation) and back in your browser. Cut LLM API token usage by 30-55% on structured arrays and compare JSON vs TOON vs YAML costs.',
    keywords:
      'JSON to TOON converter, TOON format online, Token-Oriented Object Notation, reduce LLM JSON tokens, TOON to JSON parser',
    h1: 'JSON to TOON Converter & Token Optimizer',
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
    path: '/json-repair',
    title: 'LLM JSON Repair & TypeScript / Zod / Pydantic Generator | DevPose',
    description:
      'Fix malformed or truncated LLM JSON output instantly: strips Markdown fences, comments, trailing commas, Python True/None literals, single quotes, and auto-closes broken brackets.',
    keywords:
      'fix broken LLM JSON, malformed JSON repair online, truncated JSON fixer, JSON to Zod schema, JSON to Pydantic v2, JSON to TypeScript interface',
    h1: 'LLM JSON Repair & Schema Generator',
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
  {
    path: '/agent-rules-converter',
    title: 'Agent Rules Converter (CLAUDE.md, Cursor .mdc, AGENTS.md, Windsurf) | DevPose',
    description:
      'Convert coding-agent instruction files between CLAUDE.md, Cursor .cursor/rules/*.mdc with YAML frontmatter, AGENTS.md, .windsurfrules, and GitHub Copilot instructions locally.',
    keywords:
      'CLAUDE.md to Cursor mdc converter, AGENTS.md converter, Cursor rules generator, .windsurfrules to CLAUDE.md, copilot-instructions converter',
    h1: 'Agent Rules Converter & Quality Linter',
    faqs: [
      {
        q: 'How does Cursor .mdc frontmatter work when converting from CLAUDE.md?',
        a: 'Cursor rule files (.cursor/rules/*.mdc) require a YAML header containing description, globs, and alwaysApply. DevPose lets you edit those fields live while keeping your Markdown rules unchanged.',
      },
      {
        q: 'What does the Agent Rules quality linter check?',
        a: 'It warns when instructions exceed 2,500 tokens, detects vague filler phrases like "write clean code", and checks whether explicit verification commands and agent prohibitions are present.',
      },
    ],
  },
  {
    path: '/sse-stream-inspector',
    title: 'AI SSE Stream Inspector & Tool-Call Reassembler (OpenAI, Anthropic, Gemini) | DevPose',
    description:
      'Paste raw text/event-stream SSE chunks from OpenAI, Anthropic Messages, Gemini, or OpenRouter to reassemble streamed text, reasoning traces, and fragmented tool-call JSON locally.',
    keywords:
      'SSE stream inspector, OpenAI tool_calls stream debugger, Anthropic input_json_delta parser, LLM text/event-stream viewer, Gemini SSE chunk reassembler',
    h1: 'AI SSE Stream Inspector & Tool-Call Reassembler',
    faqs: [
      {
        q: 'Which streaming formats does the AI SSE Stream Inspector decode?',
        a: 'It auto-detects OpenAI Chat Completions and Responses API SSE frames, Anthropic Messages SSE events (thinking_delta, text_delta, input_json_delta), Gemini candidate chunks, and NDJSON lines.',
      },
      {
        q: 'How are fragmented streaming tool-call arguments reconstructed?',
        a: 'Partial tool argument deltas are stitched by tool index or block ID, validated with JSON.parse, and formatted side-by-side with full token usage and stop reasons.',
      },
    ],
  },
  {
    path: '/bpe-tokenizer',
    title: 'Visual BPE Tokenizer (o200k_base & cl100k_base Token Counter) | DevPose',
    description:
      'Count exact o200k_base (GPT-4o/4.1/5) and cl100k_base BPE tokens directly in browser RAM. Inspect color-coded token boundaries, exact token IDs, and UTF-8 bytes without sending text anywhere.',
    keywords:
      'BPE tokenizer online, o200k_base token counter, cl100k_base tokenizer, tiktokenizer privacy alternative, visual LLM token boundary inspector',
    h1: 'Visual BPE Tokenizer (o200k_base & cl100k_base)',
    faqs: [
      {
        q: 'Are token counts exact or rough estimates?',
        a: 'They use the real BPE merge tables from gpt-tokenizer (o200k_base and cl100k_base) lazily loaded inside browser memory, yielding exact token IDs and byte-level boundaries.',
      },
      {
        q: 'How does Zero-Server Share URL work without a backend?',
        a: 'DevPose compresses your snapshot into the URL #fragment using native browser Deflate compression. Browsers never transmit URL hash fragments in HTTP requests.',
      },
    ],
  },
  {
    path: '/cache-diff',
    title: 'KV Prompt Cache Prefix Diff Debugger & Cost Waste Calculator | DevPose',
    description:
      'Compare Turn 1 vs Turn 2 prompts token-by-token using real BPE IDs to pinpoint the exact line and token where KV prompt caching broke and calculate wasted spend.',
    keywords:
      'KV prompt cache debugger, prompt caching miss analyzer, compare turn 1 turn 2 LLM prompt prefix, Claude Anthropic OpenAI cache break finder',
    h1: 'KV Prompt Cache Prefix Diff Debugger',
    faqs: [
      {
        q: 'How does the KV Cache Diff Debugger find the break point?',
        a: 'It encodes both Turn 1 and Turn 2 into exact BPE token IDs, computes the longest common token prefix, maps the divergence back to line/column, and flags timestamps, UUIDs, or shuffled tool arrays.',
      },
      {
        q: 'How is wasted spend per 10k turns calculated?',
        a: 'Every Turn 1 token past the break point loses its KV cache read discount (for example $3.00 vs $0.30/1M on Claude Sonnet 4.6), multiplying cost across thousands of agent loops.',
      },
    ],
  },
  {
    path: '/repo-packer',
    title: 'Browser Repo-to-Prompt Packer (XML, Markdown, Exact BPE Tokens) | DevPose',
    description:
      'Drop any local code folder to pack it into a clean XML, Markdown, or token-tree prompt directly in browser RAM. Auto-skips node_modules, .git, lockfiles, binaries, and .env secrets.',
    keywords:
      'repo to prompt browser tool, online repomix alternative zero upload, codebase to XML for Claude, pack local folder tokens for LLM',
    h1: 'Browser Repo-to-Prompt Packer',
    faqs: [
      {
        q: 'Are my local source files ever uploaded when using Repo Packer?',
        a: 'Never. Chromium/Firefox folder selection and drag-and-drop APIs read files strictly inside browser memory, auto-skipping .git, node_modules, binaries, and .env secret files.',
      },
      {
        q: 'Which output formats are supported?',
        a: 'Export frontier-optimized XML (<repository><directory_tree><files>), fenced Markdown sections, or a compact token-weight manifest with context window fit meters (128K, 200K, 1M).',
      },
    ],
  },
]

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function buildJsonLd(route) {
  const canonical = `${SITE_ORIGIN}${route.path === '/' ? '' : route.path}`
  const graph = [
    {
      '@type': 'WebSite',
      '@id': `${SITE_ORIGIN}/#website`,
      name: 'DevPose',
      url: SITE_ORIGIN,
      description: ROUTES[0].description,
    },
    {
      '@type': 'SoftwareApplication',
      name: route.title.replace(' | DevPose', ''),
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'Web Browser',
      isAccessibleForFree: true,
      url: canonical,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
    },
    {
      '@type': 'FAQPage',
      mainEntity: route.faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: f.a,
        },
      })),
    },
  ]

  if (route.path !== '/') {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'DevPose', item: SITE_ORIGIN },
        { '@type': 'ListItem', position: 2, name: route.h1, item: canonical },
      ],
    })
  }

  return `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph,
  })}</script>`
}

function buildSsrFallback(route) {
  const faqHtml = route.faqs
    .map((f) => `<dt>${escapeHtml(f.q)}</dt><dd>${escapeHtml(f.a)}</dd>`)
    .join('')
  const navLinks = ROUTES.map(
    (r) => `<a href="${r.path}">${escapeHtml(r.h1)}</a>`
  ).join(' | ')

  return `<main style="max-width:960px;margin:40px auto;padding:20px;font-family:monospace;color:#e4f5e8"><h1>${escapeHtml(route.h1)}</h1><p>${escapeHtml(route.description)}</p><nav>${navLinks}</nav><dl>${faqHtml}</dl></main>`
}

const templatePath = path.join(DIST_DIR, 'index.html')
const template = fs.readFileSync(templatePath, 'utf8')

for (const route of ROUTES) {
  const canonical = `${SITE_ORIGIN}${route.path === '/' ? '' : route.path}`
  let html = template
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(route.title)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
      `<meta name="description" content="${escapeHtml(route.description)}" />`
    )
    .replace(
      /<meta\s+name="keywords"\s+content="[^"]*"\s*\/?>/,
      `<meta name="keywords" content="${escapeHtml(route.keywords)}" />`
    )
    .replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/,
      `<link rel="canonical" href="${canonical}" />`
    )
    .replace(
      /<link\s+rel="alternate"\s+hreflang="en"\s+href="[^"]*"\s*\/?>/,
      `<link rel="alternate" hreflang="en" href="${canonical}" />`
    )
    .replace(
      /<link\s+rel="alternate"\s+hreflang="x-default"\s+href="[^"]*"\s*\/?>/,
      `<link rel="alternate" hreflang="x-default" href="${canonical}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/,
      `<meta property="og:title" content="${escapeHtml(route.title)}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/,
      `<meta property="og:description" content="${escapeHtml(route.description)}" />`
    )
    .replace(
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/,
      `<meta property="og:url" content="${canonical}" />`
    )
    .replace('</head>', `  ${buildJsonLd(route)}\n  </head>`)
    .replace('<div id="root"></div>', `<div id="root">${buildSsrFallback(route)}</div>`)

  if (route.path === '/') {
    fs.writeFileSync(path.join(DIST_DIR, 'index.html'), html, 'utf8')
  } else {
    const outDir = path.join(DIST_DIR, route.path.replace(/^\//, ''))
    fs.mkdirSync(outDir, { recursive: true })
    fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8')
  }
}

console.log(`Pre-rendered ${ROUTES.length} static SEO routes into dist/`)
