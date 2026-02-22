import { z } from 'zod';
import { AnchorRangeSchema } from './anchor';

export const ThreadKindSchema = z.enum(['ask', 'refine', 'comment']);

export const QuestionOptionSchema = z.object({
  label: z.string(),
  description: z.string()
});

export const ThreadQuestionSchema = z.object({
  id: z.string().uuid(),
  stem: z.string(),
  options: z.array(QuestionOptionSchema).min(2).max(4),
  selected: z.string().nullable()
});

export const ThreadCommentSchema = z.object({
  id: z.string().uuid(),
  role: z.enum(['system', 'user']),
  content: z.string(),
  createdAt: z.string().datetime()
});

export const ThreadSchema = z.object({
  id: z.string().uuid(),
  documentId: z.string().uuid(),
  kind: ThreadKindSchema,
  anchor: AnchorRangeSchema,
  status: z.enum(['open', 'pinned', 'resolved']),
  questions: z.array(ThreadQuestionSchema),
  comments: z.array(ThreadCommentSchema),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
});

export type ThreadKind = z.infer<typeof ThreadKindSchema>;
export type QuestionOption = z.infer<typeof QuestionOptionSchema>;
export type ThreadQuestion = z.infer<typeof ThreadQuestionSchema>;
export type ThreadComment = z.infer<typeof ThreadCommentSchema>;
export type Thread = z.infer<typeof ThreadSchema>;
