import Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import type {
  CommentRunMetaNote,
  CommentRunResult,
  CommentRunScope,
  DocumentRecord,
  PatchEvent,
  Thread,
  ThreadComment
} from '@inscriptions/core';

let dbInstance: Database.Database | null = null;

function getDbPath() {
  return process.env.INSCRIPTIONS_DB ?? 'inscriptions.db';
}

function nowIso() {
  return new Date().toISOString();
}

function initDb(db: Database.Database) {
  db.pragma('journal_mode = WAL');

  db.exec(`
    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      textContent TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS threads (
      id TEXT PRIMARY KEY,
      documentId TEXT NOT NULL,
      kind TEXT NOT NULL,
      anchor TEXT NOT NULL,
      status TEXT NOT NULL,
      questions TEXT NOT NULL DEFAULT '[]',
      comments TEXT NOT NULL DEFAULT '[]',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS patches (
      id TEXT PRIMARY KEY,
      documentId TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      source TEXT NOT NULL,
      beforeText TEXT NOT NULL,
      afterText TEXT NOT NULL,
      entailment TEXT
    );

    CREATE TABLE IF NOT EXISTS comment_runs (
      id TEXT PRIMARY KEY,
      documentId TEXT NOT NULL,
      scope TEXT NOT NULL,
      goal TEXT NOT NULL,
      metaNoteJson TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'pending',
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS comment_run_patches (
      id TEXT PRIMARY KEY,
      commentRunId TEXT NOT NULL,
      blockLocator TEXT NOT NULL,
      diffText TEXT NOT NULL,
      beforeText TEXT NOT NULL,
      afterText TEXT NOT NULL,
      rationaleMd TEXT NOT NULL,
      coversCommentIdsJson TEXT NOT NULL DEFAULT '[]',
      entailmentsJson TEXT NOT NULL DEFAULT '[]',
      surpriseNote TEXT,
      applied INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL
    );
  `);
}

function db() {
  if (!dbInstance) {
    dbInstance = new Database(getDbPath());
    initDb(dbInstance);
  }
  return dbInstance;
}

function parseJson<T>(value: string): T {
  return JSON.parse(value) as T;
}

export function getDocuments() {
  const rows = db()
    .prepare('SELECT id, title, updatedAt FROM documents ORDER BY updatedAt DESC')
    .all() as Array<{ id: string; title: string; updatedAt: string }>;
  return rows;
}

export function getDocument(id: string) {
  const row = db()
    .prepare('SELECT * FROM documents WHERE id = ?')
    .get(id) as
    | {
        id: string;
        title: string;
        content: string;
        textContent: string;
        createdAt: string;
        updatedAt: string;
      }
    | null;

  if (!row) return null;
  return {
    ...row,
    content: parseJson(row.content)
  } as DocumentRecord;
}

export function saveDocument(doc: DocumentRecord) {
  db()
    .prepare(
      `
      INSERT INTO documents (id, title, content, textContent, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        content = excluded.content,
        textContent = excluded.textContent,
        updatedAt = excluded.updatedAt
      `
    )
    .run(doc.id, doc.title, JSON.stringify(doc.content), doc.textContent, doc.createdAt, doc.updatedAt);
  return getDocument(doc.id);
}

export function getThreads(documentId: string) {
  const rows = db()
    .prepare('SELECT * FROM threads WHERE documentId = ? ORDER BY updatedAt DESC')
    .all(documentId) as Array<{
    id: string;
    documentId: string;
    kind: Thread['kind'];
    anchor: string;
    status: Thread['status'];
    questions: string;
    comments: string;
    createdAt: string;
    updatedAt: string;
  }>;

  return rows.map((row) => ({
    ...row,
    anchor: parseJson(row.anchor),
    questions: parseJson(row.questions),
    comments: parseJson(row.comments)
  })) as Thread[];
}

