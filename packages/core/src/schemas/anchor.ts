import { z } from 'zod';

export const AnchorRangeSchema = z.object({
  from: z.number().int().nonnegative(),
  to: z.number().int().nonnegative(),
  textSnapshot: z.string()
});

export type AnchorRange = z.infer<typeof AnchorRangeSchema>;
