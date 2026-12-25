import { useEffect, useRef, useState } from 'react';
import { dueLabel, dueState, duration } from '../lib/dates';
import { COLUMNS, type Task } from '../lib/types';

interface Props {
  task: Task;
  now: Date;
  onChange: (patch: Partial<Task>) => void;
  onDelete: () => void;
  onNudge: (direction: -1 | 1) => void;
  onReorder: (direction: -1 | 1) => void;
  onFocusTimer: () => void;
  onTag: (tag: string) => void;
  onGrab: (event: React.PointerEvent<HTMLElement>) => void;
  dragging: boolean;
  timing: boolean;
  /** Focus this card when it mounts, e.g. after the arrow keys move it to another column. */
  focusOnMount?: boolean;
  onFocused?: () => void;
}

/** The card above or below this one, or the nearest one in the next column over. */
function neighbour(card: HTMLElement, direction: -1 | 1): HTMLElement | undefined {
  const cards = [...document.querySelectorAll<HTMLElement>('[data-task]')];
  return cards[cards.indexOf(card) + direction];
}

export function TaskCard({
  task, now, onChange, onDelete, onNudge, onReorder, onFocusTimer, onTag, onGrab, dragging, timing, focusOnMount = false, onFocused,
}: Props) {
  const ref = useRef<HTMLElement>(null);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes);
  const [due, setDue] = useState(task.due ?? '');
  const [estimate, setEstimate] = useState(task.estimate ? String(task.estimate) : '');

  const edit = () => {
    setTitle(task.title);
    setNotes(task.notes);
    setDue(task.due ?? '');
    setEstimate(task.estimate ? String(task.estimate) : '');
    setEditing(true);
  };
  const close = () => { setEditing(false); requestAnimationFrame(() => ref.current?.focus()); };
  const commit = () => {
    const trimmed = title.trim();
    const minutes = Math.round(Number(estimate));
    if (trimmed) onChange({ title: trimmed, notes: notes.trim(), due: due || null, estimate: minutes > 0 ? minutes : null });
    close();
  };

  useEffect(() => {
    if (!focusOnMount) return;
    ref.current?.focus();
    onFocused?.();
  }, [focusOnMount, onFocused]);

  const index = COLUMNS.indexOf(task.column);
  const done = task.column === 'done';
  const state = task.due && !done ? dueState(task.due, now) : null;
  const spent = task.spent >= 60 ? duration(task.spent / 60) : null;

  return (
    <article
      ref={ref}
      data-task={task.id}
      className={`card ${task.priority}${dragging ? ' dragging' : ''}${editing ? ' editing' : ''}${timing ? ' timing' : ''}`}
      tabIndex={0}
      aria-label={`${task.title}, ${task.column}, ${task.priority} priority${task.due ? `, due ${dueLabel(task.due, now)}${state === 'overdue' ? ', late' : ''}` : ''}`}
      onPointerDown={editing ? undefined : onGrab}
      onDoubleClick={() => { if (!editing) edit(); }}
      onKeyDown={(event) => {
        if (editing || event.target !== event.currentTarget) return;
        const on = (keyName: string, act: () => void) => { if (event.key === keyName) { event.preventDefault(); act(); } };
        if (index < COLUMNS.length - 1) on('ArrowRight', () => onNudge(1));
        if (index > 0) on('ArrowLeft', () => onNudge(-1));
        for (const [key, direction] of [['ArrowUp', -1], ['ArrowDown', 1]] as const) {
          on(key, () => { if (event.shiftKey || event.altKey) onReorder(direction); else neighbour(event.currentTarget, direction)?.focus(); });
        }
        on('Enter', edit);
        if (!done) on('f', onFocusTimer);
        on('Delete', onDelete);
        on('Backspace', onDelete);
      }}
    >
      {editing ? (
        <form
          onSubmit={(event) => { event.preventDefault(); commit(); }}
          onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); close(); } }}
        >
          <label htmlFor={`title-${task.id}`}>Title</label>
          <input id={`title-${task.id}`} value={title} autoFocus onChange={(event) => setTitle(event.target.value)} />
          <label htmlFor={`notes-${task.id}`}>Notes</label>
          <textarea id={`notes-${task.id}`} rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
          <div className="pair">
            <div>
              <label htmlFor={`due-${task.id}`}>Due</label>
              <input id={`due-${task.id}`} type="date" value={due.slice(0, 10)}
                     onChange={(event) => setDue(event.target.value && due.includes('T') ? `${event.target.value}${due.slice(10)}` : event.target.value)} />
            </div>
            <div>
              <label htmlFor={`estimate-${task.id}`}>Minutes</label>
              <input id={`estimate-${task.id}`} type="number" min={0} max={6000} inputMode="numeric" value={estimate}
                     onChange={(event) => setEstimate(event.target.value)} />
            </div>
          </div>
          <div className="row">
            <button type="submit" className="primary">Save</button>
            <button type="button" onClick={close}>Cancel</button>
          </div>
        </form>
      ) : (
        <>
          <div className="title">{task.title}</div>
          {task.notes && <div className="notes">{task.notes}</div>}
          {(task.due || task.estimate || spent) && (
            <div className="facts">
              {task.due && <span className={`due ${state ?? ''}`}>{state === 'overdue' ? 'Late: ' : done ? 'Was due ' : 'Due '}{dueLabel(task.due, now)}</span>}
              {task.estimate && <span>{spent ? `${spent} of ${duration(task.estimate)}` : duration(task.estimate)}</span>}
              {!task.estimate && spent && <span>{spent} spent</span>}
            </div>
          )}
          <div className="meta">
            <select
              aria-label={`Priority for ${task.title}`}
              value={task.priority}
              onChange={(event) => onChange({ priority: event.target.value as Task['priority'] })}
            >
              <option value="low">low</option>
              <option value="medium">medium</option>
              <option value="high">high</option>
            </select>
            {task.tags.map((tag) => <button type="button" className="tag" key={tag} title={`Show only #${tag}`} onClick={() => onTag(tag)}>#{tag}</button>)}
          </div>
          <div className="actions">
            <button className="ghost" aria-label={`Move ${task.title} left`} disabled={index === 0}
                    onClick={() => onNudge(-1)}>←</button>
            <button className="ghost" aria-label={`Move ${task.title} right`}
                    disabled={index === COLUMNS.length - 1} onClick={() => onNudge(1)}>→</button>
            {!done && <button className="ghost" aria-label={`Focus on ${task.title}`} aria-pressed={timing} title="Work on this with a 25-minute timer" onClick={onFocusTimer}>
              <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="8" cy="9" r="5.6" /><path d="M8 6v3l2 1.4M6 1.2h4" /></svg>
            </button>}
            <button className="ghost" aria-label={`Edit ${task.title}`} onClick={edit}>Edit</button>
            <button className="ghost" aria-label={`Delete ${task.title}`} onClick={onDelete}>✕</button>
          </div>
        </>
      )}
    </article>
  );
}
