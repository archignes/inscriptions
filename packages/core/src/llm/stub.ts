import type { AskResult } from '../prompts/ask';
import type { EntailmentResult, ProcessCommentsResult, RefineProposal } from '../prompts';
import type { CommentRunGoal, CommentRunScope } from '../schemas/comment-run';

function delay(ms = 500) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function stubAsk(
  selectedText: string,
  _userContext?: string,
  _includedOpenComments?: Array<{ thread_id: string; comment: string; anchor_text: string }>
): Promise<AskResult> {
  await delay();
  const excerpt = selectedText.trim().slice(0, 60) || 'this passage';
  return {
    questions: [
      {
        stem: `What role does "${excerpt}" play in the document?`,
        options: [
          { label: 'A - Core claim', description: 'This is the central argument — everything else supports it.' },
          { label: 'B - Supporting detail', description: 'This backs up a larger point made elsewhere.' },
          { label: 'C - Context-setting', description: 'This orients the reader but isn\'t the main point.' }
        ]
      },
      {
        stem: 'Who is the intended reader of this passage?',
        options: [
          { label: 'A - Technical audience', description: 'Readers who already know the domain and want precision.' },
          { label: 'B - General audience', description: 'Readers encountering these ideas for the first time.' },
          { label: 'C - Decision-makers', description: 'Readers who need to act on this — they want clarity and stakes.' }
        ]
      }
    ]
  };
}

export async function stubRefine(
  selectedText: string,
  _userDirection?: string,
  _includedOpenComments?: Array<{ thread_id: string; comment: string; anchor_text: string }>
): Promise<{ proposals: RefineProposal[] }> {
  await delay();
  return {
    proposals: [
      {
        original: selectedText,
        revised: `${selectedText} This version clarifies the core claim in direct language.`,
        rationale: 'Adds specificity and a clearer subject-action structure.'
      },
      {
        original: selectedText,
        revised: `In plain terms: ${selectedText}`,
        rationale: 'Front-loads intent and reduces cognitive load for readers.'
      }
    ]
  };
}

export async function stubEntailment(): Promise<EntailmentResult> {
  await delay();
  return {
    status: 'entailed',
    explanation: 'The edit preserves the original meaning.'
  };
}

function buildDiff(before: string, after: string) {
  return `- ${before}\n+ ${after}`;
}

export async function stubProcessComments(input: {
  scope: CommentRunScope;
  goal: CommentRunGoal;
  stylePreset?: string;
  guidance?: string;
  blocks: Array<{
    block_locator: string;
    before_text: string;
    comments: Array<{ thread_id: string; comment_snippet: string }>;
  }>;
}): Promise<ProcessCommentsResult> {
  await delay();

  const patches = input.blocks.map((block) => {
    const afterText =
      input.goal === 'themes'
        ? block.before_text
        : `${block.before_text} ${input.stylePreset ? `(${input.stylePreset.toLowerCase()}) ` : ''}Revised to address open comments.`;
    return {
      block_locator: block.block_locator,
      before_text: block.before_text,
      after_text: afterText,
      diff_text: buildDiff(block.before_text, afterText),
      rationale_md: `Addresses ${block.comments.length} open comment(s) with a tighter rewrite.`,
      covers_comments: block.comments.map((comment) => ({
        thread_id: comment.thread_id,
        comment_snippet: comment.comment_snippet
      })),
      entailments: [
        {
          targetHint: 'Check neighboring paragraph for tone consistency',
          reason: 'The rewrite may increase specificity and change perceived confidence.'
        }
      ],
      surprise_note: input.goal === 'tasks' ? 'Could be split into an issue checklist if needed.' : undefined
    };
  });

  return {
    meta_change_note: {
      summary_md: `Processed ${input.blocks.length} commented block(s) for scope \`${input.scope}\`.`,
      themes: ['clarity', 'specificity'],
      entailments: [
        {
          targetHint: 'Introduction',
          reason: 'Term definitions may need alignment with revised wording.'
        }
      ],
      assumptions: ['Comments reflect current reviewer priorities.'],
      tradeoffs: ['More explicit phrasing may reduce brevity.'],
      open_questions: input.guidance ? [] : ['Should this preserve current voice or optimize for directness?']
    },
    patches
  };
}
