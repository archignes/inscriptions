import { NextResponse } from 'next/server';
import { exportToMarkdown } from '@inscriptions/core';
import { getDocument, getLatestCommentRun, getPatches, getThreads } from '@/lib/db';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const includeHistory = new URL(request.url).searchParams.get('include_history') === '1';
  const document = getDocument(id);
  if (!document) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const threads = getThreads(id);
  const patches = getPatches(id);
  const latestCommentRun = getLatestCommentRun(id);
  const markdown = exportToMarkdown(document, threads, patches, latestCommentRun, { includeHistory });

  return new NextResponse(markdown, {
    headers: {
      'content-type': 'text/markdown; charset=utf-8',
      'content-disposition': `attachment; filename="${document.title.replace(/[^a-zA-Z0-9-_]+/g, '-').toLowerCase() || 'document'}.md"`
    }
  });
}
