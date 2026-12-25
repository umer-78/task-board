import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from 'motion/react';
import { deleteTask, moveTask, nudge, reorder, updateTask } from '../lib/board';
import { COLUMNS, type BoardState, type ColumnId, type Task } from '../lib/types';
import type { SetBoard } from '../lib/useBoard';
import { useDrag } from '../lib/useDrag';
import { Column } from './Column';
import { TaskCard } from './TaskCard';

const EMPTY: Record<ColumnId, string> = {
  todo: 'Nothing waiting. Add a task above.',
  doing: 'Drag a card here when you start it.',
  done: 'Finished cards land here.',
};
const ENTER = [0.22, 1, 0.36, 1] as const;

interface Props {
  state: BoardState;
  setState: SetBoard;
  now: Date;
  /** The cards a column shows once the filters have had their say. */
  inView: (column: ColumnId) => Task[];
  filtered: boolean;
  timing: string | null;
  onTime: (id: string) => void;
  say: (text: string, undoable?: boolean) => void;
}

/** The three columns, their cards, and dragging between them. */
export function Columns({ state, setState, now, inView, filtered, timing, onTime, say }: Props) {
  const { drag, start } = useDrag((id, spot) => setState((current) => moveTask(current, id, spot.column, spot.index)));
  const [focusId, setFocusId] = useState<string | null>(null);
  // Ids that were on screen in the last render. A card that was already visible
  // is moving between columns, so it glides across instead of fading in again.
  const shown = useRef<Set<string> | null>(null);
  const firstRender = shown.current === null;
  useEffect(() => { shown.current = new Set(COLUMNS.flatMap((column) => inView(column).map((task) => task.id))); });

  const card = (task: Task) => (
    <TaskCard
      task={task}
      now={now}
      dragging={drag?.id === task.id}
      timing={timing === task.id}
      focusOnMount={focusId === task.id}
      onFocused={() => setFocusId(null)}
      onGrab={(event) => start(event, task.id, task.title)}
      onChange={(patch) => setState((current) => updateTask(current, task.id, patch))}
      onDelete={() => { setState((current) => deleteTask(current, task.id)); say(`Deleted "${task.title}".`, true); }}
      onTag={(tag) => setState((current) => ({ ...current, filter: current.filter === `#${tag}` ? '' : `#${tag}` }))}
      onFocusTimer={() => onTime(task.id)}
      onReorder={(direction) => setState((current) => reorder(current, task.id, direction))}
      onNudge={(direction) => { setState((current) => nudge(current, task.id, direction)); setFocusId(task.id); }}
    />
  );
  const column = (id: ColumnId) => {
    const tasks = inView(id);
    const spot = drag?.spot?.column === id ? drag.spot.index : -1;
    // The drop line sits before the card it would push down, counted without the dragged one.
    const before = tasks.filter((task) => task.id !== drag?.id)[spot]?.id;
    const limit = id === 'doing' ? { limit: state.limit, onLimit: (next: number) => setState((current) => ({ ...current, limit: next })) } : {};
    return (
      <Column key={id} id={id} count={tasks.length} over={spot >= 0} {...limit}>
        <AnimatePresence mode="popLayout">
          {tasks.map((task, index) => (
            <motion.div
              key={task.id}
              layoutId={task.id}
              layout="position"
              className={`card-shell${task.id === before ? ' drop-before' : ''}`}
              initial={shown.current?.has(task.id) ? false : { opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.32, ease: ENTER, delay: firstRender ? 0.16 + index * 0.06 : 0 } }}
              exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.18 } }}
            >
              {card(task)}
            </motion.div>
          ))}
        </AnimatePresence>
        {spot >= 0 && !before && <div className="drop-end" aria-hidden="true" />}
        {!tasks.length && spot < 0 && (
          <motion.p className="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>{filtered ? 'Nothing matches the filter.' : EMPTY[id]}</motion.p>
        )}
      </Column>
    );
  };

  return (
    <>
      <MotionConfig reducedMotion="user" transition={{ type: 'spring', stiffness: 520, damping: 42, mass: 0.9 }}>
        <LayoutGroup><div className="board">{COLUMNS.map(column)}</div></LayoutGroup>
      </MotionConfig>
      {drag && (
        <div className="lifted" aria-hidden="true" style={{ width: drag.width, transform: `translate3d(${drag.x}px, ${drag.y}px, 0) perspective(700px) rotateZ(${drag.tilt}deg) rotateX(6deg) scale(1.04)` }}>
          {drag.title}
        </div>
      )}
    </>
  );
}
