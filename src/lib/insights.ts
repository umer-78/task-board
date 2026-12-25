// What the board says about how work is going, from the dates it already keeps.
import type { BoardState } from './types';
import { addDays, dueState, toDay } from './dates';

export interface Insights {
  /** Tasks finished on each of the last 14 days, oldest first. */
  days: { day: string; done: number }[];
  thisWeek: number;
  lastWeek: number;
  /** Median hours from starting a task to finishing it; null until three are finished. */
  cycleHours: number | null;
  overdue: number;
  dueToday: number;
  /** Minutes of estimated work still open, and how many open tasks have an estimate. */
  openMinutes: number;
  estimated: number;
  spentMinutes: number;
}

export function insights(state: BoardState, now: Date): Insights {
  const done = state.tasks.filter((t) => t.column === 'done' && t.completedAt);
  const count = new Map<string, number>();
  for (const t of done) { const day = toDay(new Date(t.completedAt!)); count.set(day, (count.get(day) ?? 0) + 1); }
  const days = Array.from({ length: 14 }, (_, i) => { const day = toDay(addDays(now, i - 13)); return { day, done: count.get(day) ?? 0 }; });
  const sum = (list: { done: number }[]) => list.reduce((total, d) => total + d.done, 0);

  const cycles = done
    .filter((t) => t.startedAt)
    .map((t) => (Date.parse(t.completedAt!) - Date.parse(t.startedAt!)) / 3600000)
    .filter((h) => Number.isFinite(h) && h > 0)
    .sort((a, b) => a - b);
  const mid = Math.floor(cycles.length / 2);
  const median = cycles.length % 2 ? cycles[mid]! : (cycles[mid - 1]! + cycles[mid]!) / 2;

  const open = state.tasks.filter((t) => t.column !== 'done');
  const due = open.filter((t) => t.due).map((t) => dueState(t.due!, now));
  const estimated = open.filter((t) => t.estimate);
  return {
    days,
    thisWeek: sum(days.slice(7)),
    lastWeek: sum(days.slice(0, 7)),
    cycleHours: cycles.length >= 3 ? median : null,
    overdue: due.filter((d) => d === 'overdue').length,
    dueToday: due.filter((d) => d === 'today').length,
    openMinutes: estimated.reduce((total, t) => total + Math.max(0, t.estimate! - t.spent / 60), 0),
    estimated: estimated.length,
    spentMinutes: state.tasks.reduce((total, t) => total + t.spent, 0) / 60,
  };
}

/** Hours as a person would say them: "40 min", "5 hours", "3 days". */
export function span(hours: number): string {
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 36) { const h = Math.round(hours); return `${h} hour${h === 1 ? '' : 's'}`; }
  const d = Math.round(hours / 24);
  return `${d} day${d === 1 ? '' : 's'}`;
}
