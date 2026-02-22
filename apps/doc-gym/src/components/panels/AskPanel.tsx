'use client';

import { useState } from 'react';
import type { Thread } from '@inscriptions/core';
import { MessageCircleQuestion, CheckCircle2, Circle } from 'lucide-react';

type Props = {
  hasSelection: boolean;
  isLoading: boolean;
  threads: Thread[];
  includedOpenComments: Array<{ threadId: string; comment: string; anchorText: string }>;
  includeOpenComments: boolean;
  onToggleIncludeOpenComments: (next: boolean) => void;
  onGenerate: (userContext?: string, askMode?: 'ask_doc' | 'ask_me') => void;
  onUpdateStatus: (threadId: string, status: Thread['status']) => void;
  onAnswerQuestion: (threadId: string, questionId: string, selected: string) => void;
};

function QuestionCard({
  thread,
  onUpdateStatus,
  onAnswerQuestion
}: {
  thread: Thread;
  onUpdateStatus: Props['onUpdateStatus'];
  onAnswerQuestion: Props['onAnswerQuestion'];
}) {
  const answeredCount = thread.questions.filter((q) => q.selected).length;
  const totalCount = thread.questions.length;
  const allAnswered = answeredCount === totalCount;

  return (
    <article className="rounded-xl border border-[var(--border)] bg-[var(--surface)] transition-colors">
      {/* Anchor snippet */}
      <div className="border-b border-[var(--border-subtle)] px-3.5 py-2.5">
        <p className="text-xs text-[var(--ink-faint)] italic leading-relaxed">
          &ldquo;{thread.anchor.textSnapshot}&rdquo;
        </p>
        <div className="mt-1.5 flex items-center justify-between">
          <span className="text-[10px] font-medium text-[var(--ink-faint)]">
            {answeredCount}/{totalCount} answered
          </span>
          {allAnswered && thread.status === 'open' && (
            <button
              type="button"
              onClick={() => onUpdateStatus(thread.id, 'resolved')}
              className="flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium text-[var(--accent-green)] transition-colors hover:bg-[var(--accent-green)]/10"
            >
              <CheckCircle2 size={10} />
              Resolve
            </button>
          )}
        </div>
      </div>

      {/* Questions */}
      <div className="divide-y divide-[var(--border-subtle)]">
        {thread.questions.map((question, index) => (
          <div key={question.id} className="px-3.5 py-3">
            <p className="mb-2 text-sm font-medium leading-snug text-[var(--ink)]">
              <span className="mr-1.5 text-xs text-[var(--ink-faint)]">{index + 1}.</span>
              {question.stem}
            </p>
            <div className="space-y-1">
              {question.options.map((option) => {
                const isSelected = question.selected === option.label;
                return (
                  <button
                    key={option.label}
                    type="button"
                    onClick={() => onAnswerQuestion(thread.id, question.id, option.label)}
                    className={`group/opt w-full rounded-lg border px-3 py-2 text-left transition-all duration-150 ${
                      isSelected
                        ? 'border-[var(--accent-blue)]/40 bg-[var(--accent-blue)]/10'
                        : 'border-transparent hover:bg-[var(--surface-overlay)]'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <span className="mt-0.5 flex-shrink-0">
                        {isSelected ? (
                          <CheckCircle2 size={13} className="text-[var(--accent-blue)]" />
                        ) : (
                          <Circle size={13} className="text-[var(--ink-faint)] group-hover/opt:text-[var(--ink-muted)]" />
                        )}
                      </span>
                      <div>
                        <span className={`text-xs font-semibold ${isSelected ? 'text-[var(--accent-blue)]' : 'text-[var(--ink-muted)]'}`}>
                          {option.label}
                        </span>
                        <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-faint)]">
                          {option.description}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </article>
  );
}

export function AskPanel({
  hasSelection,
  isLoading,
  threads,
  includedOpenComments,
  includeOpenComments,
  onToggleIncludeOpenComments,
  onGenerate,
  onUpdateStatus,
  onAnswerQuestion
}: Props) {
  const [userContext, setUserContext] = useState('');
  const [askMode, setAskMode] = useState<'ask_doc' | 'ask_me'>('ask_doc');
  const askThreads = threads.filter((t) => t.kind === 'ask' && t.status !== 'resolved');
  const hasThreads = askThreads.length > 0;

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label htmlFor="ask-user-context" className="text-xs font-medium text-[var(--ink-muted)]">
          Context (optional)
        </label>
        <textarea
          id="ask-user-context"
          autoFocus
          value={userContext}
          onChange={(event) => setUserContext(event.target.value)}
          rows={3}
          placeholder="I'm not sure if this section is for teachers or students."
          className="w-full resize-y rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] outline-none transition-colors placeholder:text-[var(--ink-faint)] focus:border-[var(--accent-blue)]/50"
        />
        <div className="flex gap-1 rounded-lg bg-[var(--surface)] p-0.5">
          <button
            type="button"
            onClick={() => setAskMode('ask_doc')}
            className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${askMode === 'ask_doc' ? 'bg-[var(--surface-overlay)] text-[var(--ink)]' : 'text-[var(--ink-faint)] hover:text-[var(--ink-muted)]'}`}
          >
            AskDoc
          </button>
          <button
            type="button"
            onClick={() => setAskMode('ask_me')}
            className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${askMode === 'ask_me' ? 'bg-[var(--surface-overlay)] text-[var(--ink)]' : 'text-[var(--ink-faint)] hover:text-[var(--ink-muted)]'}`}
          >
            AskMe
          </button>
        </div>
        {includedOpenComments.length > 0 && (
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2.5">
            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span className="text-xs text-[var(--ink-muted)]">Including {includedOpenComments.length} open comments</span>
              <input
                type="checkbox"
                checked={includeOpenComments}
                onChange={(event) => onToggleIncludeOpenComments(event.target.checked)}
                className="size-3.5 accent-[var(--accent-blue)]"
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
        onClick={() => onGenerate(userContext.trim() || undefined, askMode)}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--accent-blue)]/30 bg-[var(--accent-blue)]/10 px-4 py-2.5 text-sm font-medium text-[var(--accent-blue)] transition-all hover:bg-[var(--accent-blue)]/20 disabled:opacity-30 disabled:hover:bg-[var(--accent-blue)]/10"
      >
        <MessageCircleQuestion size={15} />
        {isLoading ? 'Generating questions\u2026' : hasSelection ? 'Generate questions' : 'Select text to ask'}
      </button>

      {!hasThreads && !isLoading && (
        <p className="py-8 text-center text-sm text-[var(--ink-faint)]">
          Select a passage and ask.<br />
          <span className="text-xs">Questions will anchor to your selection.</span>
        </p>
      )}

      {askThreads.map((thread) => (
        <QuestionCard
          key={thread.id}
          thread={thread}
          onUpdateStatus={onUpdateStatus}
          onAnswerQuestion={onAnswerQuestion}
        />
      ))}
    </div>
  );
}
