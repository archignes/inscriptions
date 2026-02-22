import { describe, expect, test } from 'bun:test';
import type { DocumentRecord, PatchEvent, Thread } from '../schemas';
import { exportToMarkdown } from './markdown';

const doc: DocumentRecord = {
  id: '11111111-1111-1111-1111-111111111111',
  title: 'Doc',
  content: { type: 'doc', content: [] },
  textContent: 'Hello world',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
};

const threads: Thread[] = [
  {
    id: '22222222-2222-2222-2222-222222222222',
    documentId: doc.id,
    kind: 'comment',
    anchor: { from: 1, to: 5, textSnapshot: 'Hello' },
    status: 'open',
    questions: [],
    comments: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  }
];

const patches: PatchEvent[] = [
  {
    id: '33333333-3333-3333-3333-333333333333',
    documentId: doc.id,
    timestamp: '2026-01-02T00:00:00.000Z',
    source: 'user-edit',
    before: 'Hello world',
    after: 'Hello better world'
  }
];

describe('exportToMarkdown', () => {
  test('default export omits history sections', () => {
    const markdown = exportToMarkdown(doc, threads, patches, null);
    expect(markdown).toContain('## Document');
    expect(markdown).toContain('## Open Threads');
    expect(markdown).not.toContain('## Edit History');
    expect(markdown).not.toContain('## Latest Comment Processing');
  });

  test('history export includes edit history section', () => {
    const markdown = exportToMarkdown(doc, threads, patches, null, { includeHistory: true });
    expect(markdown).toContain('## Edit History');
    expect(markdown).toContain('### 2026-01-02T00:00:00.000Z (user-edit)');
    expect(markdown).toContain('## Latest Comment Processing');
  });
});
