'use client';

import type { ChangeEvent } from 'react';
import { FileText, Plus, ChevronDown } from 'lucide-react';

type DocSummary = { id: string; title: string; updatedAt: string };

type Props = {
  documents: DocSummary[];
  currentId: string | null;
  currentTitle: string;
  onSelect: (id: string) => void;
  onNew: () => void;
  onTitleChange: (title: string) => void;
};

export function DocumentList({ documents, currentId, currentTitle, onSelect, onNew, onTitleChange }: Props) {
  function handleSelect(event: ChangeEvent<HTMLSelectElement>) {
    onSelect(event.target.value);
  }

  return (
    <div className="flex items-center gap-3">
      <FileText size={16} className="text-[var(--ink-faint)]" />
      <input
        value={currentTitle}
        onChange={(event) => onTitleChange(event.target.value)}
        className="min-w-48 border-0 bg-transparent px-0 py-1 text-sm font-semibold text-[var(--ink)] outline-none placeholder:text-[var(--ink-faint)] focus:outline-none"
        placeholder="Document title"
      />
      {documents.length > 1 && (
        <div className="relative">
          <select
            value={currentId ?? ''}
            onChange={handleSelect}
            className="appearance-none rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] py-1.5 pl-3 pr-7 text-xs text-[var(--ink-muted)] outline-none transition-colors hover:border-[var(--ink-faint)] focus-visible:ring-1 focus-visible:ring-[var(--ring)]"
          >
            {documents.map((doc) => (
              <option key={doc.id} value={doc.id}>
                {doc.title}
              </option>
            ))}
          </select>
          <ChevronDown size={12} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-faint)]" />
        </div>
      )}
      <button
        type="button"
        onClick={onNew}
        className="flex items-center gap-1.5 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs text-[var(--ink-faint)] transition-colors hover:bg-[var(--surface-overlay)] hover:text-[var(--ink-muted)]"
      >
        <Plus size={12} />
        New
      </button>
    </div>
  );
}
