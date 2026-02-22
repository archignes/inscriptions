import { Mark, mergeAttributes } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view';

const threadPluginKey = new PluginKey<{ activeThreadId: string | null }>('threadMarkPlugin') as PluginKey;

export const ThreadMark = Mark.create<{
  onThreadClick?: (threadId: string) => void;
}>({
  name: 'threadMark',

  addOptions() {
    return {
      onThreadClick: undefined
    };
  },

  addAttributes() {
    return {
      threadId: {
        default: ''
      },
      threadKind: {
        default: 'comment'
      }
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-thread-id]' }];
  },

  renderHTML({ HTMLAttributes }) {
    const kind = String(HTMLAttributes.threadKind ?? 'ask');
    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        'data-thread-id': HTMLAttributes.threadId,
        'data-thread-kind': kind,
        class: `inscription-thread inscription-thread--${kind}`
      }),
      0
    ];
  },

  addProseMirrorPlugins() {
    const onThreadClick = this.options.onThreadClick;

    return [
      new Plugin({
        key: threadPluginKey,
        state: {
          init: () => ({ activeThreadId: null as string | null }),
          apply(tr, value) {
            const meta = tr.getMeta(threadPluginKey) as { activeThreadId?: string | null } | undefined;
            if (!meta) return value;
            return {
              ...value,
              activeThreadId: meta.activeThreadId ?? null
            };
          }
        },
        props: {
          handleClick(view, _pos, event) {
            const target = event.target as HTMLElement | null;
            const hit = target?.closest('[data-thread-id]') as HTMLElement | null;
            const threadId = hit?.dataset.threadId;
            if (!threadId) return false;
            const tr = view.state.tr.setMeta(threadPluginKey, { activeThreadId: threadId });
            view.dispatch(tr);
            onThreadClick?.(threadId);
            return true;
          },
          decorations(state) {
            const pluginState = threadPluginKey.getState(state) as { activeThreadId: string | null } | undefined;
            const activeThreadId = pluginState?.activeThreadId;
            if (!activeThreadId) return null;

            const decorations: Decoration[] = [];
            state.doc.descendants((node, pos) => {
              if (!node.isText) return;
              for (const mark of node.marks) {
                if (mark.type.name === 'threadMark' && mark.attrs.threadId === activeThreadId) {
                  decorations.push(
                    Decoration.inline(pos, pos + node.nodeSize, {
                      class: 'inscription-thread--active'
                    })
                  );
                }
              }
            });

            return DecorationSet.create(state.doc, decorations);
          }
        }
      })
    ];
  }
});

export function setActiveThread(view: EditorView, threadId: string | null) {
  const tr = view.state.tr.setMeta(threadPluginKey, { activeThreadId: threadId });
  view.dispatch(tr);
}
