'use client';

import { useState } from 'react';
import type { RefineProposal } from '@inscriptions/core';
import { DiffView } from '@/components/DiffView';
import { Sparkles, Check } from 'lucide-react';

type Props = {
  hasSelection: boolean;
  isLoading: boolean;
  proposals: RefineProposal[];
  includedOpenComments: Array<{ threadId: string; comment: string; anchorText: string }>;
  includeOpenComments: boolean;
  onToggleIncludeOpenComments: (next: boolean) => void;
  onGenerate: (userDirection?: string, scope?: 'selection' | 'block') => void;
  onApply: (proposal: RefineProposal) => void;
};

export function RefinePanel({
  hasSelection,
  isLoading,
  proposals,
  includedOpenComments,
  includeOpenComments,
  onToggleIncludeOpenComments,
  onGenerate,
  onApply
}: Props) {
  const [userDirection, setUserDirection] = useState('');
  const [scope, setScope] = useState<'selection' | 'block'>('selection');

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label htmlFor="refine-user-direction" className="text-xs font-medium text-[var(--ink-muted)]">
          Direction (optional)
        </label>
        <textarea
          id="refine-user-direction"
          autoFocus
          value={userDirection}
          onChange={(event) => setUserDirection(event.target.value)}
          rows={3}
          placeholder="Make this more direct."
          className="w-full resize-y rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] outline-none transition-colors placeholder:text-[var(--ink-faint)] focus:border-[var(--accent-purple)]/50"
        />
        <div className="space-y-1">
          <p className="text-xs font-medium text-[var(--ink-muted)]">Scope</p>
          <div className="flex gap-1 rounded-lg bg-[var(--surface)] p-0.5">
            <button
              type="button"
              onClick={() => setScope('selection')}
              className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${scope === 'selection' ? 'bg-[var(--surface-overlay)] text-[var(--ink)]' : 'text-[var(--ink-faint)] hover:text-[var(--ink-muted)]'}`}
            >
              Selected span
            </button>
            <button
              type="button"
              onClick={() => setScope('block')}
              className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${scope === 'block' ? 'bg-[var(--surface-overlay)] text-[var(--ink)]' : 'text-[var(--ink-faint)] hover:text-[var(--ink-muted)]'}`}
            >
              Current block
            </button>
          </div>
        </div>
        {includedOpenComments.length > 0 && (
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span className="text-xs text-[var(--ink-muted)]">Including {includedOpenComments.length} open comments</span>
              <input
                type="checkbox"
                checked={includeOpenComments}
                onChange={(event) => onToggleIncludeOpenComments(event.target.checked)}
                className="size-3.5 accent-[var(--accent-purple)]"
              />
            </label>
            {includeOpenComments && (
              <div className="mt-2 space-y-1.5">
                {includedOpenComments.slice(0, 3).map((comment) => (
                  <p key={comment.threadId} className="line-clamp-2 text-[11px] text-[var(--ink-faint)]">
                    • {comment.comment}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      <button
        type="button"
        disabled={!hasSelection || isLoading}
        onClick={() => onGenerate(userDirection.trim() || undefined, scope)}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--accent-purple)]/30 bg-[var(--accent-purple)]/10 px-4 py-2.5 text-sm font-medium text-[var(--accent-purple)] transition-all hover:bg-[var(--accent-purple)]/20 disabled:opacity-30 disabled:hover:bg-[var(--accent-purple)]/10"
      >
        <Sparkles size={15} />
        {isLoading ? 'Generating rewrites...' : hasSelection ? 'Generate proposals' : 'Select text to refine'}
      </button>

      {!proposals.length && !isLoading && (
        <p className="py-8 text-center text-sm text-[var(--ink-faint)]">
          Select a passage and refine.<br />
          <span className="text-xs">You&rsquo;ll see rewrite proposals with diffs.</span>
        </p>
      )}

      {proposals.map((proposal, idx) => (
        <article
          key={`${proposal.revised}-${idx}`}
          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          <DiffView before={proposal.original} after={proposal.revised} />
          <p className="mt-2.5 text-xs leading-relaxed text-[var(--ink-faint)] italic">
            {proposal.rationale}
          </p>
          <button
            type="button"
            onClick={() => onApply(proposal)}
            className="mt-3 flex items-center gap-1.5 rounded-lg bg-[var(--accent-purple)]/10 px-3 py-1.5 text-xs font-medium text-[var(--accent-purple)] transition-colors hover:bg-[var(--accent-purple)]/20"
          >
            <Check size={12} />
            Apply this rewrite
          </button>
        </article>
      ))}
    </div>
  );
}
