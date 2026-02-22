import { describe, expect, test } from 'bun:test';
import { getReadingShortcutAction } from './navigator-shortcuts';

describe('getReadingShortcutAction', () => {
  test('keeps j/k mapped to navigation in reading mode', () => {
    expect(getReadingShortcutAction({ key: 'j', isMod: false, isReadingMode: true })).toBe('step-down');
    expect(getReadingShortcutAction({ key: 'k', isMod: false, isReadingMode: true })).toBe('step-up');
  });

  test('opens command palette with mod+k from any mode', () => {
    expect(getReadingShortcutAction({ key: 'k', isMod: true, isReadingMode: true })).toBe('open-command-palette');
    expect(getReadingShortcutAction({ key: 'k', isMod: true, isReadingMode: false })).toBe('open-command-palette');
  });

  test('does not treat bound keys as type-to-edit', () => {
    expect(getReadingShortcutAction({ key: 'j', isMod: false, isReadingMode: true })).not.toBe('type-to-edit');
    expect(getReadingShortcutAction({ key: 'k', isMod: false, isReadingMode: true })).not.toBe('type-to-edit');
  });

  test('enters editing for unbound typing in reading mode', () => {
    expect(getReadingShortcutAction({ key: 'x', isMod: false, isReadingMode: true })).toBe('type-to-edit');
    expect(getReadingShortcutAction({ key: 'Delete', isMod: false, isReadingMode: true })).toBe('type-to-edit');
  });
});
