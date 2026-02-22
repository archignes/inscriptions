import type { Editor as TiptapEditor } from '@tiptap/core';
import { Extension } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

export type NavigatorMode = 'reading' | 'editing';
export type NavigatorGranularity = 'paragraph' | 'block' | 'sentence';
export type NavigatorAction = 'comment' | 'ask' | 'refine';

export type NavigatorState = {
  mode: NavigatorMode;
  focusedFrom: number;
  focusedTo: number;
  granularity: NavigatorGranularity;
};

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    navigator: {
      setNavigatorMode: (mode: NavigatorMode) => ReturnType;
      focusNavigatorUnit: (from: number, to: number) => ReturnType;
      cycleNavigatorGranularity: () => ReturnType;
      stepNavigatorUnit: (direction: 1 | -1) => ReturnType;
      triggerNavigatorAction: (action: NavigatorAction) => ReturnType;
    };
  }
}

type Unit = { from: number; to: number };

type NavigatorMeta =
  | { type: 'set-mode'; mode: NavigatorMode }
  | { type: 'focus-range'; from: number; to: number }
  | { type: 'cycle-granularity' }
  | { type: 'step'; direction: 1 | -1 }
  | { type: 'focus-at-pos'; pos: number };

export const navigatorPluginKey = new PluginKey<NavigatorState>('inscriptionNavigator');

function clampPos(pos: number, docSize: number) {
  return Math.max(1, Math.min(pos, Math.max(1, docSize - 1)));
}

function getTextBlocks(doc: ProseMirrorNode) {
  const blocks: Array<{ from: number; to: number; text: string }> = [];
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return;
    const from = pos + 1;
    const to = pos + node.nodeSize - 1;
    const text = node.textContent ?? '';
    if (!text.trim()) return;
    blocks.push({ from, to, text });
  });
  return blocks;
}

function getBlockUnits(doc: ProseMirrorNode): Unit[] {
  const units: Unit[] = [];
  doc.forEach((node, offset) => {
    const from = offset + 1;
    const to = offset + node.nodeSize - 1;
    // Skip empty nodes
    if (!node.textContent.trim()) return;
    units.push({ from, to });
  });
  return units;
}

function sentenceRanges(block: { from: number; to: number; text: string }): Unit[] {
  const text = block.text;
  const units: Unit[] = [];
  const re = /[.!?](?:\s+|$)/g;
  let start = 0;

  while (start < text.length) {
    const rest = text.slice(start);
    const match = re.exec(rest);
    let end = text.length;

    if (match && typeof match.index === 'number') {
      end = start + match.index + match[0].length;
    }

    while (start < end && /\s/.test(text[start] ?? '')) start += 1;
    while (end > start && /\s/.test(text[end - 1] ?? '')) end -= 1;

    if (end > start) {
      units.push({ from: block.from + start, to: block.from + end });
    }

    if (!match) break;
    start = start + match.index + match[0].length;
    re.lastIndex = 0;
  }

  return units;
}

function getUnits(doc: ProseMirrorNode, granularity: NavigatorGranularity): Unit[] {
  if (granularity === 'block') {
    return getBlockUnits(doc);
  }

  const blocks = getTextBlocks(doc);
  if (granularity === 'paragraph') {
    return blocks.map((b) => ({ from: b.from, to: b.to }));
  }

  const sentenceUnits = blocks.flatMap((block) => sentenceRanges(block));
  return sentenceUnits.length ? sentenceUnits : blocks.map((b) => ({ from: b.from, to: b.to }));
}

function getContainingUnit(units: Unit[], pos: number): Unit | null {
  return units.find((unit) => pos >= unit.from && pos <= unit.to) ?? null;
}

function getNextUnit(units: Unit[], current: Unit, direction: 1 | -1): Unit {
  const idx = units.findIndex((unit) => unit.from === current.from && unit.to === current.to);
  if (idx === -1) return units[0];
  const nextIdx = Math.max(0, Math.min(units.length - 1, idx + direction));
  return units[nextIdx] ?? units[0];
}

function fallbackState(doc: ProseMirrorNode): NavigatorState {
  const blocks = getTextBlocks(doc);
  const first = blocks[0];
  if (!first) {
    return { mode: 'reading', focusedFrom: 1, focusedTo: 1, granularity: 'paragraph' };
  }
  return {
    mode: 'reading',
    focusedFrom: first.from,
    focusedTo: first.to,
    granularity: 'paragraph'
  };
}

