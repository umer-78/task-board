# Task Board

[![CI](https://github.com/umer-78/task-board/actions/workflows/ci.yml/badge.svg)](https://github.com/umer-78/task-board/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-18-61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Tests](https://img.shields.io/badge/tests-69-brightgreen)
![License](https://img.shields.io/badge/license-MIT-green)

**Live:** https://umer-78.github.io/task-board/

A kanban board in React and TypeScript. Write a task in one line, move it with a mouse,
**a finger or the keyboard**, time your focus on it, and send the whole board to someone in
a link. Everything stays in your browser and nobody asks you to sign in.

![Screenshot](docs/screenshot.png)
![On a phone, with a focus session running, and in the dark theme](docs/phone-and-dark.jpg)

## Try this first

1. Type `Pay the plumber monday 3pm !high ~30m #home`. The day, priority, estimate and tag
   appear as you type, and the card gets them.
2. Drag a card between columns, or hold one with your finger on a phone. The model beside the
   title moves with it.
3. Press the timer on a card. Twenty-five minutes later the time is on the card.
4. Press **Share** and open the link in another browser.

## Features

- **One-line entry** that understands today, friday, next week, in 3 days, 5 jan, 3pm, `!high`,
  `~30m` and `#tags`, and leaves "quoted words" alone
- **Drag that works on a touch screen.** HTML's own drag and drop never fires for a finger, so
  this uses pointer events: hold to lift, a line shows where the card will land, and the page
  scrolls when you reach its edge. A swipe still scrolls as usual
- **Everything from the keyboard**, order within a column included; press `?` for the list
- **Undo and redo** for every change, deletes and cleared columns too
- **Focus sessions**: 25 minutes on one card, surviving a reload, with the time logged on it
- **A limit on Doing**, the rule that makes a kanban board more than three lists
- **Due dates** that say "tomorrow" or "Late: 3 days ago", and a **Due now** view
- **How it is going**: cards finished per day, how long one usually takes from start to finish,
  and how much estimated work is left, all worked out from the cards
- **Share in a link**: the board is compressed into the part of the address after `#`, which
  browsers never send to a server. Opening one asks before it replaces yours
- Three example boards to start from, JSON export and import, filter by text or tag
- **A 3D model of the board** (three.js) beside the title: the same three lanes with the same
  number of cards. Move a task and its card lifts out of one lane and lands in the other. It
  loads as its own chunk after the page has painted (142 kB gzipped), holds still for reduced
  motion, and is simply absent without WebGL
- Light and dark theme; cards glide to their new place with [Motion](https://motion.dev)
- Tells you plainly when the browser refuses to save (private mode, full quota)

## Limits

- **One browser.** The board lives in this browser's storage. Your phone and your laptop keep
  separate boards, and clearing the browser's data deletes them. **Boards → Export** saves a
  file, which is the backup.
- **A shared link is a copy.** It holds the board as it was when you pressed Share. Later
  changes don't reach the other person, and two people can't edit one board together.
- **Anyone with the link can read the board**, notes included, because all of it is in the
  address.

## Keyboard

| Key | Action |
|---|---|
| `N` | write a new task |
| `/` | filter the board |
| `↑` `↓` | go from card to card |
| `←` `→` | move the focused card between columns |
| `Shift` + `↑` `↓` | move it up or down its column |
| `Enter` | edit it, `Escape` to cancel |
| `F` | focus on it for 25 minutes |
| `Delete` / `Backspace` | delete it |
| `Ctrl` or `⌘` + `Z` | undo, with `Shift` to redo |
| `?` | show this list |

## How it is put together

```
src/lib/types.ts       the shape of a board
src/lib/board.ts       every rule as a pure function: create, update, move, reorder, filter, stats
src/lib/quickAdd.ts    one line of text to a task
src/lib/dates.ts       due dates as people say them
src/lib/history.ts     undo and redo
src/lib/insights.ts    what the dates on the cards say about the work
src/lib/share.ts       a board in a link, and back
src/lib/storage.ts     load, save, export, import, with every access guarded
src/lib/use*.ts        the board and its undo, the focus session, the shortcuts, dragging
src/lib/boardScene.ts  the 3D model that follows the board's counts
src/components/        one file per part: Columns, TaskCard, QuickAdd, Toolbar, Dialogs, …
src/App.tsx            puts the parts together
```

State lives in one object and every change goes through a **pure function**
(`createTask`, `moveTask`, `nudge`, …), so the rules are tested without rendering
anything. Each piece of behaviour that needs React is a hook of its own, and `App.tsx`
only connects them.

Two details worth pointing at:

- `completedAt` is derived from the column, never set by hand, so moving a card
  out of *Done* clears it and a report cannot read a stale completion date.
- `storage.ts` validates every task it loads. A corrupted or hand-edited
  `localStorage` value gives you an empty board, not a white screen. Boards saved by
  earlier versions open with the newer fields filled in.

## Develop

Requires **Node.js 22 LTS**.

```bash
git clone https://github.com/umer-78/task-board.git
cd task-board
nvm use
npm ci
npm run dev        # http://localhost:5173
npm test           # 69 tests (vitest + Testing Library)
npm run coverage   # the same, with a floor of 90% of lines
npm run typecheck
npm run build      # static site in dist/
```

| Tests | What they check |
|---|---|
| `board.test.ts`, `order.test.ts` | ordering, moving, start and finish dates, filtering, stats; saving and loading, corrupted and older data included |
| `quickAdd.test.ts` | what the one-line entry understands, and what it must leave alone; due dates in words |
| `history.test.ts`, `insights.test.ts`, `share.test.ts` | undo and redo, the figures under the board, a board's trip through a link |
| `App.test.tsx` | adding, moving, deleting and bringing back, the limit, a focus session, opening a shared board |
| `using.test.tsx` | editing, every shortcut, dragging with a mouse and a finger, boards in and out as files, a closed clipboard, full storage |

## Deployment

Pushing to `main` runs the tests and publishes `dist/` to GitHub Pages
(`.github/workflows/deploy.yml`). `vite.config.ts` sets the `/task-board/` base
path for the build only, so local development still serves from `/`.

## Credits

Barlow by the Barlow Project Authors (SIL Open Font License, `src/fonts`). Blur Fade, Number
Ticker and Shimmer Button are adapted from Magic UI (MIT).

## License

[MIT](LICENSE)
