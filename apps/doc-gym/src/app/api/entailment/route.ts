import { NextResponse } from 'next/server';
import { createLLMAdapter } from '@inscriptions/core';
import { getDocument, updatePatchEntailment } from '@/lib/db';

const llm = createLLMAdapter({ apiKey: process.env.OPENROUTER_API_KEY });

export async function POST(request: Request) {
  const payload = (await request.json()) as {
    documentId?: string;
    patchId: string;
    before: string;
    after: string;
  };

  const fullDocText = payload.documentId ? getDocument(payload.documentId)?.textContent ?? '' : '';
  const result = await llm.checkEntailment({ before: payload.before, after: payload.after, fullDocText });

  updatePatchEntailment(payload.patchId, result);
  return NextResponse.json({ result });
}
