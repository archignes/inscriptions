'use client';

import { useCallback, useState } from 'react';
import type { Thread } from '@inscriptions/core';

type IncludedComment = { threadId: string; comment: string; anchorText: string };

export function useThreads() {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const loadThreads = useCallback(async (docId: string) => {
    const response = await fetch(`/api/documents/${docId}/threads`);
    const payload = (await response.json()) as { threads: Thread[] };
    setThreads(payload.threads);
    return payload.threads;
  }, []);

  const generateAsk = useCallback(
    async (
      docId: string,
      selectedText: string,
      from: number,
      to: number,
      userContext?: string,
      includedOpenComments?: IncludedComment[],
      askMode: 'ask_doc' | 'ask_me' = 'ask_doc'
    ) => {
      setIsLoading(true);
      try {
        const response = await fetch('/api/ask', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            documentId: docId,
            selectedText,
            from,
            to,
            userContext,
            included_open_comments: includedOpenComments?.map((c) => ({
              thread_id: c.threadId,
              comment: c.comment,
              anchor_text: c.anchorText
            })),
            askMode
          })
        });
        const payload = (await response.json()) as { thread: Thread };
        await loadThreads(docId);
        return payload.thread;
      } finally {
        setIsLoading(false);
      }
    },
    [loadThreads]
  );

  const updateThreadStatus = useCallback(async (threadId: string, status: Thread['status']) => {
    const response = await fetch(`/api/threads/${threadId}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status })
    });
    const payload = (await response.json()) as { thread: Thread };
    setThreads((current) => current.map((t) => (t.id === threadId ? payload.thread : t)));
  }, []);

  const answerQuestion = useCallback(async (threadId: string, questionId: string, selected: string) => {
    const response = await fetch(`/api/threads/${threadId}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ questionId, selected })
    });
    const payload = (await response.json()) as { thread: Thread };
    setThreads((current) => current.map((t) => (t.id === threadId ? payload.thread : t)));
  }, []);

  const addComment = useCallback(async (threadId: string, content: string) => {
    const response = await fetch(`/api/threads/${threadId}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content })
    });
    const payload = (await response.json()) as { thread: Thread };
    setThreads((current) => current.map((t) => (t.id === threadId ? payload.thread : t)));
  }, []);

  const createComment = useCallback(
    async (docId: string, selectedText: string, from: number, to: number, content: string) => {
      setIsLoading(true);
      try {
        const response = await fetch(`/api/documents/${docId}/threads`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            kind: 'comment',
            anchor: { from, to, textSnapshot: selectedText },
            comment: content
          })
        });
        const payload = (await response.json()) as { thread: Thread };
        await loadThreads(docId);
        return payload.thread;
      } finally {
        setIsLoading(false);
      }
    },
    [loadThreads]
  );

  const createRefine = useCallback(
    async (docId: string, selectedText: string, from: number, to: number, note: string) => {
      setIsLoading(true);
      try {
        const response = await fetch(`/api/documents/${docId}/threads`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            kind: 'refine',
            anchor: { from, to, textSnapshot: selectedText },
            comment: note
          })
        });
        const payload = (await response.json()) as { thread: Thread };
        await loadThreads(docId);
        return payload.thread;
      } finally {
        setIsLoading(false);
      }
    },
    [loadThreads]
  );

  return {
    threads,
    isLoading,
    loadThreads,
    generateAsk,
    createComment,
    createRefine,
    updateStatus: updateThreadStatus,
    answerQuestion,
    addComment
  };
}
