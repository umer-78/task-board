import { useEffect } from 'react';

export const SHORTCUTS: [string, string][] = [
  ['N', 'Write a new task'], ['/', 'Filter the board'], ['Ctrl Z', 'Undo'], ['Ctrl Shift Z', 'Redo'],
  ['↑ ↓', 'Go from card to card'], ['← →', 'Move the card to another column'], ['Shift ↑ ↓', 'Move the card up or down'],
  ['Enter', 'Edit the card'], ['F', 'Focus on the card for 25 minutes'], ['Delete', 'Delete the card'], ['?', 'Show this list'],
];

export interface Shortcuts { onNew: () => void; onFilter: () => void; onHelp: () => void; onUndo: () => void; onRedo: () => void }

/** The keys that work anywhere on the page. Keys that act on one card live in TaskCard. */
export function useShortcuts({ onNew, onFilter, onHelp, onUndo, onRedo }: Shortcuts) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).closest?.('input, textarea, select, dialog')) return;
      const command = event.ctrlKey || event.metaKey;
      const run = command && event.key.toLowerCase() === 'z' ? (event.shiftKey ? onRedo : onUndo)
        : command || event.altKey ? undefined
        : { n: onNew, '/': onFilter, '?': onHelp }[event.key];
      if (!run) return;
      event.preventDefault();
      run();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onNew, onFilter, onHelp, onUndo, onRedo]);
}
