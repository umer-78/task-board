import { useCallback, useEffect, useRef, useState } from 'react';
import type { ColumnId } from './types';

/** Where a dragged card would land: which column, and before which of its cards. */
export interface DropSpot { column: ColumnId; index: number }
export interface Drag { id: string; title: string; x: number; y: number; width: number; tilt: number; spot: DropSpot | null }

const HOLD = 230; // ms a finger rests on a card before it lifts, so a swipe still scrolls the page
const EDGE = 90; // px from the top or bottom of the window where dragging scrolls it

function spotAt(x: number, y: number, id: string): DropSpot | null {
  const columns = [...document.querySelectorAll<HTMLElement>('[data-column]')];
  const column = columns.find((el) => {
    const r = el.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top - 20 && y <= r.bottom + 20;
  });
  if (!column) return null;
  const cards = [...column.querySelectorAll<HTMLElement>('[data-task]')].filter((el) => el.dataset.task !== id);
  const index = cards.findIndex((el) => { const r = el.getBoundingClientRect(); return y < r.top + r.height / 2; });
  return { column: column.dataset.column as ColumnId, index: index < 0 ? cards.length : index };
}

/** Drag with a mouse, a pen or a finger. HTML's own drag and drop never fires on a touch screen. */
export function useDrag(onDrop: (id: string, spot: DropSpot) => void) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const live = useRef<Drag | null>(null);
  const cleanup = useRef<(() => void) | null>(null);
  const drop = useRef(onDrop);
  drop.current = onDrop;
  useEffect(() => () => cleanup.current?.(), []);

  const start = useCallback((event: React.PointerEvent<HTMLElement>, id: string, title: string) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest('button, input, textarea, select, a')) return;
    const card = event.currentTarget;
    const from = { x: event.clientX, y: event.clientY };
    const touch = event.pointerType === 'touch';
    const box = card.getBoundingClientRect();
    const grab = { x: from.x - box.left, y: from.y - box.top };
    let timer = 0;
    let raf = 0;
    let last = from;

    const update = (x: number, y: number) => {
      const previous = live.current;
      const lean = previous ? Math.max(-9, Math.min(9, (x - grab.x - previous.x) * 0.7)) : 0;
      live.current = {
        id, title, width: box.width, x: x - grab.x, y: y - grab.y,
        tilt: previous ? previous.tilt * 0.7 + lean * 0.3 : 0, spot: spotAt(x, y, id),
      };
      setDrag(live.current);
    };
    const scroll = () => {
      const above = EDGE - last.y;
      const below = last.y - (window.innerHeight - EDGE);
      const step = above > 0 ? -above / 6 : below > 0 ? below / 6 : 0;
      if (step) { window.scrollBy(0, step); update(last.x, last.y); }
      raf = requestAnimationFrame(scroll);
    };
    const lift = () => {
      if (live.current) return;
      window.getSelection()?.removeAllRanges();
      document.documentElement.classList.add('dragging-card');
      if (touch) navigator.vibrate?.(12);
      update(last.x, last.y);
      raf = requestAnimationFrame(scroll);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== event.pointerId) return;
      last = { x: e.clientX, y: e.clientY };
      if (live.current) { update(e.clientX, e.clientY); return; }
      const far = Math.hypot(e.clientX - from.x, e.clientY - from.y) > (touch ? 9 : 5);
      if (far) { if (touch) end(false); else lift(); }
    };
    // Once a card is lifted, the page under it must not scroll with the finger.
    const hold = (e: TouchEvent) => { if (live.current) e.preventDefault(); };
    const end = (landed: boolean) => {
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', key, true);
      document.removeEventListener('touchmove', hold);
      document.documentElement.classList.remove('dragging-card');
      const done = live.current;
      live.current = null;
      cleanup.current = null;
      setDrag(null);
      if (landed && done?.spot) drop.current(done.id, done.spot);
    };
    const up = (e: PointerEvent) => { if (e.pointerId === event.pointerId) end(true); };
    const cancel = (e: PointerEvent) => { if (e.pointerId === event.pointerId) end(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && live.current) { e.stopPropagation(); end(false); } };

    cleanup.current?.();
    cleanup.current = () => end(false);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', key, true);
    document.addEventListener('touchmove', hold, { passive: false });
    if (touch) timer = window.setTimeout(lift, HOLD);
  }, []);

  return { drag, start };
}
