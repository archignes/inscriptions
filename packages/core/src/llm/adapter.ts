import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { generateText } from 'ai';
import type { AskResult } from '../prompts/ask';
import {
  ASK_SYSTEM_PROMPT,
  ENTAILMENT_SYSTEM_PROMPT,
  PROCESS_COMMENTS_SYSTEM_PROMPT,
  REFINE_SYSTEM_PROMPT,
  formatAskPrompt,
  formatEntailmentPrompt,
  formatProcessCommentsPrompt,
  formatRefinePrompt,
  parseAskResponse,
  parseEntailmentResponse,
  parseProcessCommentsResponse,
  parseRefineResponse
} from '../prompts';
import type { CommentRunGoal, CommentRunScope } from '../schemas/comment-run';
import { stubAsk, stubEntailment, stubProcessComments, stubRefine } from './stub';

type IncludedOpenComment = { thread_id: string; comment: string; anchor_text: string };
type AskInput = {
  selectedText: string;
  fullDocText: string;
  userContext?: string;
  includedOpenComments?: IncludedOpenComment[];
};
type RefineInput = {
  selectedText: string;
  fullDocText: string;
  userDirection?: string;
  includedOpenComments?: IncludedOpenComment[];
};

export function createLLMAdapter(config: { apiKey?: string; model?: string }) {
  const modelId = config.model ?? 'anthropic/claude-sonnet-4';

  if (!config.apiKey) {
    return {
      ask: async (input: AskInput) =>
        stubAsk(input.selectedText, input.userContext, input.includedOpenComments),
      refine: async (input: RefineInput) =>
        stubRefine(input.selectedText, input.userDirection, input.includedOpenComments),
      checkEntailment: async (_input: { before: string; after: string; fullDocText: string }) => stubEntailment(),
      processComments: async (input: {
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
      }) => stubProcessComments(input)
    };
  }

  const client = createOpenRouter({ apiKey: config.apiKey });

  return {
    ask: async (input: AskInput): Promise<AskResult> => {
      const response = await generateText({
        model: client(modelId),
        system: ASK_SYSTEM_PROMPT,
        prompt: formatAskPrompt(input.selectedText, input.fullDocText, input.userContext, input.includedOpenComments)
      });
      return parseAskResponse(response.text);
    },
    refine: async (input: RefineInput) => {
      const response = await generateText({
        model: client(modelId),
        system: REFINE_SYSTEM_PROMPT,
        prompt: formatRefinePrompt(
          input.selectedText,
          input.fullDocText,
          input.userDirection,
          input.includedOpenComments
        )
      });
      return parseRefineResponse(response.text);
    },
    checkEntailment: async (input: { before: string; after: string; fullDocText: string }) => {
      const response = await generateText({
        model: client(modelId),
        system: ENTAILMENT_SYSTEM_PROMPT,
        prompt: formatEntailmentPrompt(input.before, input.after, input.fullDocText)
      });
      return parseEntailmentResponse(response.text);
    },
    processComments: async (input: {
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
    }) => {
      const fallback = await stubProcessComments(input);
      const response = await generateText({
        model: client(modelId),
        system: PROCESS_COMMENTS_SYSTEM_PROMPT,
        prompt: formatProcessCommentsPrompt(input)
      });
      return parseProcessCommentsResponse(response.text, fallback);
    }
  };
}
