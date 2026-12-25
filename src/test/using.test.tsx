import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { createTask, emptyBoard } from '../lib/board';
import { exportJson, save } from '../lib/storage';

const card = (name: RegExp) => screen.getByRole('article', { name });
const titles = (column: string) => within(screen.getByRole('region', { name: column })).queryAllByRole('article').map((el) => el.querySelector('.title')?.textContent);

beforeEach(() => {
  localStorage.clear();
  window.location.hash = '';
  save([
    { title: 'First', tags: ['a'], column: 'todo' as const },
    { title: 'Second', column: 'todo' as const },
    { title: 'Third', column: 'doing' as const },
  ].reduce((board, task) => createTask(board, task), emptyBoard()));
});
afterEach(() => vi.restoreAllMocks());

describe('editing a card', () => {
  it('saves the title, notes, due date and minutes, and puts focus back on the card', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Edit First' }));
    await user.clear(screen.getByLabelText('Title'));
    await user.type(screen.getByLabelText('Title'), 'Renamed');
    await user.type(screen.getByLabelText('Notes'), 'with a note');
    fireEvent.change(screen.getByLabelText('Due'), { target: { value: '2099-01-02' } });
    await user.type(screen.getByLabelText('Minutes'), '45');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    const edited = card(/^Renamed, todo/);
    expect(within(edited).getByText('with a note')).toBeInTheDocument();
    expect(within(edited).getByText('45 min')).toBeInTheDocument();
    expect(edited).toHaveAccessibleName(/due/);
    await waitFor(() => expect(edited).toHaveFocus());
  });

  it('leaves the card alone on Escape', async () => {
    const user = userEvent.setup();
    render(<App />);
    card(/^First/).focus();
    await user.keyboard('{Enter}');
    await user.type(screen.getByLabelText('Title'), ' changed{Escape}');
    expect(card(/^First, todo/)).toBeInTheDocument();
  });

  it('changes priority from the card, and filters by a tag', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.selectOptions(screen.getByLabelText('Priority for First'), 'high');
    expect(card(/^First, todo, high priority/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '#a' }));
    await waitFor(() => expect(titles('To do')).toEqual(['First']));
    expect(screen.getAllByText('Nothing matches the filter.')).toHaveLength(2);
  });
});

describe('the keyboard', () => {
  it('walks, reorders and deletes cards', async () => {
    const user = userEvent.setup();
    render(<App />);
    const [top, below] = titles('To do');
    card(new RegExp(`^${top}`)).focus();
    await user.keyboard('{ArrowDown}');
    expect(card(new RegExp(`^${below}`))).toHaveFocus();
    await user.keyboard('{Shift>}{ArrowUp}{/Shift}');
    expect(titles('To do')).toEqual([below, top]);
    await user.keyboard('{Delete}');
    await waitFor(() => expect(titles('To do')).toEqual([top]));
  });

  it('writes, filters, helps, undoes and redoes from anywhere', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.keyboard('n');
    expect(screen.getByLabelText('New task')).toHaveFocus();
    await user.keyboard('Fourth{Enter}');
    act(() => (document.activeElement as HTMLElement).blur());
    await user.keyboard('/');
    expect(screen.getByLabelText('Filter tasks')).toHaveFocus();
    act(() => (document.activeElement as HTMLElement).blur());
    await user.keyboard('{Control>}z{/Control}');
    await waitFor(() => expect(titles('To do')).not.toContain('Fourth'));
    await user.keyboard('{Control>}{Shift>}z{/Shift}{/Control}');
    expect(titles('To do')).toContain('Fourth');
    await user.keyboard('?');
    expect(screen.getByRole('dialog', { name: 'Keyboard shortcuts' })).toHaveAttribute('open');
  });
});