export function getThread(id: string) {
  const row = db().prepare('SELECT * FROM threads WHERE id = ?').get(id) as
    | {
        id: string;
        documentId: string;
        kind: Thread['kind'];
        anchor: string;
        status: Thread['status'];
        questions: string;
        comments: string;
        createdAt: string;
        updatedAt: string;
      }
    | null;
  if (!row) return null;
  return {
    ...row,
    anchor: parseJson(row.anchor),
    questions: parseJson(row.questions),
    comments: parseJson(row.comments)
  } as Thread;
}

export function saveThread(thread: Thread) {
  db()
    .prepare(
      `
      INSERT INTO threads (id, documentId, kind, anchor, status, questions, comments, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `
    )
    .run(
      thread.id,
      thread.documentId,
      thread.kind,
      JSON.stringify(thread.anchor),
      thread.status,
      JSON.stringify(thread.questions),
      JSON.stringify(thread.comments),
      thread.createdAt,
      thread.updatedAt
    );

  return thread;
}

export function updateThreadQuestion(threadId: string, questionId: string, selected: string) {
  const row = db().prepare('SELECT questions FROM threads WHERE id = ?').get(threadId) as { questions: string } | null;
  if (!row) return;
  const questions = parseJson<Thread['questions']>(row.questions);
  const question = questions.find((q) => q.id === questionId);
  if (question) question.selected = selected;
  db()
    .prepare('UPDATE threads SET questions = ?, updatedAt = ? WHERE id = ?')
    .run(JSON.stringify(questions), nowIso(), threadId);
}

export function updateThreadStatus(id: string, status: Thread['status']) {
  db().prepare('UPDATE threads SET status = ?, updatedAt = ? WHERE id = ?').run(status, nowIso(), id);
}

export function addThreadComment(threadId: string, comment: ThreadComment) {
  const row = db().prepare('SELECT comments FROM threads WHERE id = ?').get(threadId) as { comments: string } | null;
  if (!row) return;
  const comments = parseJson<ThreadComment[]>(row.comments);
  comments.push(comment);
  db()
    .prepare('UPDATE threads SET comments = ?, updatedAt = ? WHERE id = ?')
    .run(JSON.stringify(comments), nowIso(), threadId);
}

export function getPatches(documentId: string) {
  const rows = db()
    .prepare('SELECT * FROM patches WHERE documentId = ? ORDER BY timestamp DESC')
    .all(documentId) as Array<{
    id: string;
    documentId: string;
    timestamp: string;
    source: PatchEvent['source'];
    beforeText: string;
    afterText: string;
    entailment: string | null;
  }>;

  return rows.map((row) => ({
    id: row.id,
    documentId: row.documentId,
    timestamp: row.timestamp,
    source: row.source,
    before: row.beforeText,
    after: row.afterText,
    entailment: row.entailment ? parseJson(row.entailment) : undefined
  })) as PatchEvent[];
}

export function savePatch(patch: PatchEvent) {
  db()
    .prepare(
      `
      INSERT INTO patches (id, documentId, timestamp, source, beforeText, afterText, entailment)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      `
    )
    .run(
      patch.id,
      patch.documentId,
      patch.timestamp,
      patch.source,
      patch.before,
      patch.after,
      patch.entailment ? JSON.stringify(patch.entailment) : null
    );

  return patch;
}

export function updatePatchEntailment(id: string, entailment: NonNullable<PatchEvent['entailment']>) {
  db().prepare('UPDATE patches SET entailment = ? WHERE id = ?').run(JSON.stringify(entailment), id);
}

export function saveCommentRun(run: {
  id: string;
  documentId: string;
  scope: CommentRunScope;
  goal: string;
  metaNote: CommentRunMetaNote;
  status: string;
  createdAt: string;
}) {
  db()
    .prepare(
      `
      INSERT INTO comment_runs (id, documentId, scope, goal, metaNoteJson, status, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      `
    )
    .run(run.id, run.documentId, run.scope, run.goal, JSON.stringify(run.metaNote), run.status, run.createdAt);
}

