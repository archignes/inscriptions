import { NextResponse } from 'next/server';
import { markCommentRunPatchApplied } from '@/lib/db';

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  markCommentRunPatchApplied(id);
  return NextResponse.json({ ok: true });
}
