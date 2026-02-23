'use client';

import { useCallback, useState } from 'react';
import type { RefineProposal } from '@inscriptions/core';

type IncludedComment = { threadId: string; comment: string; anchorText: string };

export function useLLM() {
  const [isLoading, setIsLoading] = useState(false);

  const generateRefine = useCallback(
    async (
      documentId: string,
      selectedText: string,
      from: number,
      to: number,
      userDirection?: string,
      includedOpenComments?: IncludedComment[]
    ) => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/refine', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          documentId,
          selectedText,
          from,
          to,
          userDirection,
          included_open_comments: includedOpenComments?.map((c) => ({
            thread_id: c.threadId,
            comment: c.comment,
            anchor_text: c.anchorText
          }))
        })
      });
      const payload = (await response.json()) as { proposals: RefineProposal[] };
      return payload.proposals;
    } finally {
      setIsLoading(false);
    }
    },
    []
  );

  return {
    isLoading,
    generateRefine
  };
}
