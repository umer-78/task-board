// Boards to start from. Written in the quick-add shorthand, so each one also shows it off.
import { createTask, emptyBoard, moveTask } from './board';
import { parseQuick } from './quickAdd';
import type { BoardState, ColumnId } from './types';

type Line = [ColumnId, string, string?];
export interface Template { id: string; name: string; about: string; lines: Line[] }

export const TEMPLATES: Template[] = [
  {
    id: 'website', name: 'Launch a website', about: 'A small site, from words to live',
    lines: [
      ['done', 'Choose a name #words ~40m'],
      ['done', 'Buy the domain #setup ~15m'],
      ['done', 'Sketch the home page #design ~1h'],
      ['doing', 'Write the About page #words tomorrow ~45m !high', 'Who, what, and one real story.'],
      ['doing', 'Pick three project photos #design today ~20m'],
      ['todo', 'Test it on a phone #check in 3 days ~30m !high'],
      ['todo', 'Ask two friends to read it #check in 4 days ~10m'],
      ['todo', 'Point the domain at the site #setup in 5 days ~20m'],
      ['todo', 'Tell people it is live #words in 1 week !low'],
    ],
  },
  {
    id: 'exams', name: 'Exam week', about: 'Three papers and a plan',
    lines: [
      ['done', 'Collect past papers #all ~30m'],
      ['done', 'Databases: normal forms #databases ~1h'],
      ['done', 'Networks: the seven layers #networks ~50m'],
      ['doing', 'Databases: joins and indexes #databases today ~2h !high'],
      ['todo', 'Databases: one full past paper #databases tomorrow ~3h !high'],
      ['todo', 'Networks: subnetting drills #networks in 2 days ~1h'],
      ['todo', 'Networks: summary sheet #networks in 3 days ~45m'],
      ['todo', 'Compilers: draw the LL(1) table by hand #compilers in 4 days ~90m'],
      ['todo', 'Sleep before the first paper #all in 5 days !high'],
    ],
  },
  {
    id: 'move', name: 'Move house', about: 'Four weeks of boxes',
    lines: [
      ['done', 'Give notice to the landlord #bills ~20m'],
      ['done', 'Measure the new rooms #boxes ~1h'],
      ['done', 'Book the van #transport ~20m'],
      ['doing', 'Pack books and winter clothes #boxes in 2 days ~3h'],
      ['todo', 'Transfer electricity and internet #bills in 5 days ~40m !high'],
      ['todo', 'Give away the old sofa #boxes in 1 week'],
      ['todo', 'Change the address at the bank #bills in 2 weeks ~15m'],
      ['todo', 'Label a first-night box #boxes in 3 weeks ~10m !low'],
    ],
  },
];

export function fromTemplate(template: Template, now: Date = new Date()): BoardState {
  const finished = template.lines.filter(([column]) => column === 'done').length;
  const hoursAgo = (hours: number) => () => new Date(now.getTime() - hours * 3600000).toISOString();
  // Finished cards were each started the day before they were done, so the board reads like one in use.
  return template.lines.reduce((board, [column, line, notes], i) => {
    const { priority, ...task } = parseQuick(line, now);
    const input = { ...task, notes, ...(priority ? { priority } : {}) };
    if (column !== 'done') return createTask(board, { ...input, column }, hoursAgo(6));
    const days = finished - i; // the last of them yesterday
    const started = createTask(board, { ...input, column: 'doing' }, hoursAgo(days * 24 + 20 + i * 3));
    return moveTask(started, started.tasks.at(-1)!.id, 'done', undefined, hoursAgo(days * 24));
  }, emptyBoard());
}
