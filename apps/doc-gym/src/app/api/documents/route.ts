import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getDocuments, saveDocument } from '@/lib/db';

export async function GET() {
  return NextResponse.json({ documents: getDocuments() });
}

export async function POST(request: Request) {
  const payload = (await request.json()) as {
    title?: string;
    initial?: { content?: unknown; textContent?: string };
  };

  const now = new Date().toISOString();
  const document = saveDocument({
    id: randomUUID(),
    title: payload.title?.trim() || 'Untitled Document',
    content: payload.initial?.content ?? {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: payload.initial?.textContent ?? '' }] }]
    },
    textContent: payload.initial?.textContent ?? '',
    createdAt: now,
    updatedAt: now
  });

  return NextResponse.json({ document });
}
