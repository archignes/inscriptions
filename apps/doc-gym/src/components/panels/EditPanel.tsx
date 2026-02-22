'use client';

import type { PatchEvent } from '@inscriptions/core';
import { Clock, Shield, AlertTriangle, MinusCircle } from 'lucide-react';

function truncateText(value: string, max = 120) {
  if (value.length <= max) return value;
  return `${value.slice(0, max)}\u2026`;
}

type Props = {
  patches: PatchEvent[];
  onCheckEntailment: (patch: PatchEvent) => void;
  isLoading: boolean;
};

function EntailmentBadge({ status }: { status: string }) {
  if (status === 'entailed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-green)]/10 px-2 py-0.5 text-xs font-medium text-[var(--accent-green)]">
        <Shield size={10} /> Preserved
      </span>
    );
  }
  if (status === 'contradicted') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-rose)]/10 px-2 py-0.5 text-xs font-medium text-[var(--accent-rose)]">
        <AlertTriangle size={10} /> Changed meaning
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-overlay)] px-2 py-0.5 text-xs text-[var(--ink-faint)]">
      <MinusCircle size={10} /> Unclear
    </span>
  );
}

function UncheckedBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-overlay)] px-2 py-0.5 text-xs text-[var(--ink-faint)]">
      <MinusCircle size={10} /> Not checked
    </span>
  );
}

function SourceBadge({ source }: { source: string }) {
  const label = source === 'user-edit' ? 'Manual' : source === 'refine-apply' ? 'Refined' : 'Initial';
  return (
    <span className="rounded-md bg-[var(--surface-overlay)] px-1.5 py-0.5 text-xs text-[var(--ink-faint)]">
      {label}
    </span>
  );
}

export function EditPanel({ patches, onCheckEntailment, isLoading }: Props) {
  return (
    <div className="space-y-3">
      {!patches.length && (
        <p className="py-8 text-center text-sm text-[var(--ink-faint)]">
          Start editing the document.<br />
          <span className="text-xs">Changes will appear here automatically.</span>
        </p>
      )}

      {patches.map((patch) => {
        const status = patch.entailment?.status;

        return (
          <article
            key={patch.id}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5"
          >
            <div className="mb-2.5 flex items-center gap-2 text-xs text-[var(--ink-faint)]">
              <Clock size={11} />
              <time>{new Date(patch.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
              <SourceBadge source={patch.source} />
              {status ? <EntailmentBadge status={status} /> : <UncheckedBadge />}
            </div>

            <div className="space-y-1 text-sm">
              <p className="text-[var(--ink-faint)] line-through decoration-[var(--accent-rose)]/40">
                {truncateText(patch.before || '(empty)')}
              </p>
              <p className="text-[var(--ink-muted)]">
                {truncateText(patch.after || '(empty)')}
              </p>
            </div>

            {!status && (
              <button
                type="button"
                onClick={() => onCheckEntailment(patch)}
                disabled={isLoading}
                className="mt-2.5 flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--ink-faint)] transition-colors hover:bg-[var(--surface-overlay)] hover:text-[var(--ink-muted)] disabled:opacity-30"
              >
                <Shield size={12} />
                Check meaning
              </button>
            )}
          </article>
        );
      })}
    </div>
  );
}
