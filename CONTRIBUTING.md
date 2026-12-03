# Contributing to DevPose

Thanks for helping expand **DevPose** — a zero-telemetry, 100% browser-side workbench for AI and coding-agent engineers.

## Local Development

```bash
npm install
npm run dev
```

Before opening a pull request, run:

```bash
npx tsc --noEmit
npm run build
```

`npm run build` runs Vite + `scripts/postbuild-seo.mjs` to pre-render canonical HTML metadata, JSON-LD graphs, and static SSR fallbacks for every route.

## Architecture

- `src/lib/*`: Pure, stateless browser parsers, converters, validators, and estimators (`mcp.ts`, `pricing.ts`, `schema.ts`, `prompt.ts`, `toon.ts`, `repair.ts`, `rules.ts`, `sse.ts`). Keep backend uploads at zero.
- `src/tools/*`: Interactive UI panels wired cleanly to `src/lib/*`.
- `src/lib/routes.ts`: Central route table, titles, descriptions, keywords, and FAQ items.

## Design Rules (Terminal Theme)

- **Typography**: `Martian Mono` across UI, headings, and tabular metrics (`t-figure` / `tabular-nums`).
- **Palette**: Single phosphor-green luminance ramp on `#080f0a` background. Avoid off-palette rainbow accents.
- **Geometry**: Strictly `0px` square corners, crisp `1px` `--color-rule` dividers, no drop shadows, and snappy `steps(1)` hover flips.
- **Privacy**: Never send pasted configs, prompts, schemas, rules, or stream logs to any external backend.

## Checklist for Adding a New Tool

1. Implement pure parsing/conversion logic in `src/lib/<tool>.ts` and UI component in `src/tools/<Tool>.tsx`.
2. Register the `ToolId`, canonical `/<route>`, metadata, and FAQs in `src/lib/routes.ts`.
3. Add sample payloads and playbook entry in `src/lib/presets.ts`, `src/components/PresetCarousel.tsx`, and `src/components/CommandMenu.tsx`.
4. Add a 3D glyph geometry label in `src/components/GlyphArtCanvas.tsx` and wire the tab + keyboard shortcut in `src/App.tsx`.
5. Mirror the new route inside `scripts/postbuild-seo.mjs`, `public/sitemap.xml`, `public/llms.txt`, and `README.md`.
