import { z } from 'zod';

export const PatchEventSchema = z.object({
  id: z.string().uuid(),
  documentId: z.string().uuid(),
  timestamp: z.string().datetime(),
  source: z.enum(['user-edit', 'refine-apply', 'initial', 'comment-process']),
  before: z.string(),
  after: z.string(),
  entailment: z
    .object({
      status: z.enum(['entailed', 'contradicted', 'neutral']),
      explanation: z.string().optional()
    })
    .optional()
});

export type PatchEvent = z.infer<typeof PatchEventSchema>;
