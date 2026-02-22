import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';

type PatchPayload = {
  before: string;
  after: string;
};

export const PatchTracker = Extension.create<{
  onPatch: (patch: PatchPayload) => void;
  debounceMs: number;
}>({
  name: 'patchTracker',

  addOptions() {
    return {
      onPatch: () => {},
      debounceMs: 1000
    };
  },

  addStorage() {
    return {
      lastKnownText: '',
      timeout: null as ReturnType<typeof setTimeout> | null,
      pendingBefore: null as string | null,
      pendingAfter: null as string | null,
      isResetting: false
    };
  },

  onCreate() {
    this.storage.lastKnownText = this.editor.getText();
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('patchTrackerPlugin'),
        appendTransaction: (transactions, _oldState, newState) => {
          const docChanged = transactions.some((tr) => tr.docChanged);
          const ignored = transactions.some((tr) => tr.getMeta('patch-tracker-ignore'));
          if (!docChanged || ignored || this.storage.isResetting) return null;

          const before = this.storage.lastKnownText;
          const after = newState.doc.textBetween(0, newState.doc.content.size, '\n\n');

          if (this.storage.timeout) clearTimeout(this.storage.timeout);

          if (this.storage.pendingBefore === null) {
            this.storage.pendingBefore = before;
          }

          this.storage.pendingAfter = after;
          this.storage.lastKnownText = after;

          if (this.storage.pendingBefore === this.storage.pendingAfter) {
            this.storage.pendingBefore = null;
            this.storage.pendingAfter = null;
            this.storage.timeout = null;
            return null;
          }

          this.storage.timeout = setTimeout(() => {
            const nextBefore = this.storage.pendingBefore;
            const nextAfter = this.storage.pendingAfter;
            this.storage.pendingBefore = null;
            this.storage.pendingAfter = null;
            this.storage.timeout = null;
            if (nextBefore === null || nextAfter === null || nextBefore === nextAfter) return;
            this.options.onPatch({ before: nextBefore, after: nextAfter });
          }, this.options.debounceMs);

          return null;
        }
      })
    ];
  }
});
