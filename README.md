# Sudoku Backtracking Visualizer

An interactive Sudoku solver that visualizes a **recursive backtracking
algorithm** as it runs — cell by cell, guess by guess, backtrack by
backtrack — instead of just showing the finished solution.

Built entirely with **HTML, CSS, and JavaScript**. No backend, no
build step, no dependencies.

---

## Project Overview

You either load one of six built-in example puzzles (two each of Easy,
Medium, and Hard) or type in your own 9×9 puzzle. Click **Solve**, and
the app plays back the algorithm's exact decision-making process:
which cell it's looking at, which number it's trying, whether that
number is valid, and — when it hits a dead end — the moment it
backtracks and removes a previous guess. A console-style log and a
small stats panel track everything happening in real time.

This is intentionally a **plain, from-scratch backtracking solver** —
no constraint propagation, no MRV/heuristics, no puzzle generator. The
point of the project is to make the classic algorithm visible and
understandable, not to build the fastest possible solver.

---

## Features

- **Two ways to get a puzzle**: load an example (2 Easy / 2 Medium / 2
  Hard, all verified solvable) or type your own into the grid.
- **Live backtracking visualization**: current cell, the number being
  tried, successful placements, and backtracking are all shown with
  distinct, restrained visual states (see the legend on the board).
- **Four speed levels** (Slow / Medium / Fast / Very Fast), so you can
  watch every single decision or jump straight to the answer.
- **Stop / Reset**: stop mid-solve and inspect the partial board, or
  reset back to the puzzle's original state at any time.
- **Manual entry with validation**: type your own puzzle and check it
  for duplicate numbers in any row, column, or 3×3 box before solving.
- **Unsolvable-puzzle detection**: if a puzzle has no duplicate
  conflicts but genuinely has no solution, the solver exhausts every
  possibility and clearly reports "No solution" rather than hanging.
- **Live stats**: steps, attempts, backtracks, cells filled, and
  elapsed time, updated as the solver runs.
- **Trace console**: a scrolling, terminal-style log of what the
  algorithm is doing.

---

## Algorithm

Standard recursive backtracking, scanning the grid **left to right,
row by row**:

```text
Find the next cell (row-major order)

If the cell already has a number:
    move to the next cell

Otherwise:
    for num in 1..9:
        if placing num at this cell breaks no row/column/box rule:
            place num
            recurse into the next cell
            if that recursive call succeeds: return success
            otherwise: remove num (backtrack) and keep trying
    if no number 1-9 works here: return failure (caller backtracks)
```

`isSafe(row, col, num)` checks the row, column, and 3×3 box for a
conflict. `solveFrom(row, col)` is the recursive search described
above, implemented as a JavaScript generator function so every
individual decision can be paused, animated, and rendered one step at
a time. No heuristics (like choosing the most-constrained cell first)
are used on purpose — the whole point is to see the simple, exhaustive
version of the algorithm at work.

---

## Visualization

Every decision the algorithm makes is turned into an event:
`try`, `invalid`, `place`, `backtrack`, `solved`, or `failed`. The
frontend plays these events back one at a time (or in small batches
at higher speeds):

| State | Meaning |
|---|---|
| **Original** (bold, off-white) | A number that was present before solving started |
| **Algorithm** (cyan) | A number placed by the solver |
| **Current** (cyan outline) | The cell currently being examined or just filled |
| **Backtracking** (coral outline) | A number just rejected, or a placed number just removed |

Speed controls change the delay between animation steps (and, at the
higher speeds, how many steps are processed per animation frame so
very large searches — like the hardest example puzzle, which needs
hundreds of thousands of individual tries — still finish in a
reasonable amount of time).

---

## Technologies

```text
HTML       — page structure (frontend/index.html)
CSS        — layout and visual states (frontend/style.css)
JavaScript — board rendering, input handling, validation, the
             backtracking algorithm itself, and the animation
             driver (frontend/script.js)
```

---

## How to Run

No build step, no server required.

```bash
cd frontend
# open index.html directly in a browser, or serve it locally:
python3 -m http.server 8000
# then visit http://localhost:8000
```

---

## Project Structure

```text
SudokuVisualizer/
│
├── frontend/
│   ├── index.html       # page structure
│   ├── style.css        # visual states, layout, theme
│   └── script.js         # example puzzles, board rendering, validation,
│                          # the backtracking algorithm, and the animation driver
│
└── README.md
```

---

## Future Improvements

- A puzzle generator (currently puzzles are a fixed, hand-picked set)
- An optional constraint-propagation ("naked singles") pass, toggled
  on/off, to compare plain backtracking against a smarter solver
- Side-by-side algorithm comparison (plain backtracking vs. MRV
  heuristic) on the same puzzle
- Local storage of custom-entered puzzles between sessions
