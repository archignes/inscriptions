'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PatchEvent, RefineProposal, Thread } from '@inscriptions/core';
import { CheckCircle2, ChevronDown, Download } from 'lucide-react';
import { DocumentList } from '@/components/DocumentList';
import { Editor, type EditorHandle, type FocusedUnitSelection } from '@/components/Editor';
import { FloatingToolbar } from '@/components/FloatingToolbar';
import { AskPanel } from '@/components/panels/AskPanel';
import { ProcessCommentsPanel } from '@/components/panels/ProcessCommentsPanel';
import { RefinePanel } from '@/components/panels/RefinePanel';
import type { NavigatorAction, NavigatorState } from '@/extensions/navigator';
import { useCommentRuns } from '@/hooks/useCommentRuns';
import { useDocument } from '@/hooks/useDocument';
import { useLLM } from '@/hooks/useLLM';
import { usePatches } from '@/hooks/usePatches';
import { useThreads } from '@/hooks/useThreads';
import { buildDocumentBlocks, getNearbyOpenComments } from '@/lib/comment-context';

const README_SEED_TITLE = 'Inscriptions';

const README_SEED_CONTENT = {
  type: 'doc' as const,
  content: [
    { type: 'heading' as const, attrs: { level: 1 }, content: [{ type: 'text', text: 'Inscriptions' }] },
    { type: 'paragraph' as const, content: [{ type: 'text', text: 'Inscriptions is a doc-first inline clarity tool for drafting and revising writing with context-aware assistance. It combines a TipTap editor, anchored inline threads, patch tracking, and meaning checks so writers can ask better questions, refine language, and keep a transparent edit trail.' }] },
    { type: 'heading' as const, attrs: { level: 2 }, content: [{ type: 'text', text: 'Actions' }] },
    { type: 'bulletList' as const, content: [
      { type: 'listItem' as const, content: [{ type: 'paragraph', content: [{ type: 'text', marks: [{ type: 'code' }], text: 'ASK' }, { type: 'text', text: ': Generate AskDoc (reader-facing) and AskMe (author-facing) clarity questions for selected text.' }] }] },
      { type: 'listItem' as const, content: [{ type: 'paragraph', content: [{ type: 'text', marks: [{ type: 'code' }], text: 'EDIT' }, { type: 'text', text: ': Review patch history, sources, and entailment checks for each revision.' }] }] },
      { type: 'listItem' as const, content: [{ type: 'paragraph', content: [{ type: 'text', marks: [{ type: 'code' }], text: 'REFINE' }, { type: 'text', text: ': Generate rewrite proposals for selected text and apply the best option.' }] }] },
      { type: 'listItem' as const, content: [{ type: 'paragraph', content: [{ type: 'text', marks: [{ type: 'code' }], text: 'Export' }, { type: 'text', text: ': Download current text and open threads; use the dropdown to include history.' }] }] },
    ]},
    { type: 'heading' as const, attrs: { level: 2 }, content: [{ type: 'text', text: 'LLM Mode' }] },
    { type: 'paragraph' as const, content: [{ type: 'text', text: 'Set OPENROUTER_API_KEY in apps/doc-gym/.env.local for real model calls.' }] },
    { type: 'paragraph' as const, content: [{ type: 'text', text: 'Without a key, Inscriptions runs in stub mode with realistic canned ASK/REFINE/ENTAILMENT responses.' }] },
  ]
};

const README_SEED_TEXT = 'Inscriptions\n\nInscriptions is a doc-first inline clarity tool for drafting and revising writing with context-aware assistance. It combines a TipTap editor, anchored inline threads, patch tracking, and meaning checks so writers can ask better questions, refine language, and keep a transparent edit trail.\n\nActions\n\nASK: Generate AskDoc (reader-facing) and AskMe (author-facing) clarity questions for selected text.\nEDIT: Review patch history, sources, and entailment checks for each revision.\nREFINE: Generate rewrite proposals for selected text and apply the best option.\nExport: Download current text and open threads; use the dropdown to include history.\n\nLLM Mode\n\nSet OPENROUTER_API_KEY in apps/doc-gym/.env.local for real model calls.\n\nWithout a key, Inscriptions runs in stub mode with realistic canned ASK/REFINE/ENTAILMENT responses.';

type ActiveAction = NavigatorAction | 'process-comments' | null;

