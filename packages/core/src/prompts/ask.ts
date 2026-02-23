export type AskQuestion = {
  stem: string;
  options: Array<{ label: string; description: string }>;
};

export type IncludedOpenComment = {
  thread_id: string;
  comment: string;
  anchor_text: string;
};

export type AskResult = {
  questions: AskQuestion[];
};

export const ASK_QUESTION_LIMIT = { min: 2, max: 3 } as const;

export const ASK_SYSTEM_PROMPT = `You are a facilitative questioning agent helping a writer clarify their document. The user has selected a passage and flagged it — there may be a disconnect, ambiguity, or a direction to choose.

Generate ${ASK_QUESTION_LIMIT.min}-${ASK_QUESTION_LIMIT.max} structured questions that help the author:
- Surface unstated assumptions
- Choose between possible interpretations
- Clarify intent or audience
- Identify what's missing

Each question must have 2-4 labeled options (A, B, C, D). Options should be distinct, concrete choices — not vague. Include enough context in the option descriptions that the author can decide without re-reading the whole document.

Return strict JSON only:
{
  "questions": [
    {
      "stem": "The question text",
      "options": [
        { "label": "A - Short label", "description": "What this choice means" },
        { "label": "B - Short label", "description": "What this choice means" }
      ]
    }
  ]
}`;

export function formatAskPrompt(
  selectedText: string,
  fullDocText: string,
  userContext?: string,
  includedOpenComments: IncludedOpenComment[] = []
) {
  const contextBlock = userContext?.trim()
    ? `\n\nAuthor context about the uncertainty:\n${userContext.trim()}`
    : '';
  const commentsBlock = includedOpenComments.length
    ? `\n\nOpen comments to consider:\n${includedOpenComments
        .map((comment, idx) => `${idx + 1}. "${comment.comment}" on "${comment.anchor_text}"`)
        .join('\n')}`
    : '';

  return `The author flagged this passage for clarification:

---
${selectedText}
---

Full document context:
${fullDocText}${contextBlock}${commentsBlock}`;
}

function extractJsonBlock(text: string): string | null {
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) return fence[1].trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start >= 0 && end > start) return text.slice(start, end + 1);
  return null;
}

export function parseAskResponse(text: string): AskResult {
  const fallback: AskResult = {
    questions: [
      {
        stem: 'What is the main point of this passage?',
        options: [
          { label: 'A - As written', description: 'The passage is clear as-is and needs no changes.' },
          { label: 'B - Needs context', description: 'The passage assumes background the reader may not have.' },
          { label: 'C - Wrong emphasis', description: 'The key idea is buried — it should lead the paragraph.' }
        ]
      }
    ]
  };

  try {
    const raw = extractJsonBlock(text);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as { questions?: unknown };
    if (!Array.isArray(parsed.questions)) return fallback;

    const questions = parsed.questions
      .filter(
        (q): q is AskQuestion =>
          typeof q === 'object' &&
          q !== null &&
          typeof (q as { stem?: unknown }).stem === 'string' &&
          Array.isArray((q as { options?: unknown }).options) &&
          (q as { options: unknown[] }).options.length >= 2
      )
      .slice(0, ASK_QUESTION_LIMIT.max);

    return questions.length ? { questions } : fallback;
  } catch {
    return fallback;
  }
}