function updateFromMeta(state: NavigatorState, doc: ProseMirrorNode, meta: NavigatorMeta): NavigatorState {
  const units = getUnits(doc, state.granularity);
  if (!units.length) return state;

  if (meta.type === 'set-mode') {
    return { ...state, mode: meta.mode };
  }

  if (meta.type === 'focus-range') {
    return {
      ...state,
      focusedFrom: clampPos(meta.from, doc.content.size),
      focusedTo: clampPos(meta.to, doc.content.size)
    };
  }

  if (meta.type === 'cycle-granularity') {
    const CYCLE: NavigatorGranularity[] = ['paragraph', 'block', 'sentence'];
    const idx = CYCLE.indexOf(state.granularity);
    const nextGranularity: NavigatorGranularity = CYCLE[(idx + 1) % CYCLE.length];
    const nextUnits = getUnits(doc, nextGranularity);
    if (!nextUnits.length) return { ...state, granularity: nextGranularity };
    const containing =
      getContainingUnit(nextUnits, state.focusedFrom) ??
      nextUnits[0];
    return {
      ...state,
      granularity: nextGranularity,
      focusedFrom: containing.from,
      focusedTo: containing.to
    };
  }

  if (meta.type === 'focus-at-pos') {
    const containing = getContainingUnit(units, meta.pos) ?? units[0];
    return {
      ...state,
      focusedFrom: containing.from,
      focusedTo: containing.to
    };
  }

  const current = getContainingUnit(units, state.focusedFrom) ?? units[0];
  const next = getNextUnit(units, current, meta.direction);
  return {
    ...state,
    focusedFrom: next.from,
    focusedTo: next.to
  };
}

