// Every change to the board is a pure function from state to state, so the
// rules can be tested without rendering anything.
import { COLUMNS, type BoardState, type ColumnId, type Priority, type Task } from './types';

export const emptyBoard = (): BoardState => ({ tasks: [], filter: '', limit: 3, version: 1 });

// crypto.randomUUID needs a secure page and a 2022+ browser; getRandomValues works everywhere.
export function uuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const nextOrder = (tasks: Task[], column: ColumnId): number =>
  tasks.filter((t) => t.column === column).reduce((max, t) => Math.max(max, t.order), -1) + 1;

export function createTask(
  state: BoardState,
  input: { title: string; notes?: string; column?: ColumnId; priority?: Priority; tags?: string[]; due?: string | null; estimate?: number | null },
  now: () => string = () => new Date().toISOString(),
  id: () => string = uuid,
): BoardState {
  const title = input.title.trim();
  if (!title) return state;
  const column = input.column ?? 'todo';
  const task: Task = {
    id: id(),
    title,
    notes: input.notes?.trim() ?? '',
    column,
    priority: input.priority ?? 'medium',
    tags: (input.tags ?? []).map((tag) => tag.trim().toLowerCase()).filter(Boolean),
    createdAt: now(),
    startedAt: column === 'todo' ? null : now(),
    completedAt: column === 'done' ? now() : null,
    due: input.due ?? null,
    estimate: input.estimate ?? null,
    spent: 0,
    order: nextOrder(state.tasks, column),
  };
  return { ...state, tasks: [...state.tasks, task] };
}

export function updateTask(state: BoardState, id: string, patch: Partial<Task>,
                           now: () => string = () => new Date().toISOString()): BoardState {
  return {
    ...state,
    tasks: state.tasks.map((task) => {
      if (task.id !== id) return task;
      const next = { ...task, ...patch };
      // completedAt is derived from the column, never set by hand, so reopening
      // a task cannot leave a stale completion date behind.
      if (patch.column && patch.column !== task.column) {
        next.completedAt = patch.column === 'done' ? now() : null;
        next.startedAt = patch.column === 'todo' ? null : task.startedAt ?? now();
      }
      return next;
    }),
  };
}

export function deleteTask(state: BoardState, id: string): BoardState {
  return { ...state, tasks: state.tasks.filter((task) => task.id !== id) };
}

/** Move a task to another column, or to another position in the same one. */
export function moveTask(state: BoardState, id: string, column: ColumnId, index?: number,
                         now: () => string = () => new Date().toISOString()): BoardState {
  const task = state.tasks.find((t) => t.id === id);
  if (!task) return state;
  const target = state.tasks
    .filter((t) => t.column === column && t.id !== id)
    .sort((a, b) => a.order - b.order);
  const position = index === undefined ? target.length : Math.max(0, Math.min(index, target.length));
  target.splice(position, 0, { ...task, column });
  const reordered = new Map(target.map((t, i) => [t.id, i]));
  return {
    ...state,
    tasks: state.tasks.map((t) => {
      if (t.id === id) {
        return {
          ...t,
          column,
          order: reordered.get(id) ?? 0,
          startedAt: column === 'todo' ? null : (t.startedAt ?? now()),
          completedAt: column === 'done' ? (t.completedAt ?? now()) : null,
        };
      }
      return reordered.has(t.id) ? { ...t, order: reordered.get(t.id)! } : t;
    }),
  };
}

/** Move a task one column left or right — the keyboard alternative to dragging. */
export function nudge(state: BoardState, id: string, direction: -1 | 1): BoardState {
  const task = state.tasks.find((t) => t.id === id);
  if (!task) return state;
  const next = COLUMNS[COLUMNS.indexOf(task.column) + direction];
  return next ? moveTask(state, id, next) : state;
}

/** Move a task up or down inside its own column. */
export function reorder(state: BoardState, id: string, direction: -1 | 1): BoardState {
  const task = state.tasks.find((t) => t.id === id);
  if (!task) return state;
  const column = state.tasks.filter((t) => t.column === task.column).sort((a, b) => a.order - b.order);
  const to = column.findIndex((t) => t.id === id) + direction;
  return to < 0 || to >= column.length ? state : moveTask(state, id, task.column, to);
}

/** Time from a focus session, added to the task it was spent on. */
export function addTime(state: BoardState, id: string, seconds: number): BoardState {
  if (!(seconds >= 1)) return state;
  return { ...state, tasks: state.tasks.map((t) => (t.id === id ? { ...t, spent: t.spent + Math.round(seconds) } : t)) };
}

export function visibleTasks(state: BoardState, column: ColumnId): Task[] {
  const needle = state.filter.trim().toLowerCase();
  return state.tasks
    .filter((task) => task.column === column)
    .filter((task) =>
      !needle ||
      task.title.toLowerCase().includes(needle) ||
      task.notes.toLowerCase().includes(needle) ||
      task.tags.some((tag) => tag.includes(needle.replace(/^#/, ''))))
    .sort((a, b) => a.order - b.order);
}

export function stats(state: BoardState) {
  const total = state.tasks.length;
  const done = state.tasks.filter((t) => t.column === 'done').length;
  return {
    total,
    done,
    doing: state.tasks.filter((t) => t.column === 'doing').length,
    todo: state.tasks.filter((t) => t.column === 'todo').length,
    percent: total ? Math.round((done / total) * 100) : 0,
    tags: [...new Set(state.tasks.flatMap((t) => t.tags))].sort(),
  };
}

export function clearDone(state: BoardState): BoardState {
  return { ...state, tasks: state.tasks.filter((task) => task.column !== 'done') };
}
