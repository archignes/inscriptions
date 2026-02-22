# CODEX BUILD TASK — Inscriptions: Comment → LLM Pipeline (v0)
# Linear: DEV-2020 (parent: DEV-1963, resolves design question DEV-2018)

## IMPORTANT: Tech stack correction
The spec below references "Prisma + SQLite" but the actual codebase uses **better-sqlite3 with raw SQL** (no ORM). All database operations are in `apps/doc-gym/src/lib/db.ts`. Adapt the data model additions to match this pattern — add CREATE TABLE statements and query functions in db.ts, NOT Prisma schema files.

## Existing codebase file listing (read these first)
```
apps/doc-gym/src/app/page.tsx                         # Main page component — state management, handlers
apps/doc-gym/src/app/api/ask/route.ts                 # Ask endpoint
apps/doc-gym/src/app/api/refine/route.ts              # Refine endpoint
apps/doc-gym/src/app/api/entailment/route.ts          # Entailment check endpoint
apps/doc-gym/src/app/api/documents/[id]/threads/route.ts  # Document threads
apps/doc-gym/src/app/api/threads/[id]/route.ts        # Thread CRUD
apps/doc-gym/src/app/api/documents/[id]/patches/route.ts  # Document patches
apps/doc-gym/src/app/api/documents/[id]/route.ts      # Document CRUD
apps/doc-gym/src/app/api/documents/route.ts           # Document list
apps/doc-gym/src/app/api/export/[id]/route.ts         # Export endpoint
apps/doc-gym/src/components/Editor.tsx                 # TipTap editor wrapper
apps/doc-gym/src/components/FloatingToolbar.tsx        # Floating action toolbar
apps/doc-gym/src/components/ThreadSidebar.tsx          # Thread panel sidebar
apps/doc-gym/src/components/DiffView.tsx               # Diff display component
apps/doc-gym/src/components/DocumentList.tsx           # Document list
apps/doc-gym/src/components/panels/AskPanel.tsx        # Ask action panel
apps/doc-gym/src/components/panels/EditPanel.tsx       # Edit/patch history panel
apps/doc-gym/src/components/panels/RefinePanel.tsx     # Refine action panel
apps/doc-gym/src/hooks/useDocument.ts                  # Document state hook
apps/doc-gym/src/hooks/useLLM.ts                      # LLM call hook
apps/doc-gym/src/hooks/usePatches.ts                   # Patch tracking hook
apps/doc-gym/src/hooks/useThreads.ts                   # Thread management hook
apps/doc-gym/src/lib/db.ts                             # Database (better-sqlite3, raw SQL)
apps/doc-gym/src/lib/cn.ts                             # classnames utility
apps/doc-gym/src/lib/extract-text.ts                   # Text extraction
apps/doc-gym/src/extensions/navigator.ts               # TipTap navigator extension (j/k/Tab/Enter)
apps/doc-gym/src/extensions/patch-tracker.ts           # TipTap patch tracking extension
apps/doc-gym/src/extensions/thread-mark.ts             # TipTap thread highlight marks
apps/doc-gym/src/styles/editor.css                     # Editor styles (thread highlights, focus)
apps/doc-gym/src/styles/globals.css                    # Global CSS (dark theme, CSS vars)
packages/core/src/index.ts                             # Core barrel export
packages/core/src/llm/adapter.ts                       # LLM adapter (OpenRouter + stubs)
packages/core/src/llm/stub.ts                          # Stub responses for offline dev
packages/core/src/llm/index.ts                         # LLM barrel
packages/core/src/prompts/ask.ts                       # Ask prompt + parser
packages/core/src/prompts/entailment.ts                # Entailment prompt + parser
packages/core/src/prompts/refine.ts                    # Refine prompt + parser
packages/core/src/prompts/index.ts                     # Prompts barrel
packages/core/src/schemas/anchor.ts                    # Anchor range schema (zod)
packages/core/src/schemas/document.ts                  # Document schema (zod)
packages/core/src/schemas/patch.ts                     # Patch event schema (zod)
packages/core/src/schemas/thread.ts                    # Thread schema (zod)
packages/core/src/schemas/index.ts                     # Schemas barrel
packages/core/src/export/index.ts                      # Export barrel
packages/core/src/export/markdown.ts                   # Markdown export
```

## Key architecture notes
- **No Prisma.** Database is better-sqlite3. Schema defined as CREATE TABLE in db.ts:initDb(). All queries are raw SQL.
- **Thread schema** already has `status: 'open' | 'pinned' | 'resolved'` — use 'open' for comment processing.
- **Thread kind** is `'ask' | 'refine' | 'comment'` — only `comment` threads should be processed.
- **LLM adapter** is in packages/core/src/llm/adapter.ts. Uses OpenRouter via Vercel AI SDK. Stubs available when no API key.
- **PatchEvent.source** is `'user-edit' | 'refine-apply' | 'initial'` — add `'comment-process'` for patches from comment processing.
- **Navigator extension** manages reading/editing modes with j/k navigation. Actions fire via `onAction` callback.
- **FloatingToolbar** shows action buttons for the focused unit. Add "Process comments" entry point here too.
- **ThreadSidebar** shows threads grouped by kind. Add "Process (N open)" button in its header.
- **Dark theme** — all UI uses CSS custom properties from globals.css. Match existing design language.

