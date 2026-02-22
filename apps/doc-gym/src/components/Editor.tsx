'use client';

import { forwardRef, useEffect, useImperativeHandle } from 'react';
import Placeholder from '@tiptap/extension-placeholder';
import StarterKit from '@tiptap/starter-kit';
import { EditorContent, useEditor } from '@tiptap/react';
import type { DocumentRecord } from '@inscriptions/core';
import { Navigator, type NavigatorAction, type NavigatorState, getNavigatorState, navigatorPluginKey } from '@/extensions/navigator';
import { PatchTracker } from '@/extensions/patch-tracker';
import { setActiveThread, ThreadMark } from '@/extensions/thread-mark';
import { Bold, Italic, Heading2, List, Quote } from 'lucide-react';
import { cn } from '@/lib/cn';
import { getReadingShortcutAction } from '@/lib/navigator-shortcuts';

export type FocusedUnitSelection = {
  from: number;
  to: number;
  text: string;
};

export type EditorHandle = {
  applyThreadMark: (range: { from: number; to: number; threadId: string; threadKind: 'ask' | 'refine' | 'comment' }) => void;
  replaceRange: (from: number, to: number, text: string) => { before: string; after: string } | null;
  getNavigatorState: () => NavigatorState | null;
  triggerNavigatorAction: (action: NavigatorAction) => void;
  setNavigatorMode: (mode: NavigatorState['mode']) => void;
  focusUnit: (from: number, to: number) => void;
  coordsAtPos: (pos: number) => { left: number; right: number; top: number; bottom: number } | null;
};

type Props = {
  document: DocumentRecord | null;
  onSave: (content: unknown, textContent: string) => void;
  onPatch: (patch: { before: string; after: string }) => void;
  onThreadClick: (threadId: string) => void;
  activeThreadId: string | null;
  onNavigatorAction: (action: NavigatorAction) => void;
  onNavigatorStateChange: (state: NavigatorState | null) => void;
  onFocusedUnitChange: (selection: FocusedUnitSelection | null) => void;
  onToggleHelp?: () => void;
  onDismissAction?: () => void;
  onCommandPalette?: () => void;
};

function ToolbarButton({
  onClick,
  active,
  children,
  label
}: {
  onClick: () => void;
  active?: boolean;
  children: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        'flex h-8 w-8 items-center justify-center rounded-md transition-colors',
        active
          ? 'bg-[var(--surface-overlay)] text-[var(--ink)]'
          : 'text-[var(--ink-faint)] hover:bg-[var(--surface-overlay)] hover:text-[var(--ink-muted)]'
      )}
    >
      {children}
    </button>
  );
}

