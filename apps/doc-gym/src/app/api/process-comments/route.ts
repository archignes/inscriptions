import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createLLMAdapter, ProcessCommentsResultSchema } from '@inscriptions/core';
import { getDocument, getThreads, saveCommentRunResult } from '@/lib/db';
import { buildDocumentBlocks, findBlockForRange, getScopedOpenCommentThreads } from '@/lib/comment-context';

const llm = createLLMAdapter({ apiKey: process.env.OPENROUTER_API_KEY });

const ProcessPayloadSchema = z.object({
  docId: z.string().uuid(),
  scope: z.enum(['thread', 'section', 'all_open']),
  threadId: z.string().uuid().optional(),
  sectionIdOrHeadingPath: z.string().optional(),
  goal: z.enum(['rewrite', 'tasks', 'themes']),
  guidance: z.string().optional(),
  stylePreset: z.string().optional()
});

export async function POST(request: Request) {
  const payloadResult = ProcessPayloadSchema.safeParse(await request.json());
  if (!payloadResult.success) {
    return NextResponse.json({ error: 'Invalid payload', details: payloadResult.error.flatten() }, { status: 400 });
  }

  const payload = payloadResult.data;
  const document = getDocument(payload.docId);
  if (!document) return NextResponse.json({ error: 'Document not found' }, { status: 404 });

  const blocks = buildDocumentBlocks(document);
  const threads = getThreads(payload.docId);
  const scopedThreads = getScopedOpenCommentThreads({
    scope: payload.scope,
    allThreads: threads,
    blocks,
    threadId: payload.threadId,
    sectionIdOrHeadingPath: payload.sectionIdOrHeadingPath
  });

  const blockMap = new Map<
    string,
    {
      block_locator: string;
      before_text: string;
      heading_path?: string;
      comments: Array<{ thread_id: string; comment_snippet: string }>;
    }
  >();

  scopedThreads.forEach((thread) => {
    const block = findBlockForRange(blocks, thread.anchor.from, thread.anchor.to);
    if (!block) return;

    const existing = blockMap.get(block.blockLocator);
    const commentSnippet = thread.comments[thread.comments.length - 1]?.content ?? thread.anchor.textSnapshot;
    if (existing) {
      existing.comments.push({ thread_id: thread.id, comment_snippet: commentSnippet.slice(0, 220) });
      return;
    }

    blockMap.set(block.blockLocator, {
      block_locator: block.blockLocator,
      before_text: block.text,
      heading_path: block.headingPath || undefined,
      comments: [{ thread_id: thread.id, comment_snippet: commentSnippet.slice(0, 220) }]
    });
  });

  const runInputBlocks = Array.from(blockMap.values());
  const runId = randomUUID();
  const createdAt = new Date().toISOString();

  const llmResult = await llm.processComments({
    scope: payload.scope,
    goal: payload.goal,
    guidance: payload.guidance,
    stylePreset: payload.stylePreset,
    blocks: runInputBlocks
  });

  const validLocators = new Set(runInputBlocks.map((block) => block.block_locator));
  const cleanedResult = {
    meta_change_note: llmResult.meta_change_note,
    patches: llmResult.patches.filter((patch) => validLocators.has(patch.block_locator))
  };

  const parsedResult = ProcessCommentsResultSchema.safeParse(cleanedResult);
  if (!parsedResult.success) {
    return NextResponse.json({ error: 'Invalid process result' }, { status: 502 });
  }

  const patchIds = saveCommentRunResult({
    runId,
    documentId: payload.docId,
    scope: payload.scope,
    goal: payload.goal,
    createdAt,
    result: parsedResult.data
  });

  return NextResponse.json({
    runId,
    meta_change_note: parsedResult.data.meta_change_note,
    patches: parsedResult.data.patches.map((patch, index) => ({ id: patchIds[index], ...patch }))
  });
}