## What NOT to do
1. Do NOT convert to Prisma — keep better-sqlite3 pattern
2. Do NOT add authentication
3. Do NOT auto-apply patches — they must be user-reviewed
4. Do NOT generate patches for blocks without open comments
5. Do NOT rewrite global document content
6. Do NOT add new package dependencies unless absolutely necessary (zod is already available)
7. Do NOT break existing Ask/Refine/Edit flows
8. Do NOT modify the navigator extension's keyboard shortcuts beyond what's needed

## Verification steps
1. `bun install` succeeds
2. `bun dev` starts without errors (from apps/doc-gym/)
3. Creating comments still works as before
4. Ask/Refine panels show "Including N comments" when open comments exist nearby
5. "Process comments" button appears in ThreadSidebar header with open comment count
6. Processing returns meta note + patches (test with stubs if no API key)
7. Patch queue shows diffs with apply/reject controls
8. Applying a patch updates the editor document
9. Export includes comment run results

---

You are extending our doc-first "Inscriptions" prototype. Today, comments are anchored threads on text ranges; they accumulate in a Threads panel and can be resolved, but are inert. We want to add an LLM pipeline that can turn **open comments** into **suggested patches** on the **blocks that have those open comments**, plus a **meta changes note**. Patches are suggestions (queued), not committed/applied automatically.

## Product intent (v0)
- The document is the primary surface.
- Users leave 5–10 anchored comments across a doc.
- Then they want the LLM to "do something with them" — primarily: propose rewrites addressing those comments, *but only for commented blocks*.
- Output is for "me tomorrow / teammate": concise, actionable, exportable.

## Core decision (locked)
- Only **OPEN comments** are included.
- Only generate **PATCHES for blocks that have open comments**.
- Always return a **Meta changes note** summarizing themes + entailments + assumptions/tradeoffs/open questions.
- No automatic global rewrites or patches on untouched blocks.

## Three interaction modes (A/B/C unified via one action with scope)
We want one "Process comments…" action with a scope selector that covers:
- Scope = **This thread** (per-comment / Option C)
- Scope = **This section** (comments in same heading section; practical mid-scope)
- Scope = **All open comments** (global batch / Option A)
Additionally, existing Ask/Refine actions become comment-aware (Option B), but NOT invisible:
- Ask/Refine should include relevant nearby comments **with a visible "Including X comments" chip and toggle**.

Build in this order:
1) Comment-aware Ask/Refine (B)
2) Process comments… (A/C unified) with Patch Queue + Meta note
3) Export additions for processed output

## Tech constraints
- Next.js App Router + TypeScript
- TipTap (ProseMirror)
- better-sqlite3 (NOT Prisma) — raw SQL in db.ts
- No auth (v0)
- LLM adapter behind env vars; if missing, use stubs so flows still work
- Responses should be JSON, validated with zod

---

# FEATURES TO BUILD

## 1) Comment-aware Ask/Refine (B)
### Behavior
When user highlights a span and runs Ask or Refine:
- Include open comments that overlap the selection's block OR are anchored within the same block.
- Optionally include comments in the same heading section (if you have headings in doc outline).
- Show UI indicator: "Including N open comments" with a toggle to exclude.

### UI
- Ask modal: question box + mode toggle:
  - AskDoc: user asks a question; LLM replies anchored
  - AskMe: user asks LLM to ask clarifying questions; LLM returns 3–8 questions + guessed understanding + relevant tradeoffs/assumptions
- Refine modal: scope selector:
  - Selected span (default)
  - Current block/paragraph
  - Instruction presets + free text
- Ensure any included comments are displayed (at least as snippets) inside the modal so user understands context.

## 2) "Process comments…" action (A/C unified)
### Placement
- Threads panel header: `Process (N open)` button
- Also add per-thread quick action (optional): `Process this thread` (can just open the same modal with scope preset)

### Modal inputs
- Scope:
  - This thread
  - This section
  - All open
- Goal:
  - Rewrite to address comments (primary)
  - Turn into tasks/issues (secondary; implement if easy, otherwise stub and leave a TODO)
  - Summarize themes (meta-only; should still output meta note)
- Style:
  - "Keep voice"
  - "Make clearer"
  - "Make more specific"
  - "Shorten"
  - Free-text guidance

### Output requirements
- Always return:
  1) `meta_change_note` (single object)
  2) `patches[]` (ONLY for blocks with open comments within the chosen scope)
- `patches` must be *suggestions*, queued for user review.

### Patch queue UI
- Show a list of patches with:
  - block snippet + comment count
  - diff preview (simple textual diff acceptable)
  - rationale
  - checkboxes: Apply
- Buttons:
  - Apply selected
  - Apply all
- When a patch is applied:
  - create a PatchEvent in DB
  - optionally offer: "Resolve the comments covered by this patch" (checkbox)
- Patches are never "committed" until user applies them.

