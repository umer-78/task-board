import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

interface Message { id: number; text: string; undoable: boolean }

/** One short message at a time. Those that can be undone stay longer. */
export function useToast() {
  const [message, setMessage] = useState<Message | null>(null);
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(null), message.undoable ? 8000 : 4000);
    return () => window.clearTimeout(timer);
  }, [message]);
  return {
    message,
    say: useCallback((text: string, undoable = false) => setMessage({ id: Date.now(), text, undoable }), []),
    hush: useCallback(() => setMessage(null), []),
  };
}

export function Toast({ message, raised, onUndo }: { message: Message | null; raised: boolean; onUndo: () => void }) {
  return (
    <div className="toasts" role="status" aria-live="polite">
      <AnimatePresence>
        {message && (
          <motion.div key={message.id} className={`toast${raised ? ' raised' : ''}`} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }}>
            <span>{message.text}</span>
            {message.undoable && <button onClick={onUndo}>Undo</button>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
