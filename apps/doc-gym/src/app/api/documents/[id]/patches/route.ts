import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import type { PatchEvent } from '@inscriptions/core';
import { getPatches, savePatch } from '@/lib/db';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return NextResponse.json({ patches: getPatches(id) });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const payload = (await request.json()) as {
    before: string;
    after: string;
    source: PatchEvent['source'];
  };

  const patch: PatchEvent = {
    id: randomUUID(),
    documentId: id,
    timestamp: new Date().toISOString(),
    source: payload.source,
    before: payload.before,
    after: payload.after
  };

  savePatch(patch);
  return NextResponse.json({ patch });
}
