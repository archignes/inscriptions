export type ReadingShortcutAction =
  | 'dismiss'
  | 'open-command-palette'
  | 'step-down'
  | 'step-up'
  | 'cycle-granularity'
  | 'start-editing'
  | 'comment'
  | 'ask'
  | 'refine'
  | 'type-to-edit'
  | null;

type ShortcutInput = {
  key: string;
  isMod: boolean;
  isReadingMode: boolean;
};

export function getReadingShortcutAction({ key, isMod, isReadingMode }: ShortcutInput): ReadingShortcutAction {
  if (key === 'Escape' && !isMod) return 'dismiss';
  if (key === 'k' && isMod) return 'open-command-palette';
  if (!isReadingMode) return null;

  if (key === 'j' && !isMod) return 'step-down';
  if (key === 'k' && !isMod) return 'step-up';
  if (key === 'Tab' && !isMod) return 'cycle-granularity';
  if ((key === 'Enter' || key === 'i') && !isMod) return 'start-editing';
  if (key === 'c' && !isMod) return 'comment';
  if (key === 'a' && !isMod) return 'ask';
  if (key === 'r' && !isMod) return 'refine';
  if (!isMod && (key === 'Backspace' || key === 'Delete' || key.length === 1)) return 'type-to-edit';
  return null;
}