export function saveCommentRunPatch(patch: {
  id: string;
  commentRunId: string;
  blockLocator: string;
  diffText: string;
  beforeText: string;
  afterText: string;
  rationaleMd: string;
  coversCommentIds: string[];
  entailments: Array<{ targetHint: string; reason: string }>;
  surpriseNote?: string;
  applied?: boolean;
  createdAt: string;
}) {
  db()
    .prepare(
      `
      INSERT INTO comment_run_patches (
        id, commentRunId, blockLocator, diffText, beforeText, afterText, rationaleMd, coversCommentIdsJson,
        entailmentsJson, surpriseNote, applied, createdAt
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `
    )
    .run(
      patch.id,
      patch.commentRunId,
      patch.blockLocator,
      patch.diffText,
      patch.beforeText,
      patch.afterText,
      patch.rationaleMd,
      JSON.stringify(patch.coversCommentIds),
      JSON.stringify(patch.entailments),
      patch.surpriseNote ?? null,
      patch.applied ? 1 : 0,
      patch.createdAt
    );
}

export function markCommentRunPatchApplied(id: string) {
  db().prepare('UPDATE comment_run_patches SET applied = 1 WHERE id = ?').run(id);
}

export function getLatestCommentRun(documentId: string) {
  const runRow = db()
    .prepare('SELECT * FROM comment_runs WHERE documentId = ? ORDER BY createdAt DESC LIMIT 1')
    .get(documentId) as
    | {
        id: string;
        documentId: string;
        scope: CommentRunScope;
        goal: string;
        metaNoteJson: string;
        status: string;
        createdAt: string;
      }
    | null;

  if (!runRow) return null;

  const patchRows = db()
    .prepare('SELECT * FROM comment_run_patches WHERE commentRunId = ? ORDER BY createdAt DESC')
    .all(runRow.id) as Array<{
    id: string;
    commentRunId: string;
    blockLocator: string;
    diffText: string;
    beforeText: string;
    afterText: string;
    rationaleMd: string;
    coversCommentIdsJson: string;
    entailmentsJson: string;
    surpriseNote: string | null;
    applied: number;
    createdAt: string;
  }>;

  const patches = patchRows.map((row) => ({
    id: row.id,
    block_locator: row.blockLocator,
    before_text: row.beforeText,
    after_text: row.afterText,
    diff_text: row.diffText,
    rationale_md: row.rationaleMd,
    covers_comment_ids: parseJson<string[]>(row.coversCommentIdsJson),
    entailments: parseJson<Array<{ targetHint: string; reason: string }>>(row.entailmentsJson),
    surprise_note: row.surpriseNote ?? undefined,
    applied: row.applied === 1,
    createdAt: row.createdAt
  }));

  return {
    id: runRow.id,
    documentId: runRow.documentId,
    scope: runRow.scope,
    goal: runRow.goal,
    meta_change_note: parseJson<CommentRunMetaNote>(runRow.metaNoteJson),
    status: runRow.status,
    createdAt: runRow.createdAt,
    patches
  };
}

export function saveCommentRunResult(params: {
  runId: string;
  documentId: string;
  scope: CommentRunScope;
  goal: string;
  createdAt: string;
  result: CommentRunResult;
}) {
  saveCommentRun({
    id: params.runId,
    documentId: params.documentId,
    scope: params.scope,
    goal: params.goal,
    metaNote: params.result.meta_change_note,
    status: 'completed',
    createdAt: params.createdAt
  });

  return params.result.patches.map((patch) => {
    const patchId = randomUUID();
    saveCommentRunPatch({
      id: patchId,
      commentRunId: params.runId,
      blockLocator: patch.block_locator,
      diffText: patch.diff_text,
      beforeText: patch.before_text,
      afterText: patch.after_text,
      rationaleMd: patch.rationale_md,
      coversCommentIds: patch.covers_comments.map((comment) => comment.thread_id),
      entailments: patch.entailments,
      surpriseNote: patch.surprise_note,
      createdAt: params.createdAt
    });
    return patchId;
  });
}
