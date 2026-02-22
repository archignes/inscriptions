import { z } from 'zod';

export const DocumentSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  content: z.any(),
  textContent: z.string(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
});

export type DocumentRecord = z.infer<typeof DocumentSchema>;
