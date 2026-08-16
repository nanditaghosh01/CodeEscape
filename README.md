# 🧩 Code Escape — Think. Code. Escape.

**Copyright © 2026 Nandita Ghosh. All Rights Reserved.**

An interactive, story-driven browser game that teaches core computer-science
concepts through an escape-room narrative. You are a developer trapped in a
locked-down digital laboratory — the only way out is to prove you understand
the system, one room at a time.

## Concept

No quizzes disguised as a game. Every room turns its concept into something
you *do*: you wire a live logic gate instead of answering "what is AND?", you
tune a loop counter and watch a robot walk (or crash), you push and pop a
real visual stack, and you set two algorithms loose on the same array to see
they don't behave the same way.

## Features

- **300 rooms** — 50 Easy, 100 Medium, 150 Hard — plus the System Core boss
  finale. Rooms are generated from 8 reusable challenge engines (Variable
  Chamber, Logic Circuit, Loop Corridor, Array Vault, Function Console,
  Debug Terminal, Token Stack, Algorithm Arena), each scaled per difficulty
  tier (bigger numbers, longer arrays, more gate types, larger sort arrays,
  harder bug bank) — see "How rooms scale" below.
- **Tiered, paginated mission map** — Easy / Medium / Hard / Core tabs, 24
  rooms per page, so the browser only ever renders one page's worth of
  cards instead of all 300 at once. A tier unlocks once the previous tier
  is fully cleared; within a tier, rooms unlock in order.
- **Progression system** — XP, levels, coins, lives, daily streak, best combo.
- **Achievements** (7) for milestones like first escape, 10 Debug Terminal
  clears, 10 Logic Circuit clears, and defeating the Core.
- **Leaderboard** (Global/Weekly/Monthly tabs, local mock data + your score).
- **Hint system** — optional, costs coins, never blocks progress.
- **Synthesized sound effects** via the Web Audio API (no external audio
  files, nothing autoplays without a click) with a Sound/Music toggle.
- **Boss finale** — a rapid-fire mixed-concept gauntlet with a visible health
  bar and a cinematic escape ending + final score screen.
- **Back navigation** — every screen has a working back button backed by a
  real history stack.
- **Progress saved to `localStorage`** — survives a page refresh.
- Fully responsive, keyboard-focusable, and respects
  `prefers-reduced-motion`.

## How rooms scale

Rather than hand-authoring 300 unique screens, `js/levels.js` defines 8
challenge *engines* and a `TIER_PARAMS` table that scales each engine's
inputs per difficulty:

| | Easy | Medium | Hard |
|---|---|---|---|
| Number range | 2–12 | 5–35 | 10–75 |
| Array length | 4 | 5 | 7 |
| Loop grid | 5 cells | 6 cells | 8 cells |
| Sort array | 4 items | 6 items | 8 items |
| Logic gates | AND, OR | + XOR | + NAND |
| Stack depth | 3 | 4 | 5 |

The room roster cycles through the 8 engines (50/100/150 times per tier),
so every room is a real, freshly-generated challenge — not a copy of the
last one — while the codebase itself stays small and easy to extend. Adding
a 9th engine or a 4th tier is a small, local change, not 100 new files.

## How it works

Every room is generated fresh by its engine (random numbers, shuffled
options, tier-appropriate bug/story variants), so replaying a room doesn't
show the exact same question twice. Answering correctly grants XP and coins
and marks the room complete; running out of lives triggers a "System
Failure" screen with a retry. The System Core boss stitches together a
random subset of questions from every concept the player has already
learned.

## Technology

- **HTML / CSS / vanilla JavaScript (ES modules)** — no build step, no
  framework, no external runtime dependencies. Open `index.html` and play.
- State lives in a single module (`js/state.js`) and persists to
  `localStorage`; UI is a small hand-rolled router/renderer
  (`js/ui.js`) so the whole game is inspectable in a few files.

## Folder structure

```text
CodeEscape/
├── index.html
├── README.md
├── css/
│   └── style.css        # design system + all screen styles
└── js/
    ├── main.js           # boot: starts background + first screen
    ├── state.js          # player state, XP/level math, persistence
    ├── levels.js          # room definitions + challenge generators
    ├── ui.js              # screen rendering, navigation, game logic
    ├── audio.js           # synthesized SFX (Web Audio API)
    ├── background.js      # ambient circuit-grid/particle canvas
    ├── domutil.js         # small DOM + code-highlighting helpers
    └── toast.js           # toast notifications
```

## Running it

No install, no server required:

1. Open `index.html` directly in a modern browser, **or**
2. Serve the folder locally for the cleanest experience, e.g.:
   ```bash
   npx serve .
   # or
   python3 -m http.server 8000
   ```
3. Visit the page and click **Start Escape**.

## How to play

1. **Enter the Lab** — choose a room from the mission map.
2. **Solve the challenge** — read, toggle, drag, or click your way to an
   answer. Use a hint if you're stuck (costs 25 coins).
3. **Earn XP and coins** — correct answers reward both and build your combo
   streak.
4. **Unlock the next room** — clearing a room unlocks the one after it.
4. **Defeat the System Core** — the final boss mixes every concept you've
   learned. Beat it to escape the lab.

## Limitations

- Leaderboard data is local/mock for this version — no backend, so it isn't
  shared between players or devices.
- The Algorithm Arena visually animates Bubble, Selection, and Insertion
  Sort with real comparison/swap counts; Merge and Quick Sort are noted as
  a future addition rather than implemented, to keep the visualization
  simple to follow.
- Sound is synthesized (no music/SFX asset files) — good for a dependency
  -free build, simpler than produced audio.

## Future improvements

- Server-backed leaderboard and cross-device save.
- A real sandboxed in-browser code editor for the coding challenges
  (`RUN CODE` → real output).
- More subjects as separate game worlds (DBMS, Operating Systems,
  Networks, AI/ML, Mathematics, Electronics — see project brief).
- Merge Sort / Quick Sort visualizations in the Algorithm Arena.

## Author

**Nandita Ghosh**
GitHub: [github.com/nanditaghosh01](https://github.com/nanditaghosh01)
LinkedIn: [linkedin.com/in/nandita-ghosh-828a96327](https://www.linkedin.com/in/nandita-ghosh-828a96327/)

**© 2026 Nandita Ghosh. All Rights Reserved.**
