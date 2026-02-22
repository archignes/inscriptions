# CHANGES

## v0 Prototype Build

- Created Bun workspace monorepo at `inscriptions/` with root workspace config and strict shared TypeScript base config.
- Implemented `@inscriptions/core` with:
  - Zod schemas for documents, threads, anchors, and patches
  - Prompt formatters/parsers for ASK, REFINE, and entailment flows
  - OpenRouter-backed LLM adapter with automatic stub fallback
  - Markdown exporter including inline thread markers, open threads, and full edit history
- Implemented `apps/doc-gym` Next.js 15 app with React 19, Tailwind v4, TipTap editor, and workspace dependency on `@inscriptions/core`.
- Added Bun SQLite persistence layer (`bun:sqlite`) with tables and helpers for documents, threads, and patches.
- Added API routes for documents, threads, patches, ask, refine, entailment, and markdown export.
- Added custom TipTap extensions:
  - `threadMark` for inline thread highlights and active thread focus
  - `patchTracker` for debounced text patch emission
- Added UI components and hooks for:
  - document CRUD and selection
  - action modes (ASK/EDIT/REFINE)
  - ask thread generation and status updates
  - patch timeline and entailment checks
  - refine proposals with inline diff rendering and apply flow
  - thread sidebar overlay
- Added root README for usage and dogfooding seed content.
