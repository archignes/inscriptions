'use client';

import type { Thread } from '@inscriptions/core';
import { X, Pin, MessageCircle } from 'lucide-react';
import { cn } from '@/lib/cn';

type Props = {
  threads: Thread[];
  activeThreadId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onThreadClick: (threadId: string) => void;
  onProcessComments?: () => void;
};

const STATUS_CONFIG: Record<Thread['status'], { label: string; icon?: typeof Pin }> = {
  pinned: { label: 'Pinned', icon: Pin },
  open: { label: 'Open' },
  resolved: { label: 'Resolved' }
};

const KIND_COLORS: Record<string, string> = {
  ask: 'var(--accent-blue)',
  refine: 'var(--accent-purple)'
};

const KIND_LABELS: Record<string, string> = {
  ask: 'Questions',
  refine: 'Rewrite',
  comment: 'Comment'
};

export function ThreadSidebar({
  threads,
  activeThreadId,
  isOpen,
  onClose,
  onThreadClick,
  onProcessComments
}: Props) {
  const openCommentCount = threads.filter((thread) => thread.kind === 'comment' && thread.status === 'open').length;
  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/40 backdrop-blur-sm transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Panel */}
      <aside
        className={cn(
          'fixed right-0 top-0 z-30 flex h-dvh w-80 flex-col border-l border-[var(--border)] bg-[var(--surface)] transition-transform duration-300 ease-out',
          isOpen ? 'translate-x-0' : 'translate-x-full'
        )}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
          <div className="flex items-center gap-2">
            <MessageCircle size={14} className="text-[var(--ink-faint)]" />
            <h2 className="text-sm font-semibold">Threads</h2>
            <span className="rounded-full bg-[var(--surface-overlay)] px-2 py-0.5 text-xs text-[var(--ink-faint)]">
              {threads.filter((t) => t.status !== 'resolved').length}
            </span>
          </div>
          <div className="flex items-center gap-1">
            {onProcessComments && (
              <button
                type="button"
                onClick={onProcessComments}
                className="rounded-md border border-[var(--border)] px-2 py-1 text-[10px] text-[var(--ink-faint)] transition-colors hover:bg-[var(--surface-overlay)] hover:text-[var(--ink)]"
              >
                Process ({openCommentCount} open)
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--ink-faint)] transition-colors hover:bg-[var(--surface-overlay)] hover:text-[var(--ink)]"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {(['pinned', 'open', 'resolved'] as const).map((status) => {
            const group = threads.filter((t) => t.status === status);
            if (!group.length) return null;
            const config = STATUS_CONFIG[status];

            return (
              <section key={status}>
                <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--ink-faint)]">
                  {config.icon && <config.icon size={10} />}
                  {config.label}
                </h3>
                <ul className="space-y-1.5">
                  {group.map((thread) => {
                    const preview = thread.kind === 'ask' && thread.questions?.length
                      ? thread.questions[0].stem
                      : thread.comments[0]?.content ?? 'No comments';
                    const color = KIND_COLORS[thread.kind] ?? 'var(--ink-faint)';
                    const kindLabel = KIND_LABELS[thread.kind] ?? thread.kind;
                    const active = activeThreadId === thread.id;

                    return (
                      <li key={thread.id}>
                        <button
                          type="button"
                          onClick={() => onThreadClick(thread.id)}
                          className={cn(
                            'w-full rounded-lg border p-2.5 text-left transition-all duration-150',
                            active
                              ? 'border-[var(--accent-blue)]/40 bg-[var(--accent-blue)]/5'
                              : 'border-transparent hover:bg-[var(--surface-raised)]'
                          )}
                        >
                          <div className="mb-1 flex items-center gap-1.5">
                            <span
                              className="inline-block h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: color }}
                            />
                            <span className="text-xs font-medium" style={{ color }}>
                              {kindLabel}
                            </span>
                          </div>
                          <p className="line-clamp-2 text-xs leading-relaxed text-[var(--ink-muted)]">
                            {preview}
                          </p>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}

          {!threads.length && (
            <p className="py-8 text-center text-sm text-[var(--ink-faint)]">
              No threads yet.
            </p>
          )}
        </div>
      </aside>
    </>
  );
}
