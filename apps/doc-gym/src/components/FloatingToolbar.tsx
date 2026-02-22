'use client';

import { useEffect, useMemo, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { HelpCircle, MessageSquare, Pencil, Play, Sparkles } from 'lucide-react';
import type { EditorHandle } from '@/components/Editor';
import type { NavigatorAction, NavigatorState } from '@/extensions/navigator';

type Props = {
  editorRef: RefObject<EditorHandle | null>;
  editorWrapperRef: RefObject<HTMLDivElement | null>;
  navigator: NavigatorState | null;
  onAction: (action: NavigatorAction) => void;
  onEdit: () => void;
  onProcessComments: () => void;
};

type Position = { top: number; left: number };

function IconButton({
  ariaLabel,
  hint,
  onClick,
  children
}: {
  ariaLabel: string;
  hint: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      title={`${ariaLabel} (${hint})`}
      onClick={onClick}
      className="group relative flex size-9 items-center justify-center rounded-md text-[var(--ink-faint)] transition-colors hover:bg-[var(--surface-overlay)] hover:text-[var(--ink-muted)]"
    >
      {children}
      <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded bg-[var(--surface-overlay)] font-mono text-[9px] leading-none text-[var(--ink-faint)] opacity-0 transition-opacity group-hover:opacity-100">
        {hint}
      </span>
    </button>
  );
}

export function FloatingToolbar({
  editorRef,
  editorWrapperRef,
  navigator,
  onAction,
  onEdit,
  onProcessComments
}: Props) {
  const [position, setPosition] = useState<Position | null>(null);

  const visible = navigator?.mode === 'reading' && !!navigator.focusedFrom;

  const updatePosition = useMemo(
    () => () => {
      if (!visible || !navigator || !editorWrapperRef.current) {
        setPosition(null);
        return;
      }

      const coords = editorRef.current?.coordsAtPos(navigator.focusedFrom);
      const wrapperRect = editorWrapperRef.current.getBoundingClientRect();
      if (!coords) {
        setPosition(null);
        return;
      }

      setPosition({
        top: coords.top,
        left: wrapperRect.left + 8
      });
    },
    [editorRef, editorWrapperRef, navigator, visible]
  );

  useEffect(() => {
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [updatePosition]);

  if (!visible || !position) return null;

  return (
    <div
      className="pointer-events-none fixed z-20"
      style={{ top: `${position.top}px`, left: `${position.left}px` }}
    >
      <div className="pointer-events-auto flex flex-col items-center gap-0.5">
        <IconButton ariaLabel="Comment" hint="c" onClick={() => onAction('comment')}>
          <MessageSquare size={16} />
        </IconButton>
        <IconButton ariaLabel="Ask" hint="a" onClick={() => onAction('ask')}>
          <HelpCircle size={16} />
        </IconButton>
        <IconButton ariaLabel="Refine" hint="r" onClick={() => onAction('refine')}>
          <Sparkles size={16} />
        </IconButton>
        <IconButton ariaLabel="Process comments" hint="*" onClick={onProcessComments}>
          <Play size={16} />
        </IconButton>
        <IconButton ariaLabel="Edit" hint="i" onClick={onEdit}>
          <Pencil size={16} />
        </IconButton>
      </div>
    </div>
  );
}
