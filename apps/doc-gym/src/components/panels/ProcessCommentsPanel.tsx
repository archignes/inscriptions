'use client';

import { useMemo, useState } from 'react';
import { Check, Copy, Play } from 'lucide-react';
import { DiffView } from '@/components/DiffView';

type Scope = 'thread' | 'section' | 'all_open';
type Goal = 'rewrite' | 'tasks' | 'themes';

type ResultPatch = {
  id?: string;
  block_locator: string;
  before_text: string;
  after_text: string;
  diff_text: string;
  rationale_md: string;
  covers_comments: Array<{ thread_id: string; comment_snippet: string }>;
  entailments: Array<{ targetHint: string; reason: string }>;
  surprise_note?: string;
  applied?: boolean;
};

type Props = {
  openCommentCount: number;
  defaultScope?: Scope;
  selectedThreadId?: string | null;
  isLoading: boolean;
  result: {
    meta_change_note: {
      summary_md: string;
      themes: string[];
      entailments: Array<{ targetHint: string; reason: string }>;
      assumptions: string[];
      tradeoffs: string[];
      open_questions: string[];
    };
    patches: ResultPatch[];
  } | null;
  onProcess: (payload: { scope: Scope; goal: Goal; threadId?: string; stylePreset?: string; guidance?: string }) => void;
  onApply: (patches: ResultPatch[], resolveCoveredComments: boolean) => void;
};

