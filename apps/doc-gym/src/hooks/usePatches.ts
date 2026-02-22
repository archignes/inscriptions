'use client';

import { useCallback, useState } from 'react';
import type { PatchEvent } from '@inscriptions/core';

export function usePatches() {
  const [patches, setPatches] = useState<PatchEvent[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const loadPatches = useCallback(async (docId: string) => {
    const response = await fetch(`/api/documents/${docId}/patches`);
    const payload = (await response.json()) as { patches: PatchEvent[] };
    setPatches(payload.patches);
    return payload.patches;
  }, []);

  const recordPatch = useCallback(
    async (docId: string, before: string, after: string, source: PatchEvent['source']) => {
      const response = await fetch(`/api/documents/${docId}/patches`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ before, after, source })
      });
      const payload = (await response.json()) as { patch: PatchEvent };
      setPatches((current) => [payload.patch, ...current]);
      return payload.patch;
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
      const payload = (await response.json()) as { result: PatchEvent['entailment'] };
      setPatches((current) => current.map((patch) => (patch.id === patchId ? { ...patch, entailment: payload.result } : patch)));
      return payload.result;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    patches,
    isLoading,
    loadPatches,
    recordPatch,
    checkEntailment
  };
}
