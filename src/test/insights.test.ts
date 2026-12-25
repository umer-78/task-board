import { describe, expect, it } from 'vitest';
import { createTask, emptyBoard, moveTask } from '../lib/board';
import { insights } from '../lib/insights';

const now = new Date(2026, 11, 23, 10, 0); // a Wednesday

describe('insights', () => {
  it('counts the days, the late ones and the median time from start to finish', () => {
    let s = emptyBoard();
    [2, 4, 30].forEach((hours, i) => {
      s = createTask(s, { title: `T${i}`, column: 'doing' }, () => new Date(now.getTime() - (hours + i) * 3600000).toISOString(), () => `t${i}`);
      s = moveTask(s, `t${i}`, 'done', undefined, () => new Date(now.getTime() - i * 3600000).toISOString());
    });
    s = createTask(s, { title: 'Late', due: '2026-12-01', estimate: 60 });
    s = createTask(s, { title: 'Today', due: '2026-12-23', estimate: 30 });
    const i = insights(s, now);
    expect(i).toMatchObject({ thisWeek: 3, lastWeek: 0, cycleHours: 4, overdue: 1, dueToday: 1, openMinutes: 90, estimated: 2 });
    expect(i.days).toHaveLength(14);
    expect(i.days.at(-1)).toEqual({ day: '2026-12-23', done: 3 });
    expect(insights(emptyBoard(), now).cycleHours).toBeNull();
  });
});
