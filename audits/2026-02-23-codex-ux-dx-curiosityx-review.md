# Codex Review: UX, DX, CuriosityX

**Date:** 2026-02-23
**Model:** gpt-5.3-codex (via codex exec)
**Scope:** Full repo review across three lenses

## Status Key

- [x] = addressed
- [ ] = open

---

## UX

- [ ] The interaction model is powerful but initially opaque: the editor starts non-editable in reading mode (`Editor.tsx:86`) and the floating actions only render when navigator focus is active (`FloatingToolbar.tsx:57`), so first-time users can momentarily read this as "not ready to type."
- [ ] Toolbar discoverability is moderate, not strong: actions are icon-only and shortcut hints are only visible on hover (`FloatingToolbar.tsx:37`, `:40`).
- [ ] There is intent drift between design docs and runtime actions: DESIGN describes `Comment/Refine/Ask/Edit`, but runtime also exposes `Process comments` on the floating rail (`FloatingToolbar.tsx:108`), which changes the perceived core model.
- [ ] The right-side panel feels dense because it multiplexes summary, threads list, thread detail, and action UIs in one slot (`page.tsx:368`, `:414`, `:552`).
- [x] ~~"Thread sidebar" currently feels less explicit than expected: a dedicated `ThreadSidebar` exists but is unused.~~ **Deleted in 34f6f84.**
- [ ] First-time guidance exists but is easy to miss: shortcut help is behind a small `?` button and command palette only offers mode toggle, so core concepts are learned mostly by discovery.

## DX

- [x] ~~Hook responsibilities overlap: `useLLM` and `useThreads` both cover ask-related network behavior, and entailment logic appears in both `useLLM` and `usePatches`.~~ **Removed orphaned generateAsk/checkEntailment from useLLM in 34f6f84.**
- [ ] Integration complexity is centralized in `page.tsx` (~900 lines), combining orchestration, state transitions, and large conditional rendering.
- [ ] API route organization is consistent, but validation rigor is uneven: `process-comments` validates with Zod, while `ask/refine/threads` mostly trust cast payloads.
- [x] ~~Contract mismatch: route context asks for `3-8` questions, but core ask prompt/parser enforce `2-3`.~~ **Extracted ASK_QUESTION_LIMIT config in 34f6f84.**
- [x] ~~Dead-path signal: `ThreadSidebar` is present but not used.~~ **Deleted in 34f6f84.**
- [x] ~~page.tsx manually converts camelCase→snake_case before passing to hooks.~~ **Moved conversion into hooks in 34f6f84.**

### Additional DX findings (from exploration, not in original Codex output)

- [ ] Hook error handling: all hooks have try/finally but no error state — failed requests silently leave stale state.
- [ ] `currentDocIdRef` exists to work around a closure issue in `handlePatch` — could use useCallback with proper deps instead.
- [ ] `handleRefineGenerate` runs `llmState.generateRefine` and `threadState.createRefine` in parallel with no error recovery — if one fails, state is inconsistent.
- [ ] `includeAskComments`/`includeRefineComments` toggles reset when switching actions (no preference persistence).

## CuriosityX

- [ ] The ASK prompt strongly supports reflective inquiry: it explicitly targets assumptions, interpretation choices, intent, and missing context (`ask.ts:18`).
- [ ] REFINE is framed more as correction/optimization than curiosity: "improve writing clarity" and "keep intent" plus UI CTA "Generate proposals" steer toward fixing.
- [ ] AskMe exists as a curiosity-oriented mode in UI, but implementation is just appended textual context in the same ask pipeline, so experiential differentiation is limited.
- [ ] Comment processing introduces reflective artifacts (assumptions, tradeoffs, open questions) that do invite deeper thinking about intent and consequences.
- [ ] Entailment framing reinforces epistemic awareness of edits (preserved vs changed meaning), which supports curiosity about what revisions actually do semantically.
- [ ] The inscription metaphor partially lands through anchored thread marks + patch trail + export markers, but in-UI vocabulary stays mostly operational ("threads," "process," "patches"), so the metaphor is present but subdued.
