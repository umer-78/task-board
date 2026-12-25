import { describe, expect, it } from 'vitest';
import { addTime, createTask, emptyBoard, moveTask, reorder, visibleTasks } from '../lib/board';

describe('order and time', () => {
  it('moves a task up and down its own column, stopping at the ends', () => {
    let s = ['A', 'B', 'C'].reduce((board, title) => createTask(board, { title }), emptyBoard());
    const names = () => visibleTasks(s, 'todo').map((t) => t.title).join('');
    const id = s.tasks[2]!.id;
    s = reorder(s, id, -1);
    expect(names()).toBe('ACB');
    s = reorder(reorder(s, id, -1), id, -1);
    expect(names()).toBe('CAB');
    s = reorder(s, id, 1);
    expect(names()).toBe('ACB');
  });

  it('keeps when a task was started, and clears it when it goes back', () => {
    let s = createTask(emptyBoard(), { title: 'A' });
    const id = s.tasks[0]!.id;
    s = moveTask(s, id, 'doing', undefined, () => '2026-01-01T00:00:00Z');
    s = moveTask(s, id, 'done', undefined, () => '2026-01-02T00:00:00Z');
    expect(s.tasks[0]).toMatchObject({ startedAt: '2026-01-01T00:00:00Z', completedAt: '2026-01-02T00:00:00Z' });
    expect(moveTask(s, id, 'todo').tasks[0]).toMatchObject({ startedAt: null, completedAt: null });
    expect(addTime(addTime(s, id, 90.4), id, 0).tasks[0]!.spent).toBe(90);
  });
});
