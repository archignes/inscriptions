import type { DocumentRecord, Thread } from '@inscriptions/core';

type JsonNode = {
  type?: string;
  attrs?: Record<string, unknown>;
  text?: string;
  content?: JsonNode[];
};

export type DocBlock = {
  index: number;
  blockLocator: string;
  text: string;
  from: number;
  to: number;
  headingPath: string;
};

export type OpenCommentSummary = {
  threadId: string;
  comment: string;
  anchorText: string;
  from: number;
  to: number;
};

function extractNodeText(node: JsonNode | null | undefined): string {
  if (!node) return '';
  if (typeof node.text === 'string') return node.text;
  if (!Array.isArray(node.content)) return '';

  if (node.type === 'bulletList' || node.type === 'orderedList') {
    return node.content.map((child) => extractNodeText(child)).filter(Boolean).join('\n');
  }

  if (node.type === 'listItem') {
    return node.content.map((child) => extractNodeText(child)).filter(Boolean).join(' ');
  }

  return node.content.map((child) => extractNodeText(child)).join('');
}

function normalizeBlockText(text: string) {
  return text.replace(/\s+/g, ' ').trim();
}

function blockHash(text: string) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash +=
      (hash << 1) +
      (hash << 4) +
      (hash << 7) +
      (hash << 8) +
      (hash << 24);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function buildDocumentBlocks(document: DocumentRecord): DocBlock[] {
  const root = (document.content as JsonNode | null)?.content;
  if (!Array.isArray(root)) return [];

  const text = document.textContent ?? '';
  const blocks: DocBlock[] = [];
  let cursor = 0;
  let blockIndex = 0;
  const headingStack: Array<{ level: number; text: string }> = [];

  root.forEach((node) => {
    const rawText = extractNodeText(node);
    const blockText = normalizeBlockText(rawText);
    if (!blockText) return;

    if (node.type === 'heading') {
      const level = typeof node.attrs?.level === 'number' ? node.attrs.level : 1;
      while (headingStack.length && headingStack[headingStack.length - 1].level >= level) {
        headingStack.pop();
      }
      headingStack.push({ level, text: blockText });
    }

    const pos = text.indexOf(blockText, cursor);
    if (pos < 0) return;

    const from = pos;
    const to = pos + blockText.length;
    cursor = to;
    const headingPath = headingStack.map((item) => item.text).join(' > ');
    const locator = `${blockIndex}:${blockHash(blockText)}`;

    blocks.push({
      index: blockIndex,
      blockLocator: locator,
      text: blockText,
      from,
      to,
      headingPath
    });
    blockIndex += 1;
  });

  return blocks;
}

export function findBlockForRange(blocks: DocBlock[], from: number, to: number) {
  return (
    blocks.find((block) => from <= block.to && to >= block.from) ??
    blocks.find((block) => from >= block.from && from <= block.to) ??
    null
  );
}

export function getOpenCommentThreads(threads: Thread[]) {
  return threads.filter((thread) => thread.kind === 'comment' && thread.status === 'open');
}

export function getNearbyOpenComments(params: {
  threads: Thread[];
  blocks: DocBlock[];
  selectionFrom: number;
  selectionTo: number;
}) {
  const focusBlock = findBlockForRange(params.blocks, params.selectionFrom, params.selectionTo);
  if (!focusBlock) return [];

  return getOpenCommentThreads(params.threads)
    .filter((thread) => {
      const threadBlock = findBlockForRange(params.blocks, thread.anchor.from, thread.anchor.to);
      if (!threadBlock) return false;
      return threadBlock.blockLocator === focusBlock.blockLocator;
    })
    .map((thread) => ({
      threadId: thread.id,
      comment: thread.comments[thread.comments.length - 1]?.content ?? thread.anchor.textSnapshot,
      anchorText: thread.anchor.textSnapshot,
      from: thread.anchor.from,
      to: thread.anchor.to
    }));
}

export function getScopedOpenCommentThreads(params: {
  scope: 'thread' | 'section' | 'all_open';
  allThreads: Thread[];
  blocks: DocBlock[];
  threadId?: string;
  sectionIdOrHeadingPath?: string;
}) {
  const openComments = getOpenCommentThreads(params.allThreads);

  if (params.scope === 'all_open') return openComments;

  if (params.scope === 'thread') {
    return openComments.filter((thread) => thread.id === params.threadId);
  }

  const explicitHeading = params.sectionIdOrHeadingPath?.trim();
  if (explicitHeading) {
    return openComments.filter((thread) => {
      const block = findBlockForRange(params.blocks, thread.anchor.from, thread.anchor.to);
      return block?.headingPath === explicitHeading;
    });
  }

  const sourceThread = openComments.find((thread) => thread.id === params.threadId) ?? openComments[0];
  if (!sourceThread) return [];
  const sourceBlock = findBlockForRange(params.blocks, sourceThread.anchor.from, sourceThread.anchor.to);
  if (!sourceBlock) return [];

  return openComments.filter((thread) => {
    const block = findBlockForRange(params.blocks, thread.anchor.from, thread.anchor.to);
    return block?.headingPath === sourceBlock.headingPath;
  });
}
