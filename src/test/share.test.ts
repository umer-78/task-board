import { describe, expect, it } from 'vitest';
import { createTask, emptyBoard } from '../lib/board';
import { fromHash, toHash } from '../lib/share';
import { exportJson, importJson, readBoard } from '../lib/storage';
import { fromTemplate, TEMPLATES } from '../lib/templates';

const now = new Date(2026, 11, 23, 10, 0); // a Wednesday

describe('boards from elsewhere', () => {
  it('survive a trip through a link, accents and all', async () => {
    const board = createTask(emptyBoard(), { title: 'Café ☕ notes', due: '2027-01-15T15:30', estimate: 45, tags: ['ünï'] });
    const hash = await toHash(board);
    expect(hash).toMatch(/^#[zb]=[\w-]+$/);
    expect((await fromHash(hash))!.tasks).toEqual(board.tasks);
    expect(await fromHash('#z=broken')).toBeNull();
    expect(await fromHash('#main')).toBeNull();
  });

  it('gain the newer fields when they were saved by an earlier version', () => {
    const old = { version: 1, tasks: [{ id: '1', title: 'Old', notes: '', column: 'todo', priority: 'low', tags: [], createdAt: 'x', completedAt: null, order: 0 }] };
    expect(readBoard(old).tasks[0]).toMatchObject({ due: null, estimate: null, spent: 0, startedAt: null });
    expect(readBoard({ ...old, tasks: [{ ...old.tasks[0], due: 'soon', spent: -4, tags: ['a', 7] }] }).tasks[0]).toMatchObject({ due: null, spent: 0, tags: ['a'] });
    expect(readBoard(null).tasks).toEqual([]);
    expect(importJson(exportJson(readBoard(old))).tasks).toHaveLength(1);
    expect(() => importJson('hello')).toThrow(/not a Task Board export/);
  });

  it('every template makes a board with something in each column', () => {
    for (const t of TEMPLATES) {
      const board = fromTemplate(t, now);
      expect(board.tasks).toHaveLength(t.lines.length);
      expect(new Set(board.tasks.map((task) => task.column)).size).toBe(3);
      expect(board.tasks.every((task) => task.title && !/[#~!]/.test(task.title))).toBe(true);
    }
  });
});
