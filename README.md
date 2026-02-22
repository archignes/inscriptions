# Inscriptions

Inscriptions is a doc-first inline clarity tool for drafting and revising writing with context-aware assistance. It combines a TipTap editor, anchored inline threads, patch tracking, and meaning checks so writers can ask better questions, refine language, and keep a transparent edit trail.

## Actions

- `ASK`: Generate AskDoc (reader-facing) and AskMe (author-facing) clarity questions for selected text.
- `EDIT`: Review patch history, sources, and entailment checks for each revision.
- `REFINE`: Generate rewrite proposals for selected text and apply the best option.
- `Export`: Download current text and open threads; use the dropdown to include history.

## Run

```bash
cd apps/doc-gym
bun dev
```

## LLM Mode

Set `OPENROUTER_API_KEY` in `apps/doc-gym/.env.local` for real model calls.

Without a key, Inscriptions runs in stub mode with realistic canned ASK/REFINE/ENTAILMENT responses.
