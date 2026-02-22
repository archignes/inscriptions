'use client';

import { useCallback, useState } from 'react';
import type { DocumentRecord } from '@inscriptions/core';

type DocSummary = { id: string; title: string; updatedAt: string };

export function useDocument() {
  const [document, setDocument] = useState<DocumentRecord | null>(null);
  const [documents, setDocuments] = useState<DocSummary[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const listDocuments = useCallback(async () => {
    const response = await fetch('/api/documents');
    const payload = (await response.json()) as { documents: DocSummary[] };
    setDocuments(payload.documents);
    return payload.documents;
  }, []);

  const loadDocument = useCallback(async (id: string) => {
    setIsLoading(true);
    try {
      const response = await fetch(`/api/documents/${id}`);
      const payload = (await response.json()) as { document: DocumentRecord };
      setDocument(payload.document);
      return payload.document;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const createDocument = useCallback(async (title: string, initial?: { content: unknown; textContent: string }) => {
    const response = await fetch('/api/documents', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title, initial })
    });
    const payload = (await response.json()) as { document: DocumentRecord };
    setDocument(payload.document);
    await listDocuments();
    return payload.document;
  }, [listDocuments]);

  const saveDocument = useCallback(
    async (id: string, updates: { title?: string; content?: unknown; textContent?: string }) => {
      const response = await fetch(`/api/documents/${id}`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(updates)
      });
      const payload = (await response.json()) as { document: DocumentRecord };
      setDocument(payload.document);
      await listDocuments();
      return payload.document;
    },
    [listDocuments]
  );

  return {
    document,
    documents,
    isLoading,
    save: saveDocument,
    create: createDocument,
    load: loadDocument,
    listDocuments
  };
}
