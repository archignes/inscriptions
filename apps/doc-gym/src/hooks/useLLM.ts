'use client';

import { useCallback, useState } from 'react';
import type { EntailmentResult, RefineProposal, Thread } from '@inscriptions/core';

type IncludedComment = { thread_id: string; comment: string; anchor_text: string };

export function useLLM() {
  const [isLoading, setIsLoading] = useState(false);

  const generateAsk = useCallback(async (documentId: string, selectedText: string, from: number, to: number, userContext?: string) => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ documentId, selectedText, from, to, userContext })
      });
      const payload = (await response.json()) as { thread: Thread };
      return payload.thread;
    } finally {
      setIsLoading(false);
    }
  }, []);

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
          included_open_comments: includedOpenComments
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

  const checkEntailment = useCallback(async (patchId: string, before: string, after: string, documentId?: string) => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/entailment', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ patchId, before, after, documentId })
      });
      const payload = (await response.json()) as { result: EntailmentResult };
      return payload.result;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    isLoading,
    generateAsk,
    generateRefine,
    checkEntailment
  };
}
