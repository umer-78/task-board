import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { COLUMN_LABELS, type ColumnId } from '../lib/types';

interface Props {
  id: ColumnId;
  count: number;
  /** How many may be here at once; only Doing has one. */
  limit?: number;
  onLimit?: (limit: number) => void;
  over: boolean;
  children: ReactNode;
}

export function Column({ id, count, limit, onLimit, over, children }: Props) {
  // The count pops when it changes, but not on the first paint.
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; }, []);
  // What is being typed; an empty or silly number is left alone until the field is left.
  const [typed, setTyped] = useState<string | null>(null);
  const full = limit !== undefined && count > limit;
  return (
    <section className={`column ${id}${over ? ' over' : ''}${full ? ' full' : ''}`} aria-label={COLUMN_LABELS[id]} data-column={id}>
      <div className="lane-head">
        <h2>{COLUMN_LABELS[id]}</h2>
        <motion.span className="count" key={count} initial={mounted.current ? { scale: 1.5 } : false} animate={{ scale: 1 }}>
          {count}
        </motion.span>
        {limit !== undefined && (
          <label className="limit">
            of at most
            <input
              type="number"
              min={1}
              max={99}
              value={typed ?? limit}
              aria-label="Most tasks to have in Doing at once"
              onChange={(event) => { setTyped(event.target.value); const n = Math.round(Number(event.target.value)); if (n >= 1 && n <= 99) onLimit?.(n); }}
              onBlur={() => setTyped(null)}
            />
          </label>
        )}
      </div>
      {full && <p className="lane-note" role="status">That is {count - limit} more than your limit. Finish one before you start another.</p>}
      {children}
    </section>
  );
}
