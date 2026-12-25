// Persistence. Every read and write is guarded: private mode, a full quota or a
// corrupted value must degrade to an empty board, not a blank screen.
import { COLUMNS, PRIORITIES, type BoardState, type Task } from './types';
import { emptyBoard } from './board';

export const STORAGE_KEY = 'task-board:v1';

function isTask(value: unknown): value is Task {
  const task = value as Task;
  return !!task && typeof task.id === 'string' && typeof task.title === 'string'
    && COLUMNS.includes(task.column) && PRIORITIES.includes(task.priority)
    && Array.isArray(task.tags) && typeof task.order === 'number';
}

/** Boards saved by earlier versions, or edited by hand, may lack the newer fields. */
function complete(task: Task): Task {
  const text = (value: unknown) => (typeof value === 'string' && value ? value : null);
  const amount = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null);
  return {
    ...task,
    notes: typeof task.notes === 'string' ? task.notes : '',
    tags: task.tags.filter((tag) => typeof tag === 'string'),
    startedAt: text(task.startedAt),
    completedAt: text(task.completedAt),
    due: typeof task.due === 'string' && /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(task.due) ? task.due : null,
    estimate: amount(task.estimate),
    spent: amount(task.spent) ?? 0,
  };
}

/** A board from data of unknown origin: only whole tasks, each with every field. */
export function readBoard(value: unknown): BoardState {
  const raw = value as Partial<BoardState> | null;
  const tasks = Array.isArray(raw?.tasks) ? raw.tasks.filter(isTask).map(complete) : [];
  const limit = Number(raw?.limit);
  return { ...emptyBoard(), tasks, limit: Number.isInteger(limit) && limit >= 1 && limit <= 99 ? limit : 3 };
}

export function load(storage: Storage | undefined = safeStorage()): BoardState {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return emptyBoard();
    return readBoard(JSON.parse(raw));
  } catch {
    return emptyBoard();
  }
}

export function save(state: BoardState, storage: Storage | undefined = safeStorage()): boolean {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify({ ...state, filter: '' }));
    return true;
  } catch {
    return false;   // quota or private mode: the board keeps working in memory
  }
}

export function safeStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

export function exportJson(state: BoardState): string {
  return JSON.stringify({ ...state, filter: '' }, null, 2);
}

export function importJson(text: string): BoardState {
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { throw new Error('That file is not a Task Board export.'); }
  const board = readBoard(parsed);
  if (!board.tasks.length) throw new Error('That file has no tasks in it.');
  return board;
}