export const Navigator = Extension.create<{
  onAction?: (action: NavigatorAction) => void;
}>({
  name: 'navigator',

  addOptions() {
    return {
      onAction: undefined
    };
  },

  onCreate() {
    this.editor.setEditable(false);
  },

  addCommands() {
    return {
      setNavigatorMode:
        (mode: NavigatorMode) =>
        ({ editor }) => {
          const state = navigatorPluginKey.getState(editor.state) as NavigatorState | undefined;
          if (mode === 'editing') {
            editor.setEditable(true);
            const docSize = editor.state.doc.content.size;
            const from = clampPos(state?.focusedFrom ?? 1, docSize);
            editor.chain().focus().setTextSelection(from).scrollIntoView().run();
          } else {
            if (state) {
              const units = getUnits(editor.state.doc, state.granularity);
              if (units.length) {
                const position = clampPos(editor.state.selection.from, editor.state.doc.content.size);
                const unit = getContainingUnit(units, position) ?? units[0];
                const focusTr = editor.state.tr.setMeta(navigatorPluginKey, {
                  type: 'focus-range',
                  from: unit.from,
                  to: unit.to
                } satisfies NavigatorMeta);
                editor.view.dispatch(focusTr);
              }
            }
            editor.setEditable(false);
          }
          const tr = editor.state.tr.setMeta(navigatorPluginKey, { type: 'set-mode', mode } satisfies NavigatorMeta);
          editor.view.dispatch(tr);
          return true;
        },
      focusNavigatorUnit:
        (from: number, to: number) =>
        ({ editor }) => {
          const tr = editor.state.tr.setMeta(navigatorPluginKey, {
            type: 'focus-range',
            from,
            to
          } satisfies NavigatorMeta);
          editor.view.dispatch(tr);
          return true;
        },
      cycleNavigatorGranularity:
        () =>
        ({ editor }) => {
          const tr = editor.state.tr.setMeta(navigatorPluginKey, { type: 'cycle-granularity' } satisfies NavigatorMeta);
          editor.view.dispatch(tr);
          return true;
        },
      stepNavigatorUnit:
        (direction: 1 | -1) =>
        ({ editor }) => {
          const tr = editor.state.tr.setMeta(navigatorPluginKey, { type: 'step', direction } satisfies NavigatorMeta);
          editor.view.dispatch(tr);
          return true;
        },
      triggerNavigatorAction:
        (action: NavigatorAction) =>
        () => {
          this.options.onAction?.(action);
          return true;
        }
    };
  },

  addKeyboardShortcuts() {
    const runInReading = (fn: () => boolean) => {
      const state = navigatorPluginKey.getState(this.editor.state) as NavigatorState | undefined;
      if (!state || state.mode !== 'reading') return false;
      return fn();
    };

    return {
      j: () => runInReading(() => this.editor.commands.stepNavigatorUnit(1)),
      k: () => runInReading(() => this.editor.commands.stepNavigatorUnit(-1)),
      Tab: () => runInReading(() => this.editor.commands.cycleNavigatorGranularity()),
      Enter: () =>
        runInReading(() => {
          this.editor.commands.setNavigatorMode('editing');
          return true;
        }),
      i: () =>
        runInReading(() => {
          this.editor.commands.setNavigatorMode('editing');
          return true;
        }),
      Escape: () => {
        const state = navigatorPluginKey.getState(this.editor.state) as NavigatorState | undefined;
        if (!state || state.mode !== 'editing') return false;

        const units = getUnits(this.editor.state.doc, state.granularity);
        if (units.length) {
          const position = clampPos(this.editor.state.selection.from, this.editor.state.doc.content.size);
          const unit = getContainingUnit(units, position) ?? units[0];
          this.editor.commands.focusNavigatorUnit(unit.from, unit.to);
        }
        this.editor.commands.setNavigatorMode('reading');
        this.editor.setEditable(false);
        this.editor.commands.blur();
        return true;
      },
      c: () => runInReading(() => this.editor.commands.triggerNavigatorAction('comment')),
      a: () => runInReading(() => this.editor.commands.triggerNavigatorAction('ask')),
      r: () => runInReading(() => this.editor.commands.triggerNavigatorAction('refine'))
    };
  },

  addProseMirrorPlugins() {
    return [
      new Plugin<NavigatorState>({
        key: navigatorPluginKey,
        state: {
          init: (_, state) => fallbackState(state.doc),
          apply: (tr, prev, _oldState, newState) => {
            let next = prev;
            const meta = tr.getMeta(navigatorPluginKey) as NavigatorMeta | undefined;

            if (meta) {
              next = updateFromMeta(next, newState.doc, meta);
            }

            if (tr.docChanged) {
              const units = getUnits(newState.doc, next.granularity);
              if (!units.length) return next;
              const containing = getContainingUnit(units, next.focusedFrom) ?? units[0];
              next = { ...next, focusedFrom: containing.from, focusedTo: containing.to };
            }

            return next;
          }
        },
        props: {
          decorations: (state) => {
            const nav = navigatorPluginKey.getState(state) as NavigatorState | undefined;
            if (!nav || nav.mode !== 'reading') return DecorationSet.empty;
            const granClass =
              nav.granularity === 'sentence' ? 'inscription-focused--sentence'
              : nav.granularity === 'block' ? 'inscription-focused--block'
              : 'inscription-focused--paragraph';
            const className = `inscription-focused ${granClass}`;
            const from = clampPos(nav.focusedFrom, state.doc.content.size);
            const to = clampPos(Math.max(nav.focusedTo, from), state.doc.content.size);

            if (nav.granularity === 'block') {
              // Block units store from = offset+1, so the node starts at from-1
              const nodePos = from - 1;
              const node = state.doc.nodeAt(nodePos);
              if (node) {
                return DecorationSet.create(state.doc, [
                  Decoration.node(nodePos, nodePos + node.nodeSize, { class: className })
                ]);
              }
            }

            return DecorationSet.create(state.doc, [Decoration.inline(from, Math.max(to, from + 1), { class: className })]);
          },
          handleClick: (view, pos, event) => {
            const nav = navigatorPluginKey.getState(view.state) as NavigatorState | undefined;
            if (!nav || nav.mode !== 'reading') return false;
            const target = event.target as HTMLElement | null;
            const isTextLike = !!target?.closest('.tiptap, p, h1, h2, h3, li, blockquote, span');
            if (!isTextLike) return false;

            const units = getUnits(view.state.doc, nav.granularity);
            if (!units.length) return false;
            const unit = getContainingUnit(units, pos) ?? units[0];
            const tr = view.state.tr.setMeta(navigatorPluginKey, {
              type: 'focus-range',
              from: unit.from,
              to: unit.to
            } satisfies NavigatorMeta);
            view.dispatch(tr);
            return true;
          },
          handleDoubleClick: (view, pos) => {
            const nav = navigatorPluginKey.getState(view.state) as NavigatorState | undefined;
            if (!nav || nav.mode !== 'reading') return false;

            this.editor.setEditable(true);
            const selectionPos = clampPos(pos, view.state.doc.content.size);
            const nextTr = view.state.tr
              .setSelection(TextSelection.create(view.state.doc, selectionPos))
              .setMeta(navigatorPluginKey, { type: 'set-mode', mode: 'editing' satisfies NavigatorMode });
            view.dispatch(nextTr);
            view.focus();
            return true;
          }
        }
      })
    ];
  }
});

export function getNavigatorState(editor: TiptapEditor) {
  return navigatorPluginKey.getState(editor.state) as NavigatorState | undefined;
}
