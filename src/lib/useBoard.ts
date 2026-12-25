import { useCallback, useEffect, useState } from 'react';
import { commit, redo, start, undo } from './history';
import { load, save } from './storage';
import { fromTemplate, TEMPLATES } from './templates';
import type { BoardState } from './types';

export type SetBoard = (change: BoardState | ((current: BoardState) => BoardState)) => void;

/** The board, its undo history, and saving it after every change. */
export function useBoard() {
  const [history, setHistory] = useState(() => {
    const loaded = load();
    return start(loaded.tasks.length ? loaded : fromTemplate(TEMPLATES[0]!));
  });
  const state = history.present;
  // On a first visit the board is an example; the note about it goes with the first change.
  const [example] = useState(() => (load().tasks.length ? null : state.tasks));
  const [saveFailed, setSaveFailed] = useState(false);
  useEffect(() => { setSaveFailed(!save(state)); }, [state]);

  const setState: SetBoard = useCallback((change) => {
    setHistory((h) => commit(h, typeof change === 'function' ? change(h.present) : change));
  }, []);
  return {
    state, setState, saveFailed,
    isExample: example === state.tasks,
    canUndo: history.past.length > 0,
    back: useCallback(() => setHistory(undo), []),
    forward: useCallback(() => setHistory(redo), []),
  };
}
