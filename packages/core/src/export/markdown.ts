import type { DocumentRecord, PatchEvent, Thread } from '../schemas';
import type { CommentRunMetaNote } from '../schemas/comment-run';

type ExportCommentRun = {
  id: string;
  scope: string;
  goal: string;
  createdAt: string;
  meta_change_note: CommentRunMetaNote;
  patches: Array<{
    id: string;
    block_locator: string;
    rationale_md: string;
    applied: boolean;
    after_text: string;
    covers_comment_ids: string[];
  }>;
};

type ExportMarkdownOptions = {
  includeHistory?: boolean;
};

function insertMarkers(text: string, threads: Thread[]): string {
  const sorted = threads
    .map((thread, index) => ({ thread, marker: `[thread-${index + 1}]` }))
    .sort((a, b) => b.thread.anchor.from - a.thread.anchor.from);

  let result = text;
  for (const item of sorted) {
    const at = Math.max(0, Math.min(result.length, item.thread.anchor.to));
    result = `${result.slice(0, at)} ${item.marker}${result.slice(at)}`;
  }
  return result;
}

export function exportToMarkdown(
  doc: DocumentRecord,
  threads: Thread[],
  patches: PatchEvent[],
  latestCommentRun?: ExportCommentRun | null,
  options: ExportMarkdownOptions = {}
): string {
  const timestamp = new Date().toISOString();
  const includeHistory = options.includeHistory ?? false;
  const openThreads = threads.filter((thread) => thread.status !== 'resolved');

  const lines: string[] = [];
  lines.push(`# ${doc.title}`);
  lines.push('');
  lines.push(`Exported: ${timestamp}`);
  lines.push('');
  lines.push('## Document');
  lines.push('');
  lines.push(insertMarkers(doc.textContent, threads));
  lines.push('');
  lines.push('## Open Threads');
  lines.push('');

  if (!openThreads.length) {
    lines.push('No open threads.');
  } else {
    openThreads.forEach((thread, index) => {
      lines.push(`### thread-${index + 1} (${thread.kind}, ${thread.status})`);
      lines.push(`Anchor: "${thread.anchor.textSnapshot}" (${thread.anchor.from}-${thread.anchor.to})`);
      thread.comments.forEach((comment) => {
        lines.push(`- [${comment.role}] ${comment.content} (${comment.createdAt})`);
      });
      lines.push('');
    });
  }

  if (includeHistory) {
    lines.push('## Edit History');
    lines.push('');

    if (!patches.length) {
      lines.push('No edits recorded.');
    } else {
      patches.forEach((patch) => {
        lines.push(`### ${patch.timestamp} (${patch.source})`);
        lines.push(`Entailment: ${patch.entailment?.status ?? 'not-checked'}${patch.entailment?.explanation ? ` - ${patch.entailment.explanation}` : ''}`);
        lines.push('');
        lines.push('Before:');
        lines.push('```');
        lines.push(patch.before);
        lines.push('```');
        lines.push('After:');
        lines.push('```');
        lines.push(patch.after);
        lines.push('```');
        lines.push('');
      });
    }

    lines.push('## Latest Comment Processing');
    lines.push('');

    if (!latestCommentRun) {
      lines.push('No comment processing run found.');
    } else {
      lines.push(`Run: ${latestCommentRun.id}`);
      lines.push(`Created: ${latestCommentRun.createdAt}`);
      lines.push(`Scope: ${latestCommentRun.scope}`);
      lines.push(`Goal: ${latestCommentRun.goal}`);
      lines.push('');
      lines.push('### Meta Change Note');
      lines.push(latestCommentRun.meta_change_note.summary_md || 'No summary.');
      lines.push('');
      lines.push(`Themes: ${latestCommentRun.meta_change_note.themes.join(', ') || 'None'}`);
      lines.push(`Assumptions: ${latestCommentRun.meta_change_note.assumptions.join(' | ') || 'None'}`);
      lines.push(`Tradeoffs: ${latestCommentRun.meta_change_note.tradeoffs.join(' | ') || 'None'}`);
      lines.push('');
      lines.push('### Patch Summaries');
      if (!latestCommentRun.patches.length) {
        lines.push('No suggested patches.');
      } else {
        latestCommentRun.patches.forEach((patch) => {
          lines.push(`- [${patch.applied ? 'x' : ' '}] ${patch.block_locator}`);
          lines.push(`  - Covers comments: ${patch.covers_comment_ids.join(', ') || 'none'}`);
          lines.push(`  - Rationale: ${patch.rationale_md}`);
          lines.push(`  - Suggested text: ${patch.after_text}`);
        });
      }
      lines.push('');
      lines.push('### Open Questions');
      if (!latestCommentRun.meta_change_note.open_questions.length) {
        lines.push('None.');
      } else {
        latestCommentRun.meta_change_note.open_questions.forEach((question) => {
          lines.push(`- ${question}`);
        });
      }
    }
  }

  return lines.join('\n');
}
