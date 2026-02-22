import { NextResponse } from 'next/server';
import { createLLMAdapter } from '@inscriptions/core';
import { getDocument } from '@/lib/db';

const llm = createLLMAdapter({ apiKey: process.env.OPENROUTER_API_KEY });

export async function POST(request: Request) {
  const payload = (await request.json()) as {
    documentId: string;
    selectedText: string;
    from: number;
    to: number;
    userDirection?: string;
    included_open_comments?: Array<{ thread_id: string; comment: string; anchor_text: string }>;
  };

  const document = getDocument(payload.documentId);
  if (!document) return NextResponse.json({ error: 'Document not found' }, { status: 404 });

  const result = await llm.refine({
    selectedText: payload.selectedText,
    fullDocText: document.textContent,
    userDirection: payload.userDirection,
    includedOpenComments: payload.included_open_comments
  });

  return NextResponse.json(result);
}
