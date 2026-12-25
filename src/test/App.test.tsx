import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../App';
import { createTask, emptyBoard } from '../lib/board';
import { toHash } from '../lib/share';
import { save, STORAGE_KEY } from '../lib/storage';

// The visible done/total figures are animated number tickers, so the summary
// is read from the plain line that screen readers get.
const summaryLine = (re: RegExp) => (_: string, el: Element | null) =>
  el?.tagName === 'P' && el.classList.contains('sr-only') && re.test(el.textContent ?? '');

describe('the board in a browser', () => {
  beforeEach(() => {
    localStorage.clear();
    window.location.hash = '';
    // three cards, one in each column
    const board = [
      { title: 'Read the README', tags: ['docs'], column: 'todo' as const },
      { title: 'Drag a card, or press → to move it', column: 'doing' as const },
      { title: 'Everything is saved in this browser', tags: ['local'], column: 'done' as const },
    ].reduce((acc, task) => createTask(acc, task), emptyBoard());
    save(board);
  });

  it('starts a first visit with an example board, and says so until it is changed', async () => {
    localStorage.clear();
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Task Board' })).toBeInTheDocument();
    expect(screen.getByText(/This is an example board/)).toBeInTheDocument();
    expect(screen.getAllByRole('article').length).toBeGreaterThan(5);
    await user.type(screen.getByLabelText('New task'), 'Mine{Enter}');
    expect(screen.queryByText(/This is an example board/)).not.toBeInTheDocument();
  });

  it('opens the board saved here', () => {
    render(<App />);
    expect(screen.getByText(summaryLine(/1 of 3 done/))).toBeInTheDocument();
    expect(screen.queryByText(/This is an example board/)).not.toBeInTheDocument();
  });

  it('shows what it understood while you type, and puts it on the card', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('New task'), 'Send invoice tomorrow !high ~30m #work');
    expect(screen.getByText('Due tomorrow')).toBeInTheDocument();
    expect(screen.getByText('30 min')).toBeInTheDocument();
    await user.keyboard('{Enter}');
    const card = screen.getByRole('article', { name: /^Send invoice, todo, high priority, due tomorrow/ });
    expect(within(card).getByText('30 min')).toBeInTheDocument();
    expect(screen.getByLabelText('New task')).toHaveValue('');
  });

  it('brings a deleted card back with Undo', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Delete Read the README' }));
    await waitFor(() => expect(screen.queryByRole('article', { name: /Read the README/ })).not.toBeInTheDocument());
    await user.click(within(screen.getByText(/^Deleted/).parentElement!).getByRole('button', { name: 'Undo' }));
    expect(screen.getByRole('article', { name: /Read the README/ })).toBeInTheDocument();
  });

  it('says when Doing holds more than its limit', async () => {
    const user = userEvent.setup();
    render(<App />);
    const limit = screen.getByLabelText('Most tasks to have in Doing at once');
    await user.clear(limit);
    await user.type(limit, '1');
    await user.click(screen.getByRole('button', { name: 'Move Read the README right' }));
    expect(screen.getByText(/1 more than your limit/)).toBeInTheDocument();
  });

  it('starts a focus session, which moves the card to Doing and logs its time', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Focus on Read the README' }));
    expect(within(screen.getByRole('region', { name: 'Doing' })).getByRole('article', { name: /Read the README/ })).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent(/2[45]:\d\d/);
    await user.click(screen.getByRole('button', { name: 'Finished it' }));
    expect(within(screen.getByRole('region', { name: 'Done' })).getByRole('article', { name: /Read the README/ })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('timer')).not.toBeInTheDocument());
  });

  it('offers a board that came in the link, and keeps yours until you say so', async () => {
    const user = userEvent.setup();
    window.location.hash = await toHash(createTask(emptyBoard(), { title: 'From a friend' }));
    render(<App />);
    expect(await screen.findByText(/holds a copy of a board with 1 task\./)).toBeInTheDocument();
    expect(screen.getByRole('article', { name: /Read the README/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Open it' }));
    expect(screen.getByRole('article', { name: /From a friend/ })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('article', { name: /Read the README/ })).not.toBeInTheDocument());
  });

  it('moves a card down its column with Shift and an arrow', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('New task'), 'Second{Enter}');
    const names = () => within(screen.getByRole('region', { name: 'To do' })).getAllByRole('article').map((el) => el.getAttribute('aria-label')!.split(',')[0]);
    expect(names()).toEqual(['Read the README', 'Second']);
    screen.getByRole('article', { name: /Read the README/ }).focus();
    await user.keyboard('{Shift>}{ArrowDown}{/Shift}');
    expect(names()).toEqual(['Second', 'Read the README']);
  });

  it('gives screen readers the real counts, not the animation', () => {
    render(<App />);
    const line = screen.getByText(summaryLine(/1 of 3 done/));
    expect(line).toHaveAttribute('aria-live', 'polite');
    expect(line.previousElementSibling).toHaveAttribute('aria-hidden', 'true');
  });

  it('adds a task with inline tags and saves it', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('New task'), 'Write the README #docs{Enter}');
    expect(screen.getByText('Write the README')).toBeInTheDocument();
    expect(screen.getAllByText('#docs').length).toBeGreaterThan(0);
    expect(localStorage.getItem(STORAGE_KEY)).toContain('Write the README');
  });

  it('moves a task with the keyboard', async () => {
    const user = userEvent.setup();
    render(<App />);
    const todo = screen.getByRole('region', { name: 'To do' });
    const card = within(todo).getByRole('article', { name: /Read the README/ });
    card.focus();
    await user.keyboard('{ArrowRight}');
    const doing = screen.getByRole('region', { name: 'Doing' });
    const moved = within(doing).getByRole('article', { name: /Read the README/ });
    expect(moved).toBeInTheDocument();
    // Focus follows the card, so pressing → again keeps moving the same one.
    expect(moved).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    const done = screen.getByRole('region', { name: 'Done' });
    expect(within(done).getByRole('article', { name: /Read the README/ })).toHaveFocus();
  });

  it('removes a deleted card from the board', async () => {
    const user = userEvent.setup();
    render(<App />);
    const card = screen.getByRole('article', { name: /Read the README/ });
    card.focus();
    await user.keyboard('{Delete}');
    await waitFor(() => expect(screen.queryByText('Read the README')).not.toBeInTheDocument());
    expect(screen.getByText(summaryLine(/1 of 2 done/))).toBeInTheDocument();
  });

  it('filters by tag', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('Filter tasks'), '#local');
    expect(screen.getByText(/Everything is saved/)).toBeInTheDocument();
    expect(screen.queryByText('Read the README')).not.toBeInTheDocument();
  });

  it('edits a task inline', async () => {
    const user = userEvent.setup();
    render(<App />);
    const card = screen.getByRole('article', { name: /Read the README/ });
    card.focus();
    await user.keyboard('{Enter}');
    const input = screen.getByLabelText('Title');
    await user.clear(input);
    await user.type(input, 'Read the docs{Enter}');
    expect(screen.getByText('Read the docs')).toBeInTheDocument();
  });

  it('clears the done column', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Clear done' }));
    expect(screen.getByText(summaryLine(/0 of 2 done/))).toBeInTheDocument();
  });
});