function KbdRow({ keys, label }: { keys: string; label: string }) {
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-[var(--ink-muted)]">{label}</span>
      <span className="flex gap-1">
        {keys.split(' / ').map((k) => (
          <kbd key={k} className="rounded border border-[var(--border)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--ink-faint)]">
            {k}
          </kbd>
        ))}
      </span>
    </div>
  );
}

export default function HomePage() {
  const editorRef = useRef<EditorHandle | null>(null);
  const editorWrapperRef = useRef<HTMLDivElement | null>(null);
  const currentDocIdRef = useRef<string | null>(null);

  const [activeAction, setActiveAction] = useState<ActiveAction>(null);
  const [panelTab, setPanelTab] = useState<'summary' | 'threads'>('summary');
  const [focusedSelection, setFocusedSelection] = useState<FocusedUnitSelection | null>(null);
  const [navigatorState, setNavigatorState] = useState<NavigatorState | null>(null);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [proposals, setProposals] = useState<RefineProposal[]>([]);
  const [savedCommentThread, setSavedCommentThread] = useState<Thread | null>(null);
  const [commentInput, setCommentInput] = useState('');
  const [showHelp, setShowHelp] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const commandPaletteRef = useRef(false);
  const [includeAskComments, setIncludeAskComments] = useState(true);
  const [includeRefineComments, setIncludeRefineComments] = useState(true);
  const [processScopePreset, setProcessScopePreset] = useState<'thread' | 'section' | 'all_open'>('all_open');

  const docState = useDocument();
  const threadState = useThreads();
  const patchState = usePatches();
  const llmState = useLLM();
  const commentRunState = useCommentRuns();

  // Close help overlay on Escape
  useEffect(() => {
    if (!showHelp) return;
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowHelp(false);
      }
    }
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [showHelp]);

  useEffect(() => {
    (async () => {
      const docs = await docState.listDocuments();
      if (!docs.length) {
        const created = await docState.create(README_SEED_TITLE, {
          content: README_SEED_CONTENT,
          textContent: README_SEED_TEXT
        });
        await threadState.loadThreads(created.id);
        await patchState.loadPatches(created.id);
        return;
      }

      const loaded = await docState.load(docs[0].id);
      await threadState.loadThreads(loaded.id);
      await patchState.loadPatches(loaded.id);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    currentDocIdRef.current = docState.document?.id ?? null;
  }, [docState.document?.id]);

  const applyThreadMark = (thread: Thread) => {
    editorRef.current?.applyThreadMark({
      from: thread.anchor.from,
      to: thread.anchor.to,
      threadId: thread.id,
      threadKind: thread.kind
    });
  };

  async function handleDocumentSelect(id: string) {
    const loaded = await docState.load(id);
    await threadState.loadThreads(id);
    await patchState.loadPatches(id);
    setActiveThreadId(null);
    setActiveAction(null);
    setProposals([]);
    setSavedCommentThread(null);
    setCommentInput('');
    return loaded;
  }

  async function handleCreateDocument() {
    const created = await docState.create('Untitled', {
      content: { type: 'doc', content: [{ type: 'paragraph' }] },
      textContent: ''
    });
    await threadState.loadThreads(created.id);
    await patchState.loadPatches(created.id);
    setActiveThreadId(null);
    setActiveAction(null);
    setProposals([]);
    setSavedCommentThread(null);
    setCommentInput('');
  }

  async function handleAskGenerate(userContext?: string, askMode: 'ask_doc' | 'ask_me' = 'ask_doc') {
    if (!docState.document || !focusedSelection?.text.trim()) return;
    const includedComments = includeAskComments
      ? nearbyOpenComments.map((comment) => ({
          thread_id: comment.threadId,
          comment: comment.comment,
          anchor_text: comment.anchorText
        }))
      : [];
    const thread = await threadState.generateAsk(
      docState.document.id,
      focusedSelection.text,
      focusedSelection.from,
      focusedSelection.to,
      userContext,
      includedComments,
      askMode
    );
    applyThreadMark(thread);
    setSavedCommentThread(null);
  }

  async function handleRefineGenerate(userDirection?: string, scope: 'selection' | 'block' = 'selection') {
    if (!docState.document || !focusedSelection?.text.trim()) return;
    const includedComments = includeRefineComments
      ? nearbyOpenComments.map((comment) => ({
          thread_id: comment.threadId,
          comment: comment.comment,
          anchor_text: comment.anchorText
        }))
      : [];
    const scopeHint = scope === 'block' ? 'Scope: current block.' : 'Scope: selected span.';

    const [nextProposals, refineThread] = await Promise.all([
      llmState.generateRefine(
        docState.document.id,
        focusedSelection.text,
        focusedSelection.from,
        focusedSelection.to,
        [scopeHint, userDirection].filter(Boolean).join(' '),
        includedComments
      ),
      threadState.createRefine(
        docState.document.id,
        focusedSelection.text,
        focusedSelection.from,
        focusedSelection.to,
        userDirection ?? 'Generated rewrite proposals'
      )
    ]);

    setProposals(nextProposals);
    applyThreadMark(refineThread);
    setSavedCommentThread(null);
  }

  async function handleCreateComment() {
    if (!docState.document || !focusedSelection?.text.trim() || !commentInput.trim()) return;
    const savedFrom = focusedSelection.from;
    const savedTo = focusedSelection.to;
    const thread = await threadState.createComment(
      docState.document.id,
      focusedSelection.text,
      savedFrom,
      savedTo,
      commentInput.trim()
    );
    setCommentInput('');
    applyThreadMark(thread);
    // Return to reading mode focused on the annotated text, showing threads list
    setActiveAction(null);
    setActiveThreadId(null);
    editorRef.current?.focusUnit(savedFrom, savedTo);
    editorRef.current?.setNavigatorMode('reading');
  }

  async function handleApplyProposal(proposal: RefineProposal) {
    if (!docState.document || !focusedSelection) return;

    const patch = editorRef.current?.replaceRange(focusedSelection.from, focusedSelection.to, proposal.revised);
    if (!patch || patch.before === patch.after) return;
    await patchState.recordPatch(docState.document.id, patch.before, patch.after, 'refine-apply');
  }

  async function handlePatch(patch: { before: string; after: string }) {
    const docId = currentDocIdRef.current;
    if (!docId) return;
    await patchState.recordPatch(docId, patch.before, patch.after, 'user-edit');
  }

  async function handleCheckEntailment(patch: PatchEvent) {
    await patchState.checkEntailment(patch.id, patch.before, patch.after, docState.document?.id);
  }

  const documentBlocks = useMemo(
    () => (docState.document ? buildDocumentBlocks(docState.document) : []),
    [docState.document]
  );
  const nearbyOpenComments = useMemo(() => {
    if (!focusedSelection) return [];
    return getNearbyOpenComments({
      threads: threadState.threads,
      blocks: documentBlocks,
      selectionFrom: focusedSelection.from,
      selectionTo: focusedSelection.to
    });
  }, [documentBlocks, focusedSelection, threadState.threads]);

  async function handleProcessComments(params: {
    scope: 'thread' | 'section' | 'all_open';
    goal: 'rewrite' | 'tasks' | 'themes';
    threadId?: string;
    stylePreset?: string;
    guidance?: string;
  }) {
    if (!docState.document) return;
    await commentRunState.processComments({
      docId: docState.document.id,
      scope: params.scope,
      threadId: params.threadId,
      goal: params.goal,
      stylePreset: params.stylePreset,
      guidance: params.guidance
    });
  }

  async function handleApplyCommentRunPatches(
    patches: Array<{
      id?: string;
      block_locator: string;
      before_text: string;
      after_text: string;
      covers_comments: Array<{ thread_id: string }>;
    }>,
    resolveCoveredComments: boolean
  ) {
    if (!docState.document) return;

    const latestBlocks = buildDocumentBlocks(docState.document);
    const withBlock = patches
      .map((patch) => ({
        patch,
        block: latestBlocks.find((item) => item.blockLocator === patch.block_locator)
      }))
      .filter((item): item is { patch: (typeof patches)[number]; block: (typeof latestBlocks)[number] } => !!item.block)
      .sort((a, b) => b.block.from - a.block.from);

    for (const item of withBlock) {
      const { patch, block } = item;

      const replacement = editorRef.current?.replaceRange(block.from, block.to, patch.after_text);
      if (!replacement || replacement.before === replacement.after) continue;
      await patchState.recordPatch(docState.document.id, replacement.before, replacement.after, 'comment-process');
      if (patch.id) {
        await commentRunState.markPatchApplied(patch.id);
      }
      if (resolveCoveredComments) {
        const uniqueThreadIds = Array.from(new Set(patch.covers_comments.map((comment) => comment.thread_id)));
        await Promise.all(uniqueThreadIds.map((threadId) => threadState.updateStatus(threadId, 'resolved')));
      }
    }
  }

  const hasFocusedText = !!focusedSelection?.text.trim();
  const isBusy =
    threadState.isLoading ||
    patchState.isLoading ||
    llmState.isLoading ||
    docState.isLoading ||
    commentRunState.isLoading;
  const openThreadCount = threadState.threads.filter((t) => t.status !== 'resolved').length;
  const openCommentCount = threadState.threads.filter((t) => t.kind === 'comment' && t.status === 'open').length;
  const recentPatches = patchState.patches.slice(0, 3);

  const toggleMode = useCallback(() => {
    const nav = editorRef.current?.getNavigatorState();
    if (nav?.mode === 'editing') {
      editorRef.current?.setNavigatorMode('reading');
    } else {
      editorRef.current?.setNavigatorMode('editing');
    }
  }, []);

  const openCommandPalette = useCallback(() => {
    commandPaletteRef.current = true;
    setShowCommandPalette(true);
  }, []);

  const closeCommandPalette = useCallback(() => {
    commandPaletteRef.current = false;
    setShowCommandPalette(false);
  }, []);

  useEffect(() => {
    function handlePaletteKey(e: KeyboardEvent) {
      if (!commandPaletteRef.current) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        toggleMode();
        closeCommandPalette();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeCommandPalette();
      }
    }
    window.addEventListener('keydown', handlePaletteKey, true);
    return () => window.removeEventListener('keydown', handlePaletteKey, true);
  }, [toggleMode, closeCommandPalette]);

  const panel = useMemo(() => {
    if (activeAction === 'ask') {
      return (
        <AskPanel
          hasSelection={hasFocusedText}
          isLoading={isBusy}
          threads={threadState.threads}
          includedOpenComments={nearbyOpenComments}
          includeOpenComments={includeAskComments}
          onToggleIncludeOpenComments={setIncludeAskComments}
          onGenerate={handleAskGenerate}
          onUpdateStatus={threadState.updateStatus}
          onAnswerQuestion={threadState.answerQuestion}
        />
      );
    }

    if (activeAction === 'refine') {
      return (
        <RefinePanel
          hasSelection={hasFocusedText}
          isLoading={isBusy}
          proposals={proposals}
          includedOpenComments={nearbyOpenComments}
          includeOpenComments={includeRefineComments}
          onToggleIncludeOpenComments={setIncludeRefineComments}
          onGenerate={handleRefineGenerate}
          onApply={handleApplyProposal}
        />
      );
    }

    if (activeAction === 'process-comments') {
      return (
        <ProcessCommentsPanel
          openCommentCount={openCommentCount}
          defaultScope={processScopePreset}
          selectedThreadId={activeThreadId}
          isLoading={commentRunState.isLoading}
          result={commentRunState.latestRun?.result ?? null}
          onProcess={handleProcessComments}
          onApply={handleApplyCommentRunPatches}
        />
      );
    }

    if (activeAction === 'comment') {
      return (
        <div className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="comment-input" className="text-xs font-medium text-[var(--ink-muted)]">
              Comment
            </label>
            <textarea
              id="comment-input"
              autoFocus
              value={commentInput}
              onChange={(event) => setCommentInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  if (hasFocusedText && commentInput.trim() && !isBusy) {
                    handleCreateComment();
                  }
                }
              }}
              rows={4}
              placeholder="Leave a note about this passage."
              className="w-full resize-y rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] outline-none transition-colors placeholder:text-[var(--ink-faint)] focus:border-[var(--accent-amber)]/50"
            />
            <p className="text-[10px] text-[var(--ink-faint)]">
              <kbd className="rounded border border-[var(--border)] px-1 py-0.5 font-mono">Enter</kbd> to save · <kbd className="rounded border border-[var(--border)] px-1 py-0.5 font-mono">Shift+Enter</kbd> for newline
            </p>
          </div>
          <button
            type="button"
            disabled={!hasFocusedText || !commentInput.trim() || isBusy}
            onClick={handleCreateComment}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--accent-amber)]/30 bg-[var(--accent-amber)]/10 px-4 py-2.5 text-sm font-medium text-[var(--accent-amber)] transition-all hover:bg-[var(--accent-amber)]/20 disabled:opacity-30 disabled:hover:bg-[var(--accent-amber)]/10"
          >
            Save annotation
          </button>

          {savedCommentThread && (
            <div className="rounded-xl border border-[var(--accent-green)]/30 bg-[var(--accent-green)]/10 p-3">
              <div className="flex items-center gap-1.5 text-sm font-medium text-[var(--accent-green)]">
                <CheckCircle2 size={14} />
                Comment saved
              </div>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">Anchored to the selected passage.</p>
            </div>
          )}
        </div>
      );
    }

    // Show thread detail when clicking annotated text
    if (activeThreadId) {
      const thread = threadState.threads.find((t) => t.id === activeThreadId);
      if (thread) {
        const kindLabel = thread.kind === 'ask' ? 'Questions' : thread.kind === 'refine' ? 'Rewrite' : 'Comment';
        const kindColor = thread.kind === 'ask' ? 'var(--accent-blue)' : thread.kind === 'refine' ? 'var(--accent-purple)' : 'var(--accent-amber)';

        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: kindColor }} />
                <span className="text-xs font-semibold" style={{ color: kindColor }}>{kindLabel}</span>
                <span className="rounded-full bg-[var(--surface-overlay)] px-2 py-0.5 text-[10px] text-[var(--ink-faint)]">{thread.status}</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveThreadId(null)}
                className="text-[10px] text-[var(--ink-faint)] hover:text-[var(--ink-muted)]"
              >
                Dismiss
              </button>
            </div>

            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-2">
              <p className="text-xs italic text-[var(--ink-faint)] leading-relaxed">&ldquo;{thread.anchor.textSnapshot}&rdquo;</p>
            </div>

            {thread.comments.length > 0 && (
              <div className="space-y-2">
                {thread.comments.map((c) => (
                  <div key={c.id} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-2">
                    <p className="text-xs leading-relaxed text-[var(--ink-muted)] whitespace-pre-wrap">{c.content}</p>
                    <p className="mt-1 text-[10px] text-[var(--ink-faint)]">{c.role} · {new Date(c.createdAt).toLocaleTimeString()}</p>
                  </div>
                ))}
              </div>
            )}

            {thread.questions.length > 0 && (
              <div className="space-y-2">
                {thread.questions.map((q, i) => (
                  <div key={q.id} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-2">
                    <p className="mb-1.5 text-xs font-medium text-[var(--ink)]">
                      <span className="mr-1 text-[var(--ink-faint)]">{i + 1}.</span>
                      {q.stem}
                    </p>
                    {q.selected && (
                      <p className="text-xs text-[var(--accent-blue)]">Answered: {q.selected}</p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {thread.status === 'open' && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => threadState.updateStatus(thread.id, 'resolved')}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--accent-green)]/30 bg-[var(--accent-green)]/10 px-3 py-2 text-xs font-medium text-[var(--accent-green)] transition-colors hover:bg-[var(--accent-green)]/20"
                >
                  <CheckCircle2 size={12} />
                  Resolve thread
                </button>
                {thread.kind === 'comment' && (
                  <button
                    type="button"
                    onClick={() => {
                      setProcessScopePreset('thread');
                      setActiveAction('process-comments');
                      setPanelTab('summary');
                    }}
                    className="flex w-full items-center justify-center rounded-xl border border-[var(--accent-amber)]/30 bg-[var(--accent-amber)]/10 px-3 py-2 text-xs font-medium text-[var(--accent-amber)] transition-colors hover:bg-[var(--accent-amber)]/20"
                  >
                    Process thread
                  </button>
                )}
              </div>
            )}
          </div>
        );
      }
    }

    const KIND_COLORS: Record<string, string> = { ask: 'var(--accent-blue)', refine: 'var(--accent-purple)', comment: 'var(--accent-amber)' };
    const KIND_LABELS: Record<string, string> = { ask: 'Questions', refine: 'Rewrite', comment: 'Comment' };

    return (
      <div className="space-y-4">
        {/* Tab toggle */}
        <div className="flex gap-1 rounded-lg bg-[var(--surface)] p-0.5">
          <button
            type="button"
            onClick={() => setPanelTab('summary')}
            className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${panelTab === 'summary' ? 'bg-[var(--surface-overlay)] text-[var(--ink)]' : 'text-[var(--ink-faint)] hover:text-[var(--ink-muted)]'}`}
          >
            Summary
          </button>
          <button
            type="button"
            onClick={() => setPanelTab('threads')}
            className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${panelTab === 'threads' ? 'bg-[var(--surface-overlay)] text-[var(--ink)]' : 'text-[var(--ink-faint)] hover:text-[var(--ink-muted)]'}`}
          >
            Threads{openThreadCount > 0 && ` (${openThreadCount})`}
          </button>
        </div>

        {panelTab === 'summary' ? (
          <>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
                <p className="text-[10px] uppercase text-[var(--ink-faint)]">Words</p>
                <p className="text-sm font-semibold text-[var(--ink)]">{docState.document?.textContent.trim().split(/\s+/).filter(Boolean).length ?? 0}</p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
                <p className="text-[10px] uppercase text-[var(--ink-faint)]">Threads</p>
                <p className="text-sm font-semibold text-[var(--ink)]">{openThreadCount}</p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
                <p className="text-[10px] uppercase text-[var(--ink-faint)]">Patches</p>
                <p className="text-sm font-semibold text-[var(--ink)]">{patchState.patches.length}</p>
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-semibold text-[var(--ink-muted)]">Recent patches</h3>
              {!recentPatches.length && <p className="text-sm text-[var(--ink-faint)]">No edits yet.</p>}
              <div className="space-y-2">
                {recentPatches.map((patch) => (
                  <button
                    key={patch.id}
                    type="button"
                    onClick={() => handleCheckEntailment(patch)}
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-left transition-colors hover:bg-[var(--surface-overlay)]"
                  >
                    <p className="line-clamp-1 text-xs text-[var(--ink-faint)]">{patch.before || '(empty)'}</p>
                    <p className="line-clamp-1 text-xs text-[var(--ink-muted)]">{patch.after || '(empty)'}</p>
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => {
                setProcessScopePreset('all_open');
                setActiveAction('process-comments');
              }}
              disabled={!openCommentCount}
              className="mb-1 flex w-full items-center justify-center rounded-lg border border-[var(--accent-amber)]/30 bg-[var(--accent-amber)]/10 px-3 py-2 text-xs font-medium text-[var(--accent-amber)] transition-colors hover:bg-[var(--accent-amber)]/20 disabled:opacity-40"
            >
              Process ({openCommentCount} open)
            </button>
            {!threadState.threads.length && (
              <p className="py-6 text-center text-sm text-[var(--ink-faint)]">No threads yet.</p>
            )}
            {threadState.threads.filter((t) => t.status !== 'resolved').map((thread) => {
              const preview = thread.kind === 'ask' && thread.questions?.length
                ? thread.questions[0].stem
                : thread.comments[0]?.content ?? thread.anchor.textSnapshot;
              const color = KIND_COLORS[thread.kind] ?? 'var(--ink-faint)';
              const kindLabel = KIND_LABELS[thread.kind] ?? thread.kind;

              return (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => {
                    setActiveThreadId(thread.id);
                    setActiveAction(null);
                  }}
                  className="w-full rounded-lg border border-transparent p-2.5 text-left transition-colors hover:bg-[var(--surface-overlay)]"
                >
                  <div className="mb-1 flex items-center gap-1.5">
                    <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
                    <span className="text-xs font-medium" style={{ color }}>{kindLabel}</span>
                  </div>
                  <p className="line-clamp-2 text-xs leading-relaxed text-[var(--ink-muted)]">{preview}</p>
                </button>
              );
            })}
            {threadState.threads.some((t) => t.status === 'resolved') && (
              <details className="mt-2">
                <summary className="cursor-pointer text-[10px] font-medium uppercase tracking-wider text-[var(--ink-faint)]">
                  Resolved
                </summary>
                <div className="mt-1.5 space-y-1.5">
                  {threadState.threads.filter((t) => t.status === 'resolved').map((thread) => {
                    const preview = thread.kind === 'ask' && thread.questions?.length
                      ? thread.questions[0].stem
                      : thread.comments[0]?.content ?? thread.anchor.textSnapshot;
                    return (
                      <button
                        key={thread.id}
                        type="button"
                        onClick={() => {
                          setActiveThreadId(thread.id);
                          setActiveAction(null);
                        }}
                        className="w-full rounded-lg p-2.5 text-left opacity-50 transition-colors hover:bg-[var(--surface-overlay)] hover:opacity-75"
                      >
                        <p className="line-clamp-2 text-xs leading-relaxed text-[var(--ink-faint)]">{preview}</p>
                      </button>
                    );
                  })}
                </div>
              </details>
            )}
          </div>
        )}
      </div>
    );
  }, [
    activeAction,
    activeThreadId,
    commentRunState.isLoading,
    commentRunState.latestRun?.result,
    commentInput,
    docState.document?.textContent,
    handleApplyCommentRunPatches,
    handleProcessComments,
    handleApplyProposal,
    hasFocusedText,
    includeAskComments,
    includeRefineComments,
    isBusy,
    nearbyOpenComments,
    openCommentCount,
    openThreadCount,
    panelTab,
    patchState.patches,
    processScopePreset,
    proposals,
    recentPatches,
    savedCommentThread,
    threadState.answerQuestion,
    threadState.threads,
    threadState.updateStatus
  ]);

  return (
    <main className="mx-auto w-full max-w-[1440px] px-6 pb-12 pt-6">
      <header className="mb-6 flex items-center justify-between">
        <DocumentList
          documents={docState.documents}
          currentId={docState.document?.id ?? null}
          currentTitle={docState.document?.title ?? ''}
          onSelect={handleDocumentSelect}
          onNew={handleCreateDocument}
          onTitleChange={(title) => {
            if (!docState.document) return;
            void docState.save(docState.document.id, { title });
          }}
        />
        <div className="flex items-center gap-2">
          <div className="relative">
            <div className="inline-flex rounded-lg border border-[var(--border)]">
              <a
                href={docState.document ? `/api/export/${docState.document.id}` : '#'}
                aria-disabled={!docState.document}
                className="flex items-center gap-1.5 rounded-l-lg px-3 py-1.5 text-xs text-[var(--ink-faint)] transition-colors hover:bg-[var(--surface-overlay)] hover:text-[var(--ink-muted)] aria-disabled:pointer-events-none aria-disabled:opacity-50"
              >
                <Download size={13} />
                Export
              </a>
              <details className="group relative">
                <summary
                  aria-label="Export options"
                  className="flex cursor-pointer list-none items-center rounded-r-lg border-l border-[var(--border)] px-2 text-[var(--ink-faint)] transition-colors hover:bg-[var(--surface-overlay)] hover:text-[var(--ink-muted)] [&::-webkit-details-marker]:hidden"
                >
                  <ChevronDown size={13} />
                </summary>
                <div className="absolute right-0 top-[calc(100%+6px)] z-20 w-44 rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] p-1 shadow-lg">
                  <a
                    href={docState.document ? `/api/export/${docState.document.id}?include_history=1` : '#'}
                    aria-disabled={!docState.document}
                    className="block rounded-md px-2 py-1.5 text-xs text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-overlay)] hover:text-[var(--ink)] aria-disabled:pointer-events-none aria-disabled:opacity-50"
                  >
                    Export with history
                  </a>
                </div>
              </details>
            </div>
          </div>
        </div>
      </header>

      <section className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div ref={editorWrapperRef} className="relative rounded-xl border border-[var(--border)] bg-[var(--surface-raised)]">
          <Editor
            ref={editorRef}
            document={docState.document}
            onSave={(content, textContent) => {
              if (!docState.document) return;
              void docState.save(docState.document.id, { content, textContent });
            }}
            onPatch={handlePatch}
            onThreadClick={(threadId) => {
              setActiveThreadId(threadId);
              setActiveAction(null);
            }}
            activeThreadId={activeThreadId}
            onNavigatorAction={(action) => {
              setActiveAction(action);
              setActiveThreadId(null);
              setSavedCommentThread(null);
            }}
            onNavigatorStateChange={setNavigatorState}
            onFocusedUnitChange={setFocusedSelection}
            onToggleHelp={() => setShowHelp((prev) => !prev)}
            onCommandPalette={openCommandPalette}
            onDismissAction={() => {
              if (activeAction === 'comment' && commentInput.trim()) {
                if (!window.confirm('You have an unsaved comment. Discard it?')) return;
              }
              setActiveAction(null);
              setActiveThreadId(null);
              setCommentInput('');
            }}
          />
        </div>

        <aside className="space-y-4">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-4">{panel}</div>
        </aside>
      </section>

      <FloatingToolbar
        editorRef={editorRef}
        editorWrapperRef={editorWrapperRef}
        navigator={navigatorState}
        onAction={(action) => {
          setActiveAction(action);
          setActiveThreadId(null);
          setSavedCommentThread(null);
          editorRef.current?.triggerNavigatorAction(action);
        }}
        onEdit={() => {
          setActiveAction(null);
          editorRef.current?.setNavigatorMode('editing');
        }}
        onProcessComments={() => {
          setProcessScopePreset('all_open');
          setActiveAction('process-comments');
          setActiveThreadId(null);
        }}
      />

      {showCommandPalette && (
        <>
          {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
          <div className="fixed inset-0 z-40" onClick={closeCommandPalette} />
          <div
            className="fixed left-1/2 top-1/3 z-50 -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[var(--border)] px-4 py-2.5 shadow-xl"
            style={{ backgroundColor: 'var(--surface-raised)' }}
          >
            <button
              type="button"
              onClick={() => { toggleMode(); closeCommandPalette(); }}
              className="flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-overlay)] hover:text-[var(--ink)]"
            >
              <span>{navigatorState?.mode === 'editing' ? 'Switch to reading mode' : 'Switch to editing mode'}</span>
              <kbd className="ml-auto rounded border border-[var(--border)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--ink-faint)]">↵</kbd>
            </button>
          </div>
        </>
      )}

      {navigatorState?.mode === 'editing' && (
        <button
          type="button"
          onClick={() => editorRef.current?.setNavigatorMode('reading')}
          className="fixed bottom-4 left-1/2 z-20 -translate-x-1/2 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--ink-muted)] shadow-sm backdrop-blur-sm transition-colors hover:text-[var(--ink)]"
          style={{ backgroundColor: 'rgba(28, 25, 23, 0.84)' }}
        >
          Editing <span className="mx-1 text-[var(--ink-faint)]">·</span> click gutter or <kbd className="mx-0.5 rounded border border-[var(--border)] px-1 py-0.5 font-mono text-[10px]">⌘K</kbd> to return
        </button>
      )}

      {/* Help hint — always visible in bottom-right */}
      <button
        type="button"
        onClick={() => setShowHelp((prev) => !prev)}
        className="fixed bottom-4 right-4 z-20 flex size-7 items-center justify-center rounded-full border border-[var(--border)] text-xs text-[var(--ink-faint)] shadow-sm backdrop-blur-sm transition-colors hover:text-[var(--ink-muted)]"
        style={{ backgroundColor: 'rgba(28, 25, 23, 0.84)' }}
        title="Keyboard shortcuts (?)"
      >
        ?
      </button>

      {/* Keyboard shortcuts overlay */}
      {showHelp && (
        <>
          {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
          <div className="fixed inset-0 z-30 bg-black/50 backdrop-blur-sm" onClick={() => setShowHelp(false)} />
          <div className="fixed left-1/2 top-1/2 z-40 w-full max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-xl border border-[var(--border)] p-5 shadow-xl" style={{ backgroundColor: 'var(--surface-raised)' }}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--ink)]">Keyboard shortcuts</h2>
              <button type="button" onClick={() => setShowHelp(false)} className="text-xs text-[var(--ink-faint)] hover:text-[var(--ink-muted)]">
                <kbd className="rounded border border-[var(--border)] px-1.5 py-0.5 font-mono text-[10px]">Esc</kbd>
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-faint)]">Navigate</h3>
                <div className="space-y-1">
                  <KbdRow keys="j / k" label="Move down / up" />
                  <KbdRow keys="Tab" label="Cycle paragraph → block → sentence" />
                  <KbdRow keys="click" label="Focus a paragraph" />
                </div>
              </div>

              <div>
                <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-faint)]">Actions</h3>
                <div className="space-y-1">
                  <KbdRow keys="c" label="Comment" />
                  <KbdRow keys="a" label="Ask" />
                  <KbdRow keys="r" label="Refine" />
                </div>
              </div>

              <div>
                <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-faint)]">Edit</h3>
                <div className="space-y-1">
                  <KbdRow keys="i / Enter" label="Start editing" />
                  <KbdRow keys="Esc" label="Stop editing" />
                  <KbdRow keys="⌘K" label="Command palette (toggle mode)" />
                </div>
              </div>
            </div>
          </div>
        </>
      )}

    </main>
  );
}
