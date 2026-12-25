import type { RefObject } from 'react';

interface Props {
  filter: string;
  onFilter: (text: string) => void;
  filterRef: RefObject<HTMLInputElement>;
  dueOnly: boolean;
  onDueOnly: () => void;
  /** How many open cards are late or due today. */
  pressing: number;
  canUndo: boolean;
  hasTasks: boolean;
  hasDone: boolean;
  onUndo: () => void;
  onShare: () => void;
  onBoards: () => void;
  onClearDone: () => void;
  onHelp: () => void;
}

export function Toolbar(p: Props) {
  return (
    <div className="toolbar">
      <label className="sr-only" htmlFor="filter">Filter tasks</label>
      <input id="filter" ref={p.filterRef} type="search" placeholder="Filter by text or #tag" value={p.filter} onChange={(event) => p.onFilter(event.target.value)} />
      <button className="toggle" aria-pressed={p.dueOnly} onClick={p.onDueOnly}>Due now{p.pressing > 0 && <b>{p.pressing}</b>}</button>
      <span className="spacer" />
      <button onClick={p.onUndo} disabled={!p.canUndo}>Undo</button>
      <button onClick={p.onShare} disabled={!p.hasTasks}>Share</button>
      <button onClick={p.onBoards}>Boards</button>
      <button onClick={p.onClearDone} disabled={!p.hasDone}>Clear done</button>
      <button className="keys" aria-label="Keyboard shortcuts" onClick={p.onHelp}>?</button>
    </div>
  );
}
