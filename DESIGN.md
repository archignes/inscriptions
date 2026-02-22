# Inscriptions Interaction Model

## Two Modes

### Reading Mode (default)
- **J/K** to jump between text units
- **Tab** to cycle granularity: paragraph → sentence (→ phrase later)
- Current unit is visually highlighted (focused)
- Floating action toolbar appears near the focused unit
- Actions available: **Comment**, **Refine**, **Ask**
- **Enter** or **i** on a focused unit → enters Edit Mode on that unit
- Mouse click on text → focuses that unit (stays in Reading Mode, shows toolbar)
- Double-click on text → enters Edit Mode

### Edit Mode
- Standard rich text editing (full TipTap — bold, italic, headings, lists, etc.)
- Edits are tracked as PatchEvents (before/after with entailment checks)
- **Escape** → exits back to Reading Mode, unit stays focused
- Can edit a single unit or free-edit the whole document

## Actions (from Reading Mode)

All actions anchor to the currently focused/selected text unit.

### Comment
1. User focuses a unit and clicks Comment (or presses `c`)
2. Text input opens in the right panel
3. User types their annotation
4. Saves anchored to the selection
5. Comments accumulate — designed for batch processing later ("review all my comments", "create issues from comments", "add a section addressing these")

### Ask
1. User focuses a unit and clicks Ask (or presses `a`)
2. Text input opens — user provides context about the disconnect ("I'm not sure if this section is for teachers or students")
3. Agent generates 2-3 FQ-style structured questions informed by the context
4. Each question has 2-4 labeled options (A/B/C/D) with descriptions
5. User clicks options to answer
6. Thread resolves when all questions are answered

### Refine
1. User focuses a unit and clicks Refine (or presses `r`)
2. Text input opens — user provides direction ("make this more direct", "split into two points", "this needs to address the counter-argument")
3. Agent generates 2+ rewrite proposals informed by the user's direction
4. Each proposal shows a diff (before/after)
5. User applies or rejects each proposal
6. Applying replaces the text and logs a PatchEvent with source='refine-apply'

## Keyboard Summary

| Key | Reading Mode | Edit Mode |
|-----|-------------|-----------|
| j | Next unit | (normal typing) |
| k | Previous unit | (normal typing) |
| Tab | Cycle granularity | (normal Tab) |
| Enter / i | Enter Edit Mode | (normal Enter) |
| Escape | — | Exit to Reading Mode |
| c | Open Comment | — |
| a | Open Ask | — |
| r | Open Refine | — |

## Visual Design

- **Focused unit**: Subtle highlight (background tint + left border accent)
- **Floating toolbar**: Small, appears above or below the focused unit. Icons for Comment, Ask, Refine, Edit.
- **Right panel**: Contextual — shows the active action's input/output (comment box, ask questions, refine proposals)
- **Thread indicators**: Inline marks on text that has threads (comments, ask threads). Click to view in right panel.

## Data Model (existing, unchanged)

- **Thread** (kind: 'ask' | 'refine' | 'comment') — anchored to text range, has questions array (for ask), comments array
- **PatchEvent** — before/after text with entailment check
- **Document** — TipTap JSON content + plain textContent

## Architecture Notes

- Navigation layer is a ProseMirror plugin (handles J/K/Tab/Escape, manages focused unit state)
- Floating toolbar is a ProseMirror decoration or React portal positioned relative to focused unit
- Reading/Edit mode toggle managed via editor `editable` state or a wrapper
- Right panel receives focused unit + active action as props
