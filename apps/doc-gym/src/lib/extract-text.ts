export function extractTextFromTiptapJSON(node: unknown): string {
  if (!node || typeof node !== 'object') return '';
  const current = node as { text?: unknown; content?: unknown[] };
  let out = '';

  if (typeof current.text === 'string') out += current.text;
  if (Array.isArray(current.content)) {
    for (const child of current.content) {
      const chunk = extractTextFromTiptapJSON(child);
      if (chunk) {
        out += chunk;
      }
      const childObj = child as { type?: string };
      if (childObj?.type === 'paragraph') out += '\n';
      if (childObj?.type === 'heading') out += '\n';
    }
  }

  return out.replace(/\n{3,}/g, '\n\n').trim();
}
