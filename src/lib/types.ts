export const COLUMNS = ['todo', 'doing', 'done'] as const;
export type ColumnId = (typeof COLUMNS)[number];

export const COLUMN_LABELS: Record<ColumnId, string> = {
  todo: 'To do',
  doing: 'Doing',
  done: 'Done',
};

export const PRIORITIES = ['low', 'medium', 'high'] as const;
export type Priority = (typeof PRIORITIES)[number];

export interface Task {
  id: string;
  title: string;
  notes: string;
  column: ColumnId;
  priority: Priority;
  tags: string[];
  createdAt: string;
  /** When it first left To do; cleared if it goes back there. */
  startedAt: string | null;
  completedAt: string | null;
  /** A local date (2027-01-15), or a date and time (2027-01-15T15:30). */
  due: string | null;
  /** Minutes it should take. */
  estimate: number | null;
  /** Seconds spent on it in focus sessions. */
  spent: number;
  order: number;
}

export interface BoardState {
  tasks: Task[];
  filter: string;
  /** How many tasks may be in Doing at once before the column says so. */
  limit: number;
  version: 1;
}
