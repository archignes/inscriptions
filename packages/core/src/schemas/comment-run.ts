import { z } from 'zod';

export const CommentRunScopeSchema = z.enum(['thread', 'section', 'all_open']);
export const CommentRunGoalSchema = z.enum(['rewrite', 'tasks', 'themes']);

export const CommentEntailmentNoteSchema = z.object({
  targetHint: z.string(),
  reason: z.string()
});

export const CommentRunMetaNoteSchema = z.object({
  summary_md: z.string(),
  themes: z.array(z.string()),
  entailments: z.array(CommentEntailmentNoteSchema),
  assumptions: z.array(z.string()),
  tradeoffs: z.array(z.string()),
  open_questions: z.array(z.string())
});

export const CommentCoverageSchema = z.object({
  thread_id: z.string().uuid(),
  comment_snippet: z.string()
});

export const CommentRunPatchSchema = z.object({
  block_locator: z.string(),
  before_text: z.string(),
  after_text: z.string(),
  diff_text: z.string(),
  rationale_md: z.string(),
  covers_comments: z.array(CommentCoverageSchema),
  entailments: z.array(CommentEntailmentNoteSchema),
  surprise_note: z.string().optional()
});

export const ProcessCommentsResultSchema = z.object({
  meta_change_note: CommentRunMetaNoteSchema,
  patches: z.array(CommentRunPatchSchema)
});

export const StoredCommentRunSchema = z.object({
  id: z.string().uuid(),
  documentId: z.string().uuid(),
  scope: CommentRunScopeSchema,
  goal: CommentRunGoalSchema,
  metaNoteJson: z.string(),
  status: z.string(),
  createdAt: z.string().datetime()
});

export const StoredCommentRunPatchSchema = z.object({
  id: z.string().uuid(),
  commentRunId: z.string().uuid(),
  blockLocator: z.string(),
  diffText: z.string(),
  beforeText: z.string(),
  afterText: z.string(),
  rationaleMd: z.string(),
  coversCommentIdsJson: z.string(),
  entailmentsJson: z.string(),
  surpriseNote: z.string().nullable(),
  applied: z.number().int().min(0).max(1),
  createdAt: z.string().datetime()
});

export type CommentRunScope = z.infer<typeof CommentRunScopeSchema>;
export type CommentRunGoal = z.infer<typeof CommentRunGoalSchema>;
export type CommentEntailmentNote = z.infer<typeof CommentEntailmentNoteSchema>;
export type CommentRunMetaNote = z.infer<typeof CommentRunMetaNoteSchema>;
export type CommentRunPatch = z.infer<typeof CommentRunPatchSchema>;
export type CommentRunResult = z.infer<typeof ProcessCommentsResultSchema>;
export type StoredCommentRun = z.infer<typeof StoredCommentRunSchema>;
export type StoredCommentRunPatch = z.infer<typeof StoredCommentRunPatchSchema>;
