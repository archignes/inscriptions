import { z } from 'zod';
import { ProcessCommentsResultSchema, type CommentRunGoal, type CommentRunScope } from '../schemas/comment-run';

type ProcessCommentsInput = {
  scope: CommentRunScope;
  goal: CommentRunGoal;
  stylePreset?: string;
  guidance?: string;
  blocks: Array<{
    block_locator: string;
    before_text: string;
    heading_path?: string;
    comments: Array<{ thread_id: string; comment_snippet: string }>;
  }>;
};

export type ProcessCommentsResult = z.infer<typeof ProcessCommentsResultSchema>;

export const PROCESS_COMMENTS_SYSTEM_PROMPT = `You are an editing assistant for a document workflow.
Return strict JSON only, matching this shape:
{
  "meta_change_note": {
    "summary_md": "string",
    "themes": ["string"],
    "entailments": [{ "targetHint": "string", "reason": "string" }],
    "assumptions": ["string"],
    "tradeoffs": ["string"],
    "open_questions": ["string"]
  },
  "patches": [{
    "block_locator": "string",
    "before_text": "string",
    "after_text": "string",
    "diff_text": "string",
    "rationale_md": "string",
    "covers_comments": [{ "thread_id": "string", "comment_snippet": "string" }],
    "entailments": [{ "targetHint": "string", "reason": "string" }],
    "surprise_note": "string (optional)"
  }]
}

Rules:
- Only propose patches for blocks provided in the input.
- Do not rewrite untouched blocks or the entire document.
- Each patch must map to one provided block_locator.
- Keep outputs concise and actionable.
- Include assumptions, tradeoffs, and open questions in meta_change_note.
- Include entailments as notes only; do not emit extra patches for entailments.`;

export function formatProcessCommentsPrompt(input: ProcessCommentsInput) {
  return JSON.stringify(
    {
      scope: input.scope,
      goal: input.goal,
      style_preset: input.stylePreset ?? null,
      guidance: input.guidance ?? null,
      blocks: input.blocks
    },
    null,
    2
  );
}

function extractJsonBlock(text: string): string | null {
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) return fence[1].trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start >= 0 && end > start) return text.slice(start, end + 1);
  return null;
}

export function parseProcessCommentsResponse(text: string, fallback: ProcessCommentsResult): ProcessCommentsResult {
  try {
    const raw = extractJsonBlock(text);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as unknown;
    const result = ProcessCommentsResultSchema.safeParse(parsed);
    if (!result.success) return fallback;
    return result.data;
  } catch {
    return fallback;
  }
}
