import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import type { Session } from '../lib/useFocusSession';

export const SESSION = 25 * 60; // seconds

const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Twenty-five minutes on one card. The time goes on the card however the session ends. */
export function FocusBar({ title, session, onEnd }: { title: string; session: Session; onEnd: (seconds: number, finished: boolean) => void }) {
  const [now, setNow] = useState(() => Date.now());
  const end = useRef(onEnd);
  end.current = onEnd;
  const spent = Math.min(SESSION, Math.max(0, (now - session.startedAt) / 1000));
  const left = SESSION - spent;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [session]);
  useEffect(() => {
    const before = document.title;
    return () => { document.title = before; };
  }, []);
  useEffect(() => { document.title = `${clock(left)} · ${title}`; }, [left, title]);
  useEffect(() => { if (left <= 0) end.current(SESSION, false); }, [left]);

  return (
    <motion.aside className="focus-bar" aria-label="Focus session" initial={{ y: 90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 90, opacity: 0 }}>
      <span className="fill" style={{ transform: `scaleX(${spent / SESSION})` }} aria-hidden="true" />
      <b className="time" role="timer">{clock(left)}</b>
      <span className="what">{title}</span>
      <button onClick={() => onEnd(spent, false)}>Stop</button>
      <button className="primary" onClick={() => onEnd(spent, true)}>Finished it</button>
    </motion.aside>
  );
}