describe('boards', () => {
  const open = async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Boards' }));
    return user;
  };

  it('starts an empty board or a template, and undo brings yours back', async () => {
    const user = await open();
    await user.click(screen.getByRole('button', { name: /^Empty board/ }));
    await waitFor(() => expect(screen.queryAllByRole('article')).toHaveLength(0));
    expect(screen.getByText('Nothing waiting. Add a task above.')).toBeInTheDocument();
    await user.click(within(screen.getByText('Started an empty board.').parentElement!).getByRole('button', { name: 'Undo' }));
    expect(screen.getAllByRole('article')).toHaveLength(3);
  });

  it('hands the board over as a file', async () => {
    const made: Blob[] = [];
    URL.createObjectURL = (blob) => { made.push(blob as Blob); return 'blob:board'; };
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'Export' }));
    expect(click).toHaveBeenCalledOnce();
    expect(made[0]!.type).toBe('application/json');
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:board');
  });

  it('opens a board from a file, and says so when the file is something else', async () => {
    const user = await open();
    const input = screen.getByLabelText('Import a board file');
    await user.upload(input, new File(['not a board'], 'x.json', { type: 'application/json' }));
    await waitFor(() => expect(screen.getByText(/not/i, { selector: '.toast span' })).toBeInTheDocument());
    expect(screen.getAllByRole('article')).toHaveLength(3);
    await user.upload(input, new File([exportJson(createTask(emptyBoard(), { title: 'From a file' }))], 'b.json', { type: 'application/json' }));
    expect(await screen.findByRole('article', { name: /^From a file/ })).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(1));
  });
});

describe('sharing', () => {
  it('copies a link, or shows it when the clipboard is closed', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Share' }));
    expect(await screen.findByText(/^Link copied/)).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toMatch(/#/);
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
    const prompt = vi.spyOn(window, 'prompt').mockReturnValue(null);
    await user.click(screen.getByRole('button', { name: 'Share' }));
    await waitFor(() => expect(prompt).toHaveBeenCalledWith(expect.stringContaining('copy of the board'), expect.stringContaining('#')));
  });
});

describe('dragging', () => {
  // jsdom has no layout, so the columns get places: three side by side, cards 100 px apart
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const column = this.closest('[data-column]');
      const x = column ? [...document.querySelectorAll('[data-column]')].indexOf(column) * 300 : 0;
      const at = this.matches('[data-task]') ? [...column!.querySelectorAll('[data-task]')].indexOf(this) : -1;
      return at >= 0 ? new DOMRect(x, 100 + at * 100, 280, 90) : new DOMRect(x, 0, 280, 700);
    });
  });
  const point = (type: string, x: number, y: number, more = {}) => fireEvent(window, new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: x, clientY: y, ...more }));
  const press = (el: HTMLElement, x: number, y: number, pointerType: string) => fireEvent(el, new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 1, pointerType, clientX: x, clientY: y }));

  it('drops a card where the mouse lets go', () => {
    render(<App />);
    press(card(/^First/), 50, 120, 'mouse');
    point('pointermove', 80, 130);
    point('pointermove', 350, 400);
    expect(document.querySelector('.lifted')).toHaveTextContent('First');
    point('pointerup', 350, 400);
    expect(titles('Doing')).toEqual(['Third', 'First']);
  });

  it('lets a finger scroll, and lifts the card only after a short hold', () => {
    vi.useFakeTimers();
    try {
      render(<App />);
      press(card(/^First/), 50, 120, 'touch');
      point('pointermove', 50, 160);
      act(() => vi.advanceTimersByTime(400));
      expect(document.querySelector('.lifted')).toBeNull();
      press(card(/^First/), 50, 120, 'touch');
      act(() => vi.advanceTimersByTime(300));
      expect(document.querySelector('.lifted')).not.toBeNull();
      fireEvent.keyDown(window, { key: 'Escape' });
      expect(document.querySelector('.lifted')).toBeNull();
      expect(titles('To do')).toHaveLength(2);
    } finally { vi.useRealTimers(); }
  });
});

describe('when nothing can be saved', () => {
  it('says so', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
    render(<App />);
    expect(screen.getByText(/Changes cannot be saved in this browser/)).toBeInTheDocument();
  });
});
