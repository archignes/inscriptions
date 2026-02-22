import type { IncludedOpenComment } from './ask';

export type RefineProposal = {
  original: string;
  revised: string;
  rationale: string;
};

export const REFINE_SYSTEM_PROMPT = `You improve writing clarity. Return strict JSON only:\n{\n  \"proposals\": [\n    {\"original\": string, \"revised\": string, \"rationale\": string}\n  ]\n}\nGenerate 2-3 distinct rewrite proposals. Keep the author's intent.`;

export function formatRefinePrompt(
  selectedText: string,
  fullDocText: string,
  userDirection?: string,
  includedOpenComments: IncludedOpenComment[] = []
) {
  const directionBlock = userDirection?.trim()
    ? `\n\nAuthor direction for the rewrite:\n${userDirection.trim()}`
    : '';
  const commentsBlock = includedOpenComments.length
    ? `\n\nOpen comments to address:\n${includedOpenComments
        .map((comment, idx) => `${idx + 1}. "${comment.comment}" on "${comment.anchor_text}"`)
        .join('\n')}`
    : '';
  return `Selected text:\n${selectedText}\n\nFull document context:\n${fullDocText}${directionBlock}${commentsBlock}`;
}

function extractJsonBlock(text: string): string | null {
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) return fence[1].trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start >= 0 && end > start) return text.slice(start, end + 1);
  return null;
}

export function parseRefineResponse(text: string): { proposals: RefineProposal[] } {
  const fallback: { proposals: RefineProposal[] } = {
    proposals: [
      {
        original: 'Original text',
        revised: 'A clearer version of the same idea.',
        rationale: 'Uses direct phrasing and removes ambiguity.'
      }
    ]
  };

  try {
    const raw = extractJsonBlock(text);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as { proposals?: unknown };
    const proposals = Array.isArray(parsed.proposals)
      ? parsed.proposals
          .filter(
            (item): item is RefineProposal =>
              typeof item === 'object' &&
              item !== null &&
              typeof (item as { original?: unknown }).original === 'string' &&
              typeof (item as { revised?: unknown }).revised === 'string' &&
              typeof (item as { rationale?: unknown }).rationale === 'string'
          )
          .slice(0, 3)
      : [];
    return proposals.length ? { proposals } : fallback;
  } catch {
    return fallback;
  }
}
