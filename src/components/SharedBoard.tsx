import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { fromHash } from '../lib/share';
import type { BoardState } from '../lib/types';

/** Asks before a board from a link takes the place of yours. */
export function SharedBoard({ onOpen }: { onOpen: (board: BoardState) => void }) {
  const [board, setBoard] = useState<BoardState | null>(null);
  useEffect(() => {
    const read = () => { void fromHash(window.location.hash).then((found) => { if (found) setBoard(found); }); };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  const close = () => { setBoard(null); window.history.replaceState(null, '', window.location.pathname); };
  return (
    <AnimatePresence>
      {board && (
        <motion.section className="shared" aria-label="Shared board" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }}>
          <p><b>This link holds a copy of a board with {board.tasks.length} task{board.tasks.length === 1 ? '' : 's'}.</b> Opening it replaces the one here; you can undo that.</p>
          <button className="primary" onClick={() => { onOpen(board); close(); }}>Open it</button>
          <button onClick={close}>Keep mine</button>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
