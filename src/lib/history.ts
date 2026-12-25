// Undo and redo. Typing in the filter is not a step; everything that changes tasks is.
import type { BoardState } from './types';

export interface History { past: BoardState[]; present: BoardState; future: BoardState[] }
const KEEP = 60;

export const start = (present: BoardState): History => ({ past: [], present, future: [] });

export function commit(history: History, next: BoardState): History {
  if (next === history.present) return history;
  if (next.tasks === history.present.tasks && next.limit === history.present.limit) return { ...history, present: next };
  return { past: [...history.past, history.present].slice(-KEEP), present: next, future: [] };
}

export function undo(history: History): History {
  const previous = history.past.at(-1);
  if (!previous) return history;
  return { past: history.past.slice(0, -1), present: { ...previous, filter: history.present.filter }, future: [history.present, ...history.future] };
}

export function redo(history: History): History {
  const [next, ...rest] = history.future;
  if (!next) return history;
  return { past: [...history.past, history.present], present: { ...next, filter: history.present.filter }, future: rest };
}
