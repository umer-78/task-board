import { describe, expect, it } from 'vitest';
import { daysUntil, dueLabel, dueState, duration } from '../lib/dates';
import { span } from '../lib/insights';
import { parseQuick } from '../lib/quickAdd';

const now = new Date(2026, 11, 23, 10, 0); // a Wednesday
const quick = (text: string) => parseQuick(text, now);

describe('quick add', () => {
  it('reads tags, priority, a day, a time and an estimate, and leaves a clean title', () => {
    expect(quick('Send invoice friday 3pm !high ~30m #work #Money')).toEqual({
      title: 'Send invoice', tags: ['work', 'money'], priority: 'high', due: '2026-12-25T15:00', estimate: 30,
    });
  });

  it.each([
    ['Call home today', '2026-12-23'],
    ['Call home tomorrow', '2026-12-24'],
    ['Call home by wednesday', '2026-12-30'],
    ['Call home on sat', '2026-12-26'],
    ['Call home next week', '2026-12-28'],
    ['Call home in 10 days', '2027-01-02'],
    ['Call home in 2 weeks', '2027-01-06'],
    ['Call home 5 jan', '2027-01-05'],
    ['Call home January 5th', '2027-01-05'],
    ['Call home due 2027-03-01', '2027-03-01'],
    ['Call home at 9:15 am', '2026-12-24T09:15'],
    ['Call home 18:30', '2026-12-23T18:30'],
  ])('%s', (text, due) => {
    expect(quick(text)).toMatchObject({ title: 'Call home', due });
  });

  it('leaves ordinary words alone', () => {
    for (const text of ['The sun and the cat sat', 'Buy 3 lemons', 'Read "Friday Night Lights"', 'Fix issue 2027-02-31', 'Pay ~ later']) {
      expect(quick(text).due).toBeNull();
    }
    expect(quick('Read "Friday Night Lights" tomorrow')).toMatchObject({ title: 'Read Friday Night Lights', due: '2026-12-24' });
  });

  it('knows the shorthand for priority and hours', () => {
    expect(quick('a !').priority).toBe('medium');
    expect(quick('a !!!').priority).toBe('high');
    expect(quick('a !low').priority).toBe('low');
    expect(quick('a').priority).toBeNull();
    expect(quick('a ~1.5h').estimate).toBe(90);
    expect(quick('#only-a-tag')).toMatchObject({ title: '', tags: ['only-a-tag'] });
  });
});

describe('due dates', () => {
  it('says them the way people do', () => {
    expect(dueLabel('2026-12-23T15:30', now)).toBe('today 15:30');
    expect(dueLabel('2026-12-24', now)).toBe('tomorrow');
    expect(dueLabel('2026-12-27', now)).toBe('Sunday');
    expect(dueLabel('2026-12-22', now)).toBe('yesterday');
    expect(dueLabel('2026-12-20', now)).toBe('3 days ago');
    expect(dueLabel('2027-01-15', now)).toBe('15 Jan 2027');
    expect(daysUntil('2027-01-01', now)).toBe(9);
  });

  it('knows late from today from soon', () => {
    expect(dueState('2026-12-22', now)).toBe('overdue');
    expect(dueState('2026-12-23T09:00', now)).toBe('overdue');
    expect(dueState('2026-12-23', now)).toBe('today');
    expect(dueState('2026-12-25', now)).toBe('soon');
    expect(dueState('2027-02-01', now)).toBe('later');
  });

  it('prints durations', () => {
    expect([5, 60, 95].map(duration)).toEqual(['5 min', '1 h', '1 h 35 min']);
    expect([0.5, 1, 30, 72].map(span)).toEqual(['30 min', '1 hour', '30 hours', '3 days']);
  });
});
