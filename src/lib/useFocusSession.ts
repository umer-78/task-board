import { useEffect, useState } from 'react';
import { addTime, moveTask } from './board';
import { safeStorage } from './storage';
import type { BoardState } from './types';
import type { SetBoard } from './useBoard';

export interface Session { taskId: string; startedAt: number }
const KEY = 'task-board:focus';

function saved(): Session | null {
  try {
    const s = JSON.parse(safeStorage()?.getItem(KEY) ?? 'null') as Session | null;
    return s && typeof s.taskId === 'string' && Number.isFinite(s.startedAt) ? s : null;
  } catch { return null; }
}

/** One card at a time. However the session ends, the time spent goes on its card. */
export function useFocusSession(state: BoardState, setState: SetBoard, say: (text: string) => void) {
  const [session, setSession] = useState<Session | null>(saved);
  useEffect(() => {
    try {
      if (session) safeStorage()?.setItem(KEY, JSON.stringify(session));
      else safeStorage()?.removeItem(KEY);
    } catch { /* the timer still runs in this tab */ }
  }, [session]);

  const task = (session && state.tasks.find((t) => t.id === session.taskId && t.column !== 'done')) || null;
  const end = (seconds: number, finished: boolean) => {
    if (!task) return;
    setState((current) => {
      const timed = addTime(current, task.id, seconds);
      return finished ? moveTask(timed, task.id, 'done') : timed;
    });
    say(finished ? `Finished "${task.title}".` : `${Math.max(1, Math.round(seconds / 60))} min added to "${task.title}".`);
    setSession(null);
  };
  /** Starts on a card, or stops if it is the one being timed. A card still to do moves to Doing. */
  const toggle = (id: string) => {
    if (task) end((Date.now() - session!.startedAt) / 1000, false);
    if (task?.id === id) return;
    setState((current) => (current.tasks.find((t) => t.id === id)?.column === 'todo' ? moveTask(current, id, 'doing') : current));
    setSession({ taskId: id, startedAt: Date.now() });
  };
  return { session: task ? session : null, task, end, toggle };
}
