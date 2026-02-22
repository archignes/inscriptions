'use client';

import { useCallback, useState } from 'react';
import type { CommentRunResult, CommentRunScope } from '@inscriptions/core';

type ProcessPayload = {
  docId: string;
  scope: CommentRunScope;
  threadId?: string;
  sectionIdOrHeadingPath?: string;
  goal: 'rewrite' | 'tasks' | 'themes';
  guidance?: string;
  stylePreset?: string;
};

type CommentRunPatchItem = CommentRunResult['patches'][number] & { id?: string; applied?: boolean };
type ProcessCommentsResponse = {
  runId: string;
  meta_change_note: CommentRunResult['meta_change_note'];
  patches: Array<CommentRunResult['patches'][number] & { id: string }>;
};

type CommentRunState = {
  runId: string;
  result: {
    meta_change_note: CommentRunResult['meta_change_note'];
    patches: CommentRunPatchItem[];
  };
};

export function useCommentRuns() {
  const [isLoading, setIsLoading] = useState(false);
  const [latestRun, setLatestRun] = useState<CommentRunState | null>(null);

  const processComments = useCallback(async (payload: ProcessPayload) => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/process-comments', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = (await response.json()) as ProcessCommentsResponse;
      const withFlags: CommentRunState = {
        runId: data.runId,
        result: {
          meta_change_note: data.meta_change_note,
          patches: data.patches.map((patch) => ({ ...patch, applied: false }))
        }
      };
      setLatestRun(withFlags);
      return withFlags;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const markPatchApplied = useCallback(async (patchId: string) => {
    await fetch(`/api/comment-run-patches/${patchId}/apply`, {
      method: 'POST'
    });
    setLatestRun((current) => {
      if (!current) return current;
      return {
        ...current,
        result: {
          ...current.result,
          patches: current.result.patches.map((patch) =>
            patch.id === patchId ? { ...patch, applied: true } : patch
          )
        }
      };
    });
  }, []);

  return {
    isLoading,
    latestRun,
    processComments,
    markPatchApplied
  };
}