### Meta changes note UI
- Show at top of patch queue page/panel:
  - themes
  - entailments elsewhere (references to other blocks/sections — NO patches)
  - assumptions introduced by suggested changes
  - tradeoffs
  - open questions
- Include a "Copy to clipboard" button and include in export.

---

# DATA MODEL (better-sqlite3 additions in db.ts)

Existing tables: documents, threads, patches

Add new tables in initDb():

```sql
CREATE TABLE IF NOT EXISTS comment_runs (
  id TEXT PRIMARY KEY,
  documentId TEXT NOT NULL,
  scope TEXT NOT NULL,
  goal TEXT NOT NULL,
  metaNoteJson TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'pending',
  createdAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS comment_run_patches (
  id TEXT PRIMARY KEY,
  commentRunId TEXT NOT NULL,
  blockLocator TEXT NOT NULL,
  diffText TEXT NOT NULL,
  beforeText TEXT NOT NULL,
  afterText TEXT NOT NULL,
  rationaleMd TEXT NOT NULL,
  coversCommentIdsJson TEXT NOT NULL DEFAULT '[]',
  entailmentsJson TEXT NOT NULL DEFAULT '[]',
  surpriseNote TEXT,
  applied INTEGER NOT NULL DEFAULT 0,
  createdAt TEXT NOT NULL
);
```

Also update PatchEvent source enum in packages/core/src/schemas/patch.ts:
- Add `'comment-process'` to the source enum

Block identification:
- Define `blockLocator` as a string combining block index + text hash for v0 stability.
- Store `beforeText`/`afterText` for patch application.

---

# API ROUTES

## POST /api/process-comments (NEW)
Create file: `apps/doc-gym/src/app/api/process-comments/route.ts`

Input:
```json
{
  "docId": "string",
  "scope": "thread" | "section" | "all_open",
  "threadId": "string (optional, if scope=thread)",
  "sectionIdOrHeadingPath": "string (optional, if scope=section)",
  "goal": "rewrite" | "tasks" | "themes",
  "guidance": "string (optional)",
  "stylePreset": "string (optional)"
}
```

Server collects:
- open threads within scope
- their anchored blocks (blockLocator + current text)
- comments content + minimal context (heading path + nearby block snippet)

Output (JSON; validate with zod):
```json
{
  "meta_change_note": {
    "summary_md": "string",
    "themes": ["string"],
    "entailments": [{ "targetHint": "string", "reason": "string" }],
    "assumptions": ["string"],
    "tradeoffs": ["string"],
    "open_questions": ["string"]
  },
  "patches": [{
    "block_locator": "string",
    "before_text": "string",
    "after_text": "string",
    "diff_text": "string",
    "rationale_md": "string",
    "covers_comments": [{ "thread_id": "string", "comment_snippet": "string" }],
    "entailments": [{ "targetHint": "string", "reason": "string" }],
    "surprise_note": "string (optional)"
  }]
}
```

## POST /api/ask (UPDATE existing)
Include optional: `included_open_comments[]` and pass into LLM prompt.

## POST /api/refine (UPDATE existing)
Include optional: `included_open_comments[]` and pass into LLM prompt.

LLM adapter functions to add in packages/core/src/llm/adapter.ts:
- `processComments()` — new

Also add stub in packages/core/src/llm/stub.ts:
- `stubProcessComments()` — returns realistic fake meta note + patches

If no LLM configured:
- Stub meta note + patches by simple heuristics so UI can be tested.

---

# PROMPTS / BEHAVIOR (important)
Add new prompt file: `packages/core/src/prompts/process-comments.ts`

All LLM calls must:
- return JSON matching schema
- keep outputs concise and actionable
- include tradeoffs/assumptions/contexts where relevant
- for processComments:
  - DO NOT propose patches for blocks without open comments
  - DO NOT rewrite entire doc
  - DO propose entailments as notes referencing other sections, but no patches there
  - Each patch should explicitly list which comments it addresses

---

# EXPORT UPDATES
Update `packages/core/src/export/markdown.ts`:

"Export report" should include:
1) Current document content
2) Recent PatchEvents
3) Open threads (snippets)
4) Latest CommentRun meta_change_note + patch summaries (and which were applied)
5) Open questions list

Audience: "me tomorrow / teammate" — prioritize clarity and next actions.

---

# ACCEPTANCE CRITERIA
- I can leave multiple comments across a doc; they appear in Threads and are open/resolvable.
- Ask/Refine include nearby open comments with a visible indicator + toggle.
- Clicking `Process (N open)` opens modal, returns Meta note + Patch queue.
- Patch queue shows diffs; applying a patch edits the doc and records PatchEvent.
- Processing only affects blocks with open comments; untouched blocks receive no patches.
- Export includes meta note + patch summaries.

---

# NON-GOALS (v0)
- realtime collaboration
- perfect anchor resilience
- auto-apply patches
- global rewrite of entire doc
- issue tracker integration beyond stubs

Proceed incrementally:
1) comment-aware Ask/Refine
2) process-comments endpoint with stubs
3) patch queue UI + apply
4) export additions
