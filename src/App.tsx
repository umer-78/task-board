import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Board3D } from './components/Board3D';
import { Columns } from './components/Columns';
import { BoardsDialog, HelpDialog } from './components/Dialogs';
import { FocusBar } from './components/FocusBar';
import { InsightsPanel } from './components/InsightsPanel';
import { QuickAdd } from './components/QuickAdd';
import { SharedBoard } from './components/SharedBoard';
import { Toast, useToast } from './components/Toast';
import { Toolbar } from './components/Toolbar';
import { BlurFade } from './components/ui/blur-fade';
import { NumberTicker } from './components/ui/number-ticker';
import { clearDone, createTask, stats, visibleTasks } from './lib/board';
import { insights } from './lib/insights';
import { toHash } from './lib/share';
import { COLUMNS, type BoardState, type ColumnId } from './lib/types';
import { useBoard } from './lib/useBoard';
import { useFocusSession } from './lib/useFocusSession';
import { useShortcuts } from './lib/useShortcuts';

/** "Today" and "late" change with the clock, so a board left open keeps up. */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const timer = window.setInterval(() => setNow(new Date()), 60000); return () => window.clearInterval(timer); }, []);
  return now;
}

async function copyLink(state: BoardState, say: (text: string) => void) {
  const url = `${window.location.origin}${window.location.pathname}${await toHash(state)}`;
  try {
    await navigator.clipboard.writeText(url);
    say('Link copied. It holds a copy of the board as it is now; nothing was uploaded.');
  } catch {
    window.prompt('Copy this link. It holds a copy of the board as it is now.', url);
  }
}

export default function App() {
  const { state, setState, saveFailed, isExample, canUndo, back, forward } = useBoard();
  const { message, say, hush } = useToast();
  const focus = useFocusSession(state, setState, say);
  const now = useNow();
  const [dueOnly, setDueOnly] = useState(false);
  const newTask = useRef<HTMLInputElement>(null);
  const filter = useRef<HTMLInputElement>(null);
  const help = useRef<HTMLDialogElement>(null);
  const boards = useRef<HTMLDialogElement>(null);

  const undo = useCallback(() => { back(); hush(); }, [back, hush]);
  const showHelp = useCallback(() => help.current?.showModal(), []);
  const showBoards = () => boards.current?.showModal();
  const replace = (board: BoardState, text: string) => { setState({ ...board, filter: '' }); say(text, true); };
  useShortcuts({
    onNew: useCallback(() => newTask.current?.focus(), []), onFilter: useCallback(() => filter.current?.focus(), []),
    onHelp: showHelp, onUndo: undo, onRedo: forward,
  });

  const summary = useMemo(() => stats(state), [state]);
  const pressing = useMemo(() => { const i = insights(state, now); return i.overdue + i.dueToday; }, [state, now]);
  // cards per column, for the 3D model that mirrors the board
  const counts = useMemo(() => COLUMNS.map((column) => state.tasks.filter((task) => task.column === column).length) as [number, number, number], [state.tasks]);
  const inView = useCallback((column: ColumnId) => visibleTasks(state, column)
    .filter((task) => !dueOnly || (task.column !== 'done' && task.due !== null && new Date(`${task.due.slice(0, 10)}T00:00:00`) <= now)), [state, dueOnly, now]);

  return (
    <div className="app">
      <a className="site-crumb" href="https://umer-78.github.io/">← All projects</a>
      <BlurFade>
        <header className="top">
          <div>
            <h1>Task Board</h1>
            {/* The counters animate up from 0, so screen readers get the plain line instead. */}
            <p aria-hidden="true"><NumberTicker value={summary.done} /> of <NumberTicker value={summary.total} /> done · everything stays in this browser</p>
            <p className="sr-only" aria-live="polite">{summary.done} of {summary.total} done · everything stays in this browser</p>
          </div>
          <Board3D counts={counts} />
        </header>
      </BlurFade>

      <SharedBoard onOpen={(board) => replace(board, 'Opened the shared board.')} />
      {saveFailed && (
        <p role="status" className="save-failed">
          Changes cannot be saved in this browser (private mode or storage is full), so they will be
          lost when you close the tab. Export to keep them.
        </p>
      )}

      <BlurFade delay={0.08}>
        <QuickAdd now={now} inputRef={newTask} onAdd={({ priority, ...task }) => setState((current) => createTask(current, { ...task, ...(priority ? { priority } : {}) }))} />
        <Toolbar
          filter={state.filter} filterRef={filter} onFilter={(text) => setState((current) => ({ ...current, filter: text }))}
          dueOnly={dueOnly} onDueOnly={() => setDueOnly((on) => !on)} pressing={pressing}
          canUndo={canUndo} hasTasks={summary.total > 0} hasDone={summary.done > 0}
          onUndo={undo} onShare={() => { void copyLink(state, say); }} onBoards={showBoards} onClearDone={() => setState(clearDone)} onHelp={showHelp}
        />
      </BlurFade>
      {isExample && <p className="example">This is an example board. Change anything, or start your own from <button onClick={showBoards}>Boards</button></p>}
      <div className="progress" aria-hidden="true"><i style={{ width: `${summary.percent}%` }} /></div>

      <Columns state={state} setState={setState} now={now} inView={inView} filtered={!!state.filter || dueOnly} timing={focus.session?.taskId ?? null} onTime={focus.toggle} say={say} />
      <InsightsPanel state={state} now={now} />

      <footer>
        Drag cards with a mouse, or hold one with a finger. On a keyboard press <kbd>?</kbd> for every shortcut.
        {summary.tags.length > 0 && <> Tags in use: {summary.tags.map((tag) => `#${tag}`).join(' ')}.</>}
        {' '}<a href="https://github.com/umer-78/task-board">Source on GitHub</a>
      </footer>

      <Toast message={message} raised={!!focus.task} onUndo={undo} />
      <AnimatePresence>
        {focus.session && focus.task && <FocusBar key={focus.session.startedAt} title={focus.task.title} session={focus.session} onEnd={focus.end} />}
      </AnimatePresence>
      <HelpDialog of={help} />
      <BoardsDialog of={boards} state={state} onReplace={replace} onProblem={say} />
    </div>
  );
}
