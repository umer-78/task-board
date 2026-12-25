import { useMemo } from 'react';
import { motion } from 'motion/react';
import { duration } from '../lib/dates';
import { insights, span } from '../lib/insights';
import type { BoardState } from '../lib/types';

const weekday = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short' });
const full = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

/** How work has been going, read off the dates the cards already carry. */
export function InsightsPanel({ state, now }: { state: BoardState; now: Date }) {
  const i = useMemo(() => insights(state, now), [state, now]);
  const top = Math.max(1, ...i.days.map((d) => d.done));
  const facts: [string, string][] = [
    [String(i.thisWeek), `finished in the last 7 days${i.lastWeek ? `, ${i.lastWeek} in the 7 before` : ''}`],
    [i.cycleHours === null ? 'Not yet' : span(i.cycleHours), i.cycleHours === null ? 'start to finish: shown once three cards are done' : 'from starting a card to finishing it, typically'],
    [i.openMinutes ? duration(i.openMinutes) : 'None', i.openMinutes ? `of estimated work left, on ${i.estimated} card${i.estimated === 1 ? '' : 's'}` : 'estimated: add ~30m to a card'],
  ];
  if (i.spentMinutes >= 1) facts.push([duration(i.spentMinutes), 'spent in focus sessions']);
  return (
    <section className="insights" aria-labelledby="insights-title">
      <h2 id="insights-title">How it is going</h2>
      <div className="insights-grid">
        <dl>
          {facts.map(([value, label]) => <div key={label}><dt>{value}</dt><dd>{label}</dd></div>)}
        </dl>
        <figure>
          <div className="bars" role="img" aria-label={`Cards finished per day: ${i.days.filter((d) => d.done).map((d) => `${full(d.day)} ${d.done}`).join(', ') || 'none in the last 14 days'}`}>
            {i.days.map((d, n) => (
              <span key={d.day} className="bar" title={`${full(d.day)}: ${d.done}`}>
                <em>{d.done || ''}</em>
                <motion.i initial={{ scaleY: 0 }} whileInView={{ scaleY: 1 }} viewport={{ once: true }} transition={{ delay: n * 0.03, duration: 0.45, ease: [0.16, 1, 0.3, 1] }} style={{ height: `${d.done ? Math.max(8, (d.done / top) * 100) : 0}%` }} />
                <small>{n === i.days.length - 1 ? 'Today' : weekday(d.day).slice(0, 2)}</small>
              </span>
            ))}
          </div>
          <figcaption>Cards finished each day, last two weeks</figcaption>
        </figure>
      </div>
    </section>
  );
}
