import { describe, expect, it } from 'vitest';
import { createTask, emptyBoard } from '../lib/board';
import { commit, redo, start, undo } from '../lib/history';

describe('undo', () => {
  it('goes back and forward, and forgets the future after a new change', () => {
    const a = createTask(emptyBoard(), { title: 'A' });
    const b = createTask(a, { title: 'B' });
    let h = commit(commit(start(emptyBoard()), a), b);
    h = undo(h);
    expect(h.present.tasks).toHaveLength(1);
    expect(redo(h).present.tasks).toHaveLength(2);
    h = commit(h, createTask(h.present, { title: 'C' }));
    expect(h.future).toHaveLength(0);
    expect(undo(undo(undo(h))).present.tasks).toHaveLength(0);
  });

  it('does not count typing in the filter as a step', () => {
    const h = commit(start(emptyBoard()), { ...emptyBoard(), filter: 'x', tasks: start(emptyBoard()).present.tasks });
    const same = commit(start(h.present), { ...h.present, filter: 'xy' });
    expect(same.past).toHaveLength(0);
    expect(same.present.filter).toBe('xy');
  });
});
