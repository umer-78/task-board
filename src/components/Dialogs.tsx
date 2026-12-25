import { useRef, type ReactNode, type RefObject } from 'react';
import { exportJson, importJson } from '../lib/storage';
import { fromTemplate, TEMPLATES } from '../lib/templates';
import type { BoardState } from '../lib/types';
import { SHORTCUTS } from '../lib/useShortcuts';

type Ref = RefObject<HTMLDialogElement>;

/** A dialog that also closes on a click outside it. */
function Dialog({ of, titleId, children }: { of: Ref; titleId: string; children: ReactNode }) {
  return (
    <dialog ref={of} aria-labelledby={titleId} onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <form method="dialog">{children}</form>
    </dialog>
  );
}

export function HelpDialog({ of }: { of: Ref }) {
  return (
    <Dialog of={of} titleId="help-title">
      <h2 id="help-title">Keyboard shortcuts</h2>
      <dl className="shortcuts">
        {SHORTCUTS.map(([keys, what]) => <div key={keys}><dt>{keys.split(' ').map((k) => <kbd key={k}>{k}</kbd>)}</dt><dd>{what}</dd></div>)}
      </dl>
      <button className="primary">Close</button>
    </Dialog>
  );
}

function download(state: BoardState) {
  const url = URL.createObjectURL(new Blob([exportJson(state)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'task-board.json';
  link.click();
  URL.revokeObjectURL(url);
}

interface BoardsProps { of: Ref; state: BoardState; onReplace: (board: BoardState, text: string) => void; onProblem: (text: string) => void }

/** Start from a template or empty, and move a board in or out as a file. */
export function BoardsDialog({ of, state, onReplace, onProblem }: BoardsProps) {
  const file = useRef<HTMLInputElement>(null);
  const read = async (input: HTMLInputElement) => {
    const chosen = input.files?.[0];
    if (!chosen) return;
    try {
      onReplace(importJson(await chosen.text()), 'Opened the board from the file.');
    } catch (error) {
      onProblem(error instanceof Error ? error.message : 'That file could not be read.');
    }
    of.current?.close();
    input.value = '';
  };
  return (
    <>
      <Dialog of={of} titleId="boards-title">
        <h2 id="boards-title">Start another board</h2>
        <p>It replaces the one on screen. Undo brings that back; Export keeps it for good.</p>
        <div className="templates">
          {TEMPLATES.map((template) => (
            <button key={template.id} onClick={() => onReplace(fromTemplate(template), `Started "${template.name}".`)}><b>{template.name}</b><span>{template.about}</span></button>
          ))}
          <button onClick={() => onReplace({ ...state, tasks: [] }, 'Started an empty board.')}><b>Empty board</b><span>Your own list from the first card</span></button>
        </div>
        <div className="row">
          <button type="button" disabled={!state.tasks.length} onClick={() => download(state)}>Export</button>
          <button type="button" onClick={() => file.current?.click()}>Import</button>
          <button className="primary">Close</button>
        </div>
      </Dialog>
      <input ref={file} type="file" accept="application/json" hidden aria-label="Import a board file" onChange={(event) => { void read(event.currentTarget); }} />
    </>
  );
}