export const Editor = forwardRef<EditorHandle, Props>(function Editor(
  { document, onSave, onPatch, onThreadClick, activeThreadId, onNavigatorAction, onNavigatorStateChange, onFocusedUnitChange, onToggleHelp, onDismissAction, onCommandPalette },
  ref
) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      Placeholder.configure({ placeholder: 'Start writing, or paste a document to review...' }),
      ThreadMark.configure({ onThreadClick }),
      PatchTracker.configure({ onPatch, debounceMs: 1000 }),
      Navigator.configure({ onAction: onNavigatorAction })
    ],
    editable: false,
    content: document?.content ?? { type: 'doc', content: [{ type: 'paragraph' }] },
    onBlur: ({ editor: editorInstance }) => {
      onSave(editorInstance.getJSON(), editorInstance.getText());
    },
    onCreate: ({ editor: editorInstance }) => {
      const navState = getNavigatorState(editorInstance);
      onNavigatorStateChange(navState ?? null);
      if (navState) {
        const docSize = editorInstance.state.doc.content.size;
        const from = Math.min(navState.focusedFrom, docSize);
        const to = Math.min(navState.focusedTo, docSize);
        if (from < to) {
          const text = editorInstance.state.doc.textBetween(from, to, '\n\n');
          onFocusedUnitChange({ from, to, text });
        }
      }
    },
    onTransaction: ({ editor: editorInstance }) => {
      const navState = getNavigatorState(editorInstance);
      onNavigatorStateChange(navState ?? null);

      if (!navState) {
        onFocusedUnitChange(null);
        return;
      }

      const docSize = editorInstance.state.doc.content.size;
      const from = Math.min(navState.focusedFrom, docSize);
      const to = Math.min(navState.focusedTo, docSize);
      if (from >= to) {
        onFocusedUnitChange(null);
        // Empty doc in reading mode — auto-switch to editing so user isn't stuck
        if (navState.mode === 'reading' && !editorInstance.isEditable) {
          editorInstance.setEditable(true);
          editorInstance.commands.focus();
          const tr = editorInstance.state.tr.setMeta(navigatorPluginKey, { type: 'set-mode', mode: 'editing' });
          editorInstance.view.dispatch(tr);
        }
        return;
      }
      const text = editorInstance.state.doc.textBetween(from, to, '\n\n');
      onFocusedUnitChange({ from, to, text });
    }
  });

  useImperativeHandle(
    ref,
    () => ({
      applyThreadMark: ({ from, to, threadId, threadKind }) => {
        if (!editor) return;
        editor
          .chain()
          .focus()
          .setTextSelection({ from, to })
          .setMark('threadMark', { threadId, threadKind })
          .run();
      },
      replaceRange: (from, to, text) => {
        if (!editor) return null;
        const before = editor.state.doc.textBetween(0, editor.state.doc.content.size, '\n\n');
        editor
          .chain()
          .focus()
          .setTextSelection({ from, to })
          .insertContent(text)
          .command(({ tr }) => {
            tr.setMeta('patch-tracker-ignore', true);
            return true;
          })
          .run();
        const after = editor.state.doc.textBetween(0, editor.state.doc.content.size, '\n\n');
        onSave(editor.getJSON(), editor.getText());
        return { before, after };
      },
      getNavigatorState: () => {
        if (!editor) return null;
        return getNavigatorState(editor) ?? null;
      },
      triggerNavigatorAction: (action) => {
        if (!editor) return;
        editor.commands.triggerNavigatorAction(action);
      },
      setNavigatorMode: (mode) => {
        if (!editor) return;
        editor.commands.setNavigatorMode(mode);
      },
      focusUnit: (from, to) => {
        if (!editor) return;
        editor.commands.focusNavigatorUnit(from, to);
      },
      coordsAtPos: (pos) => {
        if (!editor) return null;
        return editor.view.coordsAtPos(pos);
      }
    }),
    [editor, onSave]
  );

  useEffect(() => {
    if (!editor || !document) return;
    const patchTracker = editor.extensionManager.extensions.find((e) => e.name === 'patchTracker');
    if (patchTracker) {
      const store = patchTracker.storage as Record<string, unknown>;
      store.isResetting = true;
      if (store.timeout) {
        clearTimeout(store.timeout as ReturnType<typeof setTimeout>);
        store.timeout = null;
      }
      store.pendingBefore = null;
      store.pendingAfter = null;
      store.lastKnownText = document.textContent ?? '';
    }
    editor.commands.setContent(document.content, { emitUpdate: false });
    // Reset patch tracker so loading content doesn't register as a user edit
    if (patchTracker) {
      const store = patchTracker.storage as Record<string, unknown>;
      store.lastKnownText = editor.state.doc.textBetween(0, editor.state.doc.content.size, '\n\n');
      store.isResetting = false;
    }
    editor.commands.setNavigatorMode('reading');
  }, [document?.id, editor]);

  // Global keydown for reading-mode navigation (editor isn't focusable when non-editable)
  useEffect(() => {
    if (!editor) return;
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      const isMod = e.metaKey || e.ctrlKey;
      const nav = getNavigatorState(editor!);
      const action = getReadingShortcutAction({
        key: e.key,
        isMod,
        isReadingMode: nav?.mode === 'reading'
      });
      if (action === 'open-command-palette' && onCommandPalette) {
        e.preventDefault();
        onCommandPalette();
        return;
      }
      if (action === 'dismiss') {
        e.preventDefault();
        onDismissAction?.();
        return;
      }

      // Don't capture other keys if user is typing in an input, textarea, or contenteditable
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.tagName === 'SELECT') return;
      if (target?.isContentEditable) return;

      // Help toggle works from any mode
      if (e.key === '?' && !isMod) {
        e.preventDefault();
        onToggleHelp?.();
        return;
      }

      if (!action) return;

      e.preventDefault();
      if (action === 'step-down') editor!.commands.stepNavigatorUnit(1);
      else if (action === 'step-up') editor!.commands.stepNavigatorUnit(-1);
      else if (action === 'cycle-granularity') editor!.commands.cycleNavigatorGranularity();
      else if (action === 'start-editing') editor!.commands.setNavigatorMode('editing');
      else if (action === 'comment') editor!.commands.triggerNavigatorAction('comment');
      else if (action === 'ask') editor!.commands.triggerNavigatorAction('ask');
      else if (action === 'refine') editor!.commands.triggerNavigatorAction('refine');
      else if (action === 'type-to-edit') {
        editor!.commands.setNavigatorMode('editing');
        if (e.key.length === 1) {
          editor!.commands.insertContent(e.key);
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editor, onToggleHelp, onDismissAction, onCommandPalette]);

  useEffect(() => {
    if (!editor) return;
    setActiveThread(editor.view, activeThreadId);
  }, [activeThreadId, editor]);

  if (!editor) return null;

  const navState = getNavigatorState(editor);
  const showFormattingToolbar = navState?.mode === 'editing';

  return (
    <div className="space-y-0">
      {showFormattingToolbar && (
        <div className="flex items-center gap-0.5 border-b border-[var(--border-subtle)] px-3 py-2">
          <ToolbarButton
            label="Bold"
            onClick={() => editor.chain().focus().toggleBold().run()}
            active={editor.isActive('bold')}
          >
            <Bold size={15} strokeWidth={2.5} />
          </ToolbarButton>
          <ToolbarButton
            label="Italic"
            onClick={() => editor.chain().focus().toggleItalic().run()}
            active={editor.isActive('italic')}
          >
            <Italic size={15} />
          </ToolbarButton>
          <div className="mx-1.5 h-4 w-px bg-[var(--border)]" />
          <ToolbarButton
            label="Heading"
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            active={editor.isActive('heading', { level: 2 })}
          >
            <Heading2 size={15} />
          </ToolbarButton>
          <ToolbarButton
            label="Bullet list"
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            active={editor.isActive('bulletList')}
          >
            <List size={15} />
          </ToolbarButton>
          <ToolbarButton
            label="Blockquote"
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            active={editor.isActive('blockquote')}
          >
            <Quote size={15} />
          </ToolbarButton>
        </div>
      )}

      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
      <div
        className={cn('editor-wrapper', showFormattingToolbar ? 'rounded-b-xl' : 'rounded-xl')}
        onClick={(e) => {
          if (!showFormattingToolbar) return;
          // Don't exit edit mode if user has a text selection (they were selecting, not clicking empty space)
          const selection = window.getSelection();
          if (selection && !selection.isCollapsed) return;
          const target = e.target as HTMLElement;
          // Clicked the gutter/wrapper itself, not a content element inside
          if (target === e.currentTarget || target.classList.contains('tiptap')) {
            editor.commands.setNavigatorMode('reading');
          }
        }}
      >
        <EditorContent editor={editor} />
      </div>
    </div>
  );
});
