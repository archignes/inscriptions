import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import type { Thread } from '@inscriptions/core';
import { getThreads, saveThread } from '@/lib/db';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return NextResponse.json({ threads: getThreads(id) });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const payload = (await request.json()) as {
    kind: Thread['kind'];
    anchor: Thread['anchor'];
    comment: string;
  };

  const now = new Date().toISOString();
  const thread: Thread = {
    id: randomUUID(),
    documentId: id,
    kind: payload.kind,
    anchor: payload.anchor,
    status: 'open',
    questions: [],
    comments: [
      {
        id: randomUUID(),
        role: payload.kind === 'comment' ? 'user' : 'system',
        content: payload.comment,
        createdAt: now
      }
    ],
    createdAt: now,
    updatedAt: now
  };

  saveThread(thread);
  return NextResponse.json({ thread });
}