export function ProcessCommentsPanel({
  openCommentCount,
  defaultScope = 'all_open',
  selectedThreadId,
  isLoading,
  result,
  onProcess,
  onApply
}: Props) {
  const [scope, setScope] = useState<Scope>(defaultScope);
  const [goal, setGoal] = useState<Goal>('rewrite');
  const [stylePreset, setStylePreset] = useState('Keep voice');
  const [guidance, setGuidance] = useState('');
  const [resolveCoveredComments, setResolveCoveredComments] = useState(false);
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});

  const selectedPatches = useMemo(() => {
    if (!result) return [];
    return result.patches.filter((patch) => patch.id && checkedIds[patch.id]);
  }, [checkedIds, result]);

  const hasResult = !!result;

  function togglePatch(id: string, checked: boolean) {
    setCheckedIds((current) => ({ ...current, [id]: checked }));
  }

  async function copyMeta() {
    if (!result) return;
    const text = [
      result.meta_change_note.summary_md,
      `Themes: ${result.meta_change_note.themes.join(', ')}`,
      `Assumptions: ${result.meta_change_note.assumptions.join(' | ')}`,
      `Tradeoffs: ${result.meta_change_note.tradeoffs.join(' | ')}`,
      `Open questions: ${result.meta_change_note.open_questions.join(' | ')}`
    ].join('\n');
    await navigator.clipboard.writeText(text);
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label className="text-xs font-medium text-[var(--ink-muted)]">Scope</label>
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-[var(--surface)] p-0.5">
          <button
            type="button"
            onClick={() => setScope('thread')}
            className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${scope === 'thread' ? 'bg-[var(--surface-overlay)] text-[var(--ink)]' : 'text-[var(--ink-faint)] hover:text-[var(--ink-muted)]'}`}
          >
            This thread
          </button>
          <button
            type="button"
            onClick={() => setScope('section')}
            className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${scope === 'section' ? 'bg-[var(--surface-overlay)] text-[var(--ink)]' : 'text-[var(--ink-faint)] hover:text-[var(--ink-muted)]'}`}
          >
            This section
          </button>
          <button
            type="button"
            onClick={() => setScope('all_open')}
            className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${scope === 'all_open' ? 'bg-[var(--surface-overlay)] text-[var(--ink)]' : 'text-[var(--ink-faint)] hover:text-[var(--ink-muted)]'}`}
          >
            All open
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-xs font-medium text-[var(--ink-muted)]">Goal</label>
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-[var(--surface)] p-0.5">
          <button
            type="button"
            onClick={() => setGoal('rewrite')}
            className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${goal === 'rewrite' ? 'bg-[var(--surface-overlay)] text-[var(--ink)]' : 'text-[var(--ink-faint)] hover:text-[var(--ink-muted)]'}`}
          >
            Rewrite
          </button>
          <button
            type="button"
            onClick={() => setGoal('tasks')}
            className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${goal === 'tasks' ? 'bg-[var(--surface-overlay)] text-[var(--ink)]' : 'text-[var(--ink-faint)] hover:text-[var(--ink-muted)]'}`}
          >
            Tasks
          </button>
          <button
            type="button"
            onClick={() => setGoal('themes')}
            className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${goal === 'themes' ? 'bg-[var(--surface-overlay)] text-[var(--ink)]' : 'text-[var(--ink-faint)] hover:text-[var(--ink-muted)]'}`}
          >
            Themes
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="process-style" className="text-xs font-medium text-[var(--ink-muted)]">Style</label>
        <select
          id="process-style"
          value={stylePreset}
          onChange={(event) => setStylePreset(event.target.value)}
          className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
        >
          <option>Keep voice</option>
          <option>Make clearer</option>
          <option>Make more specific</option>
          <option>Shorten</option>
        </select>
      </div>

      <div className="space-y-2">
        <label htmlFor="process-guidance" className="text-xs font-medium text-[var(--ink-muted)]">Guidance</label>
        <textarea
          id="process-guidance"
          value={guidance}
          onChange={(event) => setGuidance(event.target.value)}
          rows={3}
          placeholder="Any constraints for this run"
          className="w-full resize-y rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] outline-none transition-colors placeholder:text-[var(--ink-faint)]"
        />
      </div>

      <button
        type="button"
        disabled={openCommentCount === 0 || isLoading}
        onClick={() =>
          onProcess({
            scope,
            goal,
            threadId: scope === 'thread' ? selectedThreadId ?? undefined : undefined,
            stylePreset,
            guidance: guidance.trim() || undefined
          })
        }
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--accent-amber)]/30 bg-[var(--accent-amber)]/10 px-4 py-2.5 text-sm font-medium text-[var(--accent-amber)] transition-all hover:bg-[var(--accent-amber)]/20 disabled:opacity-30"
      >
        <Play size={15} />
        {isLoading ? 'Processing comments…' : `Process (${openCommentCount} open)`}
      </button>

      {!hasResult && (
        <p className="py-6 text-center text-sm text-[var(--ink-faint)]">
          Run processing to generate a meta note and patch suggestions.
        </p>
      )}

      {result && (
        <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[var(--ink-muted)]">Meta change note</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-faint)]">{result.meta_change_note.summary_md}</p>
            </div>
            <button
              type="button"
              onClick={copyMeta}
              aria-label="Copy meta note"
              className="rounded-md border border-[var(--border)] p-1.5 text-[var(--ink-faint)] transition-colors hover:bg-[var(--surface-overlay)]"
            >
              <Copy size={13} />
            </button>
          </div>
          <p className="text-[11px] text-[var(--ink-faint)]">Themes: {result.meta_change_note.themes.join(', ') || 'None'}</p>
          {!!result.meta_change_note.open_questions.length && (
            <p className="text-[11px] text-[var(--ink-faint)]">Open: {result.meta_change_note.open_questions.join(' | ')}</p>
          )}
        </div>
      )}

      {result?.patches.map((patch, index) => (
        <article key={patch.id ?? `${patch.block_locator}-${index}`} className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-[var(--ink-muted)]">{patch.block_locator}</p>
              <p className="text-[11px] text-[var(--ink-faint)]">{patch.covers_comments.length} comments covered</p>
            </div>
            {patch.id && (
              <input
                type="checkbox"
                checked={!!checkedIds[patch.id]}
                onChange={(event) => togglePatch(patch.id!, event.target.checked)}
                className="size-3.5 accent-[var(--accent-green)]"
              />
            )}
          </div>
          <DiffView before={patch.before_text} after={patch.after_text} />
          <p className="text-xs text-[var(--ink-faint)]">{patch.rationale_md}</p>
          {patch.applied && (
            <p className="inline-flex items-center gap-1 text-[11px] text-[var(--accent-green)]">
              <Check size={11} />
              Applied
            </p>
          )}
        </article>
      ))}

      {result?.patches.length ? (
        <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
          <label className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
            <input
              type="checkbox"
              checked={resolveCoveredComments}
              onChange={(event) => setResolveCoveredComments(event.target.checked)}
              className="size-3.5 accent-[var(--accent-green)]"
            />
            Resolve comments covered by applied patches
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!selectedPatches.length}
              onClick={() => onApply(selectedPatches, resolveCoveredComments)}
              className="rounded-lg border border-[var(--accent-green)]/40 bg-[var(--accent-green)]/10 px-3 py-2 text-xs font-medium text-[var(--accent-green)] transition-colors hover:bg-[var(--accent-green)]/20 disabled:opacity-40"
            >
              Apply selected
            </button>
            <button
              type="button"
              onClick={() => onApply(result.patches, resolveCoveredComments)}
              className="rounded-lg border border-[var(--accent-green)]/40 bg-[var(--accent-green)]/10 px-3 py-2 text-xs font-medium text-[var(--accent-green)] transition-colors hover:bg-[var(--accent-green)]/20"
            >
              Apply all
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
