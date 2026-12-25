// The one-line way to add a task: "Send invoice friday 3pm !high ~30m #work".
// What is understood is taken out of the title and shown as you type; "quoted words"
// are always left alone.
import { addDays, toDay } from './dates';
import type { Priority } from './types';

export interface QuickTask {
  title: string;
  tags: string[];
  priority: Priority | null;
  due: string | null;
  estimate: number | null;
}

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const pad = (n: number) => String(n).padStart(2, '0');

export function parseQuick(raw: string, now: Date = new Date()): QuickTask {
  const kept: string[] = [];
  let text = ` ${raw.replace(/"([^"]*)"/g, (_, words: string) => `\u0001${kept.push(words) - 1}\u0001`)} `;
  const out: QuickTask = { title: '', tags: [], priority: null, due: null, estimate: null };
  /** Takes the first match out of the text and hands it to `use`; false leaves it in place. */
  const take = (pattern: RegExp, use: (m: RegExpMatchArray) => boolean | void) => {
    const m = text.match(pattern);
    if (!m || use(m) === false) return false;
    text = `${text.slice(0, m.index)} ${text.slice(m.index! + m[0].length)}`;
    return true;
  };

  while (take(/(?<=\s)#([\p{L}\p{N}_-]+)/u, (m) => { const tag = m[1]!.toLowerCase(); if (!out.tags.includes(tag)) out.tags.push(tag); }));
  take(/(?<=\s)!(low|medium|med|high|urgent|!{0,2})(?=\s)/i, (m) => {
    const word = m[1]!.toLowerCase();
    out.priority = word === 'low' ? 'low' : word === 'medium' || word === 'med' || word === '' ? 'medium' : 'high';
  });
  take(/(?<=\s)~(\d+(?:\.\d+)?)\s?(m|min|mins|h|hr|hrs|hours?)?(?=\s)/i, (m) => {
    const minutes = Number(m[1]) * (/^h/i.test(m[2] ?? '') ? 60 : 1);
    if (!(minutes > 0 && minutes <= 6000)) return false;
    out.estimate = Math.round(minutes);
  });

  // The day. "by", "on", "due" and "next" before it go with it.
  let day = null as Date | null;
  const lead = '(?:(?:by|on|due|this)\\s+)?';
  const DAY = (body: string) => new RegExp(`(?<=\\s)${lead}${body}(?=[\\s,.]|$)`, 'i');
  const found = take(DAY('(\\d{4})-(\\d{2})-(\\d{2})'), (m) => {
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (d.getMonth() !== Number(m[2]) - 1) return false; // 2027-02-31 is no day
    day = d;
  })
    || take(DAY('(today|tonight|tomorrow|tmrw)'), (m) => { day = addDays(now, /^t(od|on)/i.test(m[1]!) ? 0 : 1); })
    || take(DAY('next\\s+week'), () => { day = addDays(now, ((8 - now.getDay()) % 7) || 7); })
    || take(DAY('in\\s+(\\d{1,3})\\s+(day|week)s?'), (m) => { day = addDays(now, Number(m[1]) * (m[2]!.toLowerCase() === 'week' ? 7 : 1)); })
    || take(DAY(`(?:next\\s+)?(${WEEKDAYS.map((w) => `${w}|${w.slice(0, 3)}`).join('|')})`), (m) => {
      const word = m[1]!.toLowerCase();
      // "sat" and "sun" are ordinary words too: short names count only after by, on or next
      if (word.length === 3 && !/\b(by|on|due|next|this)\s/i.test(m[0])) return false;
      const target = WEEKDAYS.findIndex((w) => w.startsWith(word));
      day = addDays(now, ((target - now.getDay() + 7) % 7) || 7);
    })
    || take(DAY(`(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTHS.join('|')})[a-z]*`), (m) => { day = dated(Number(m[1]), m[2]!); return !!day; })
    || take(DAY(`(${MONTHS.join('|')})[a-z]*\\s+(\\d{1,2})(?:st|nd|rd|th)?`), (m) => { day = dated(Number(m[2]), m[1]!); return !!day; });

  function dated(d: number, month: string): Date | null {
    const m = MONTHS.indexOf(month.toLowerCase());
    let date = new Date(now.getFullYear(), m, d);
    if (date.getMonth() !== m) return null;
    if (date < addDays(now, 0)) date = new Date(now.getFullYear() + 1, m, d); // already gone: next year's
    return date;
  }

  // The time: 15:30, 3pm, 9:15 am. On its own it means the next time the clock says so.
  let time = '';
  take(/(?<=\s)(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s?(am|pm)(?=[\s,.]|$)|(?<=\s)(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)(?=[\s,.]|$)/i, (m) => {
    const h = m[4] !== undefined ? Number(m[4]) : (Number(m[1]) % 12) + (/pm/i.test(m[3]!) ? 12 : 0);
    const min = Number(m[5] ?? m[2] ?? 0);
    if ((m[1] !== undefined && (Number(m[1]) > 12 || Number(m[1]) < 1)) || min > 59) return false;
    time = `${pad(h)}:${pad(min)}`;
  });
  if (time && !found) day = `${pad(now.getHours())}:${pad(now.getMinutes())}` < time ? now : addDays(now, 1);
  if (day) out.due = `${toDay(day)}${time ? `T${time}` : ''}`;

  out.title = text.replace(/\u0001(\d+)\u0001/g, (_, i: string) => kept[Number(i)] ?? '').replace(/\s+/g, ' ').replace(/\s+([,.])/g, '$1').trim();
  return out;
}
