import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import type { Thread } from '@inscriptions/core';
import { addThreadComment, getThread, updateThreadQuestion, updateThreadStatus } from '@/lib/db';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const payload = (await request.json()) as { status?: Thread['status']; questionId?: string; selected?: string };

  if (payload.questionId && payload.selected) {
    updateThreadQuestion(id, payload.questionId, payload.selected);
  }
  if (payload.status) {
    updateThreadStatus(id, payload.status);
  }

  const thread = getThread(id);
  return NextResponse.json({ thread });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const payload = (await request.json()) as { content: string };
  const comment = {
    id: randomUUID(),
    role: 'user' as const,
    content: payload.content,
    createdAt: new Date().toISOString()
  };
  addThreadComment(id, comment);
  const thread = getThread(id);
  return NextResponse.json({ thread });
}
