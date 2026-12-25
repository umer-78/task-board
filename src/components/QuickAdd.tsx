import { useMemo, useState, type RefObject } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { dueLabel, duration } from '../lib/dates';
import { parseQuick, type QuickTask } from '../lib/quickAdd';
import { ShimmerButton } from './ui/shimmer-button';

/** One line in, a whole task out: what was understood shows as chips while you type. */
export function QuickAdd({ now, inputRef, onAdd }: { now: Date; inputRef: RefObject<HTMLInputElement>; onAdd: (task: QuickTask) => void }) {
  const [draft, setDraft] = useState('');
  const task = useMemo(() => parseQuick(draft, now), [draft, now]);
  const chips = [
    task.due && ['due', `Due ${dueLabel(task.due, now)}`],
    task.priority && ['priority', `${task.priority} priority`],
    task.estimate && ['estimate', duration(task.estimate)],
    ...task.tags.map((tag) => [`#${tag}`, `#${tag}`]),
  ].filter(Boolean) as [string, string][];
  const add = () => {
    if (!task.title) return;
    onAdd(task);
    setDraft('');
  };
  return (
    <div className="quick">
      <form className="new" onSubmit={(event) => { event.preventDefault(); add(); }}>
        <label className="sr-only" htmlFor="new-task">New task</label>
        <input
          id="new-task"
          ref={inputRef}
          autoComplete="off"
          placeholder="Send invoice friday 3pm !high ~30m #work"
          aria-describedby="quick-help"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <ShimmerButton type="submit" className="primary">Add</ShimmerButton>
      </form>
      <div className="understood" id="quick-help" aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false}>
          {chips.length ? chips.map(([key, label]) => (
            <motion.span key={key} layout className="chip" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }}>{label}</motion.span>
          )) : (
            <motion.span key="help" className="hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              Type the day, <b>!high</b>, <b>~30m</b> or <b>#tag</b> in the same line and the card gets them.
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
