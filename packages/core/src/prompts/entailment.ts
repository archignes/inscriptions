export type EntailmentResult = {
  status: 'entailed' | 'contradicted' | 'neutral';
  explanation?: string;
};

export const ENTAILMENT_SYSTEM_PROMPT = `You compare before/after edits from a writer's perspective. Return strict JSON only:\n{"status":"preserved"|"changed"|"unclear","explanation":string}\nUse "preserved" when the after text keeps the same meaning as before.\nUse "changed" when the meaning materially shifts, adds new claims, or contradicts before.\nUse "unclear" when there is not enough evidence from the snippet + context.\nKeep explanation concise and practical for a writer.`;

export function formatEntailmentPrompt(before: string, after: string, fullDocText: string) {
  return `Before:\n${before}\n\nAfter:\n${after}\n\nFull document context:\n${fullDocText}`;
}

function extractJsonBlock(text: string): string | null {
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) return fence[1].trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start >= 0 && end > start) return text.slice(start, end + 1);
  return null;
}

export function parseEntailmentResponse(text: string): EntailmentResult {
  const fallback: EntailmentResult = {
    status: 'neutral',
    explanation: 'Unable to parse entailment response.'
  };

  try {
    const raw = extractJsonBlock(text);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as { status?: unknown; explanation?: unknown };
    if (parsed.status === 'entailed' || parsed.status === 'preserved' || parsed.status === 'equivalent') {
      return {
        status: 'entailed',
        explanation: typeof parsed.explanation === 'string' ? parsed.explanation : undefined
      };
    }
    if (parsed.status === 'contradicted' || parsed.status === 'changed') {
      return {
        status: 'contradicted',
        explanation: typeof parsed.explanation === 'string' ? parsed.explanation : undefined
      };
    }
    if (parsed.status === 'neutral' || parsed.status === 'unclear' || parsed.status === 'unknown') {
      return {
        status: 'neutral',
        explanation: typeof parsed.explanation === 'string' ? parsed.explanation : undefined
      };
    }
    return fallback;
  } catch {
    return fallback;
  }
}
