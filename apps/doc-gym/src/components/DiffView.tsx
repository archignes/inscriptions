'use client';

import { diffWords } from 'diff';

type Props = {
  before: string;
  after: string;
};

export function DiffView({ before, after }: Props) {
  const parts = diffWords(before, after);

  return (
    <p className="text-sm leading-relaxed">
      {parts.map((part, index) => {
        if (part.added) {
          return (
            <span key={index} className="rounded-sm bg-[var(--accent-green)]/15 px-0.5 text-[var(--accent-green)]">
              {part.value}
            </span>
          );
        }
        if (part.removed) {
          return (
            <span key={index} className="rounded-sm bg-[var(--accent-rose)]/15 px-0.5 text-[var(--accent-rose)] line-through">
              {part.value}
            </span>
          );
        }
        return (
          <span key={index} className="text-[var(--ink-muted)]">
            {part.value}
          </span>
        );
      })}
    </p>
  );
}
