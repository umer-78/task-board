// Due dates as local calendar text ("2027-01-15" or "2027-01-15T15:30"), so a task due on
// the 15th is due on the 15th wherever the board is opened.
const pad = (n: number) => String(n).padStart(2, '0');

export const toDay = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function addDays(d: Date, days: number): Date {
  const out = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  out.setDate(out.getDate() + days);
  return out;
}

const parse = (due: string) => {
  const [day = '', time] = due.split('T');
  const [y = 0, m = 1, d = 1] = day.split('-').map(Number);
  const [hh = 0, mm = 0] = time ? time.split(':').map(Number) : [];
  return { date: new Date(y, m - 1, d, hh, mm), hasTime: !!time };
};

/** Whole days from today to the due day: -1 yesterday, 0 today, 1 tomorrow. */
export function daysUntil(due: string, now: Date): number {
  const { date } = parse(due);
  const a = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((a - b) / 86400000);
}

export type DueState = 'overdue' | 'today' | 'soon' | 'later';

export function dueState(due: string, now: Date): DueState {
  const days = daysUntil(due, now);
  const { date, hasTime } = parse(due);
  if (days < 0 || (days === 0 && hasTime && date < now)) return 'overdue';
  if (days === 0) return 'today';
  return days <= 3 ? 'soon' : 'later';
}

const clock = (d: Date) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/** "today 15:30", "tomorrow", "Friday", "15 Jan", "2 days ago". */
export function dueLabel(due: string, now: Date): string {
  const { date, hasTime } = parse(due);
  const days = daysUntil(due, now);
  const time = hasTime ? ` ${clock(date)}` : '';
  if (days === 0) return `today${time}`;
  if (days === 1) return `tomorrow${time}`;
  if (days === -1) return 'yesterday';
  if (days < 0 && days >= -13) return `${-days} days ago`;
  if (days > 1 && days < 7) return `${date.toLocaleDateString('en-GB', { weekday: 'long' })}${time}`;
  const year = date.getFullYear() === now.getFullYear() ? undefined : 'numeric';
  return `${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year })}${time}`;
}

/** "45 min", "1 h 30 min", "2 h". */
export function duration(minutes: number): string {
  const total = Math.max(1, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return [h ? `${h} h` : '', m ? `${m} min` : ''].filter(Boolean).join(' ');
}
