import { NextResponse } from 'next/server';
import { getDocument, saveDocument } from '@/lib/db';
import { extractTextFromTiptapJSON } from '@/lib/extract-text';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const document = getDocument(id);
  if (!document) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ document });
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const existing = getDocument(id);
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const payload = (await request.json()) as { title?: string; content?: unknown; textContent?: string };
  const content = payload.content ?? existing.content;
  const textContent = payload.textContent ?? extractTextFromTiptapJSON(content);

  const updated = saveDocument({
    ...existing,
    title: payload.title?.trim() || existing.title,
    content,
    textContent,
    updatedAt: new Date().toISOString()
  });

  return NextResponse.json({ document: updated });
}
