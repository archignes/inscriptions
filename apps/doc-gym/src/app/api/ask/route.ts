import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import type { Thread } from '@inscriptions/core';
import { ASK_QUESTION_LIMIT, createLLMAdapter } from '@inscriptions/core';
import { getDocument, saveThread } from '@/lib/db';

const llm = createLLMAdapter({ apiKey: process.env.OPENROUTER_API_KEY });

export async function POST(request: Request) {
  const payload = (await request.json()) as {
    documentId: string;
    selectedText: string;
    from: number;
    to: number;
    userContext?: string;
    askMode?: 'ask_doc' | 'ask_me';
    included_open_comments?: Array<{ thread_id: string; comment: string; anchor_text: string }>;
  };

  const document = getDocument(payload.documentId);
  if (!document) return NextResponse.json({ error: 'Document not found' }, { status: 404 });

  const modeContext =
    payload.askMode === 'ask_me'
      ? `AskMe mode: ask ${ASK_QUESTION_LIMIT.min}-${ASK_QUESTION_LIMIT.max} clarifying questions for the author and surface likely assumptions/tradeoffs.`
      : undefined;

  const result = await llm.ask({
    selectedText: payload.selectedText,
    fullDocText: document.textContent,
    userContext: [modeContext, payload.userContext].filter(Boolean).join('\n\n') || undefined,
    includedOpenComments: payload.included_open_comments
  });

  const now = new Date().toISOString();

  // Create a single thread with all questions
  const thread: Thread = {
    id: randomUUID(),
    documentId: payload.documentId,
    kind: 'ask',
    anchor: { from: payload.from, to: payload.to, textSnapshot: payload.selectedText },
    status: 'open',
    questions: result.questions.map((q) => ({
      id: randomUUID(),
      stem: q.stem,
      options: q.options,
      selected: null
    })),
    comments: [],
    createdAt: now,
    updatedAt: now
  };

  saveThread(thread);

  return NextResponse.json({ thread });
}
