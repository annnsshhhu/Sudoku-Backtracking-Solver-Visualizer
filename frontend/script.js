"use strict";

/* ===========================================================
   1. Example puzzles (2 per difficulty, verified solvable)
   =========================================================== */
const PUZZLES = {
  easy: [
    { name: "Easy Puzzle 1", rows: [
      "53..7....", "6..195...", ".98....6.", "8...6...3", "4..8.3..1",
      "7...2...6", ".6....28.", "...419..5", "....8..79",
    ]},
    { name: "Easy Puzzle 2", rows: [
      "..3.2.6..", "9..3.5..1", "..18.64..", "..81.29..", "7.......8",
      "..67.82..", "..26.95..", "8..2.3..9", "..5.1.3..",
    ]},
  ],
  medium: [
    { name: "Medium Puzzle 1", rows: [
      "..53.....", "8......2.", ".7..1.5..", "4....53..", ".1..7...6",
      "..32...8.", ".6.5....9", "..4....3.", ".....97..",
    ]},
    { name: "Medium Puzzle 2", rows: [
      ".2.6.8...", "58...97..", "....4....", "37....5..", "6.......4",
      "..8....13", "....2....", "..98...36", "...3.6.9.",
    ]},
  ],
  hard: [
    { name: "Hard Puzzle 1", rows: [
      "800000000", "003600000", "070090200", "050007000", "000045700",
      "000100030", "001000068", "008500010", "090000400",
    ]},
    { name: "Hard Puzzle 2", rows: [
      "100007090", "030020008", "009600500", "005300900", "010080002",
      "600004000", "300000010", "040000007", "007000300",
    ]},
  ],
};

function rowsToBoard(rows) {
  return rows.map(line =>
    line.split("").map(ch => (ch === "." || ch === "0" ? 0 : parseInt(ch, 10)))
  );
}

/* ===========================================================
   2. Application state
   =========================================================== */
const state = {
  board: emptyBoard(),          // what's currently shown / editable
  originalBoard: emptyBoard(),  // snapshot taken the moment Solve starts
  mode: "editing",              // "editing" | "solving" | "finished"
  selected: null,                // {row, col} of the selected cell (custom entry)
  speed: "medium",
  stats: { steps: 0, attempts: 0, backtracks: 0 },
  startTime: 0,
  stepSource: null,              // generator or array-iterator currently driving the animation
  timeoutHandle: null,
  lastEventType: null,
};

function emptyBoard() {
  return Array.from({ length: 9 }, () => Array(9).fill(0));
}
function cloneBoard(b) {
  return b.map(row => row.slice());
}

/* ===========================================================
   3. DOM references
   =========================================================== */
const el = {
  board: document.getElementById("board"),
  tabs: document.querySelectorAll(".tab"),
  tabExample: document.getElementById("tab-example"),
  tabCustom: document.getElementById("tab-custom"),
  difficultySelect: document.getElementById("difficultySelect"),
  puzzleSelect: document.getElementById("puzzleSelect"),
  loadExampleBtn: document.getElementById("loadExampleBtn"),
  clearBoardBtn: document.getElementById("clearBoardBtn"),
  validateBtn: document.getElementById("validateBtn"),
  validationMsg: document.getElementById("validationMsg"),
  solveBtn: document.getElementById("solveBtn"),
  stopBtn: document.getElementById("stopBtn"),
  resetBtn: document.getElementById("resetBtn"),
  speedButtons: document.getElementById("speedButtons"),
  statusPill: document.getElementById("statusPill"),
  engineDot: document.getElementById("engineDot"),
  engineLabel: document.getElementById("engineLabel"),
  stateAlgorithm: document.getElementById("stateAlgorithm"),
  stateCell: document.getElementById("stateCell"),
  stateAction: document.getElementById("stateAction"),
  statSteps: document.getElementById("statSteps"),
  statAttempts: document.getElementById("statAttempts"),
  statBacktracks: document.getElementById("statBacktracks"),
  statFilled: document.getElementById("statFilled"),
  statTime: document.getElementById("statTime"),
  console: document.getElementById("console"),
  clearConsoleBtn: document.getElementById("clearConsoleBtn"),
};

/* ===========================================================
   4. Board rendering
   =========================================================== */
function buildBoardDom() {
  el.board.innerHTML = "";
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.dataset.row = r;
      cell.dataset.col = c;
      cell.addEventListener("click", onCellClick);
      el.board.appendChild(cell);
    }
  }
}

function renderBoard(highlight) {
  const cells = el.board.children;
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const cell = cells[r * 9 + c];
      const val = state.board[r][c];
      const isGiven = state.originalBoard[r][c] !== 0;

      cell.textContent = val === 0 ? "" : String(val);
      cell.className = "cell";
      if (isGiven) cell.classList.add("given");
      else if (val !== 0) cell.classList.add("algo");

      if (state.selected && state.selected.row === r && state.selected.col === c) {
        cell.classList.add("selected");
      }
    }
  }

  if (highlight) {
    const { row, col, kind } = highlight;
    if (row >= 0 && col >= 0) {
      const cell = cells[row * 9 + col];
      cell.classList.add(kind);
      if (kind === "trying" || kind === "backtrack") {
        // show the transient number even if it's not committed to the board
        if (highlight.num) cell.textContent = String(highlight.num);
      }
    }
  }
}

/* ===========================================================
   5. Tabs (Load Example / Enter Your Own)
   =========================================================== */
el.tabs.forEach(tab => {
  tab.addEventListener("click", () => {
    el.tabs.forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    const which = tab.dataset.tab;
    el.tabExample.classList.toggle("hidden", which !== "example");
    el.tabCustom.classList.toggle("hidden", which !== "custom");
  });
});

function populatePuzzleSelect() {
  const diff = el.difficultySelect.value;
  el.puzzleSelect.innerHTML = "";
  PUZZLES[diff].forEach((p, i) => {
    const opt = document.createElement("option");
    opt.value = i;
    opt.textContent = p.name;
    el.puzzleSelect.appendChild(opt);
  });
}
el.difficultySelect.addEventListener("change", populatePuzzleSelect);

el.loadExampleBtn.addEventListener("click", () => {
  stopSolving();
  const diff = el.difficultySelect.value;
  const idx = parseInt(el.puzzleSelect.value, 10);
  const puzzle = PUZZLES[diff][idx];
  const board = rowsToBoard(puzzle.rows);
  state.board = cloneBoard(board);
  state.originalBoard = cloneBoard(board);
  state.selected = null;
  setMode("editing");
  clearConsole();
  logSys(`Loaded ${puzzle.name} (${diff}).`);
  resetStatsPanel();
  hideValidation();
  renderBoard();
});

/* ===========================================================
   6. Manual entry
   =========================================================== */
function onCellClick(e) {
  if (state.mode !== "editing") return;
  const r = parseInt(e.currentTarget.dataset.row, 10);
  const c = parseInt(e.currentTarget.dataset.col, 10);
  if (state.originalBoard[r][c] !== 0 && !isCustomTabActive()) return;
  state.selected = { row: r, col: c };
  renderBoard();
}

function isCustomTabActive() {
  return !el.tabCustom.classList.contains("hidden");
}

document.addEventListener("keydown", e => {
  if (state.mode !== "editing" || !state.selected || !isCustomTabActive()) return;
  const { row, col } = state.selected;
  if (e.key >= "1" && e.key <= "9") {
    state.board[row][col] = parseInt(e.key, 10);
    renderBoard();
  } else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") {
    state.board[row][col] = 0;
    renderBoard();
  }
});

el.clearBoardBtn.addEventListener("click", () => {
  stopSolving();
  state.board = emptyBoard();
  state.originalBoard = emptyBoard();
  state.selected = null;
  setMode("editing");
  hideValidation();
  clearConsole();
  resetStatsPanel();
  renderBoard();
});

/* ===========================================================
   7. Validation
   =========================================================== */
function validateBoard(board) {
  const conflicts = [];

  for (let r = 0; r < 9; r++) {
    const seen = {};
    for (let c = 0; c < 9; c++) {
      const v = board[r][c];
      if (v === 0) continue;
      if (seen[v] !== undefined) conflicts.push(`${v} appears twice in Row ${r + 1}.`);
      seen[v] = c;
    }
  }

  for (let c = 0; c < 9; c++) {
    const seen = {};
    for (let r = 0; r < 9; r++) {
      const v = board[r][c];
      if (v === 0) continue;
      if (seen[v] !== undefined) conflicts.push(`${v} appears twice in Column ${c + 1}.`);
      seen[v] = r;
    }
  }

  for (let br = 0; br < 3; br++) {
    for (let bc = 0; bc < 3; bc++) {
      const seen = {};
      for (let r = br * 3; r < br * 3 + 3; r++) {
        for (let c = bc * 3; c < bc * 3 + 3; c++) {
          const v = board[r][c];
          if (v === 0) continue;
          if (seen[v] !== undefined) conflicts.push(`${v} appears twice in Box ${br * 3 + bc + 1}.`);
          seen[v] = true;
        }
      }
    }
  }

  return conflicts;
}

function showValidation(conflicts) {
  el.validationMsg.classList.remove("hidden");
  if (conflicts.length === 0) {
    el.validationMsg.classList.add("ok");
    el.validationMsg.textContent = "Valid Sudoku: no conflicts found.";
  } else {
    el.validationMsg.classList.remove("ok");
    el.validationMsg.textContent = "Invalid Sudoku:\n" + conflicts.join("\n");
  }
}
function hideValidation() {
  el.validationMsg.classList.add("hidden");
}

el.validateBtn.addEventListener("click", () => {
  const conflicts = validateBoard(state.board);
  showValidation(conflicts);
});

/* ===========================================================
   8. Recursive backtracking algorithm (generator-based so each
      individual decision can be paused and animated)
   =========================================================== */
function isSafe(board, row, col, num) {
  for (let c = 0; c < 9; c++) if (board[row][c] === num) return false;
  for (let r = 0; r < 9; r++) if (board[r][col] === num) return false;
  const br = Math.floor(row / 3) * 3;
  const bc = Math.floor(col / 3) * 3;
  for (let r = br; r < br + 3; r++)
    for (let c = bc; c < bc + 3; c++)
      if (board[r][c] === num) return false;
  return true;
}

function nextCell(row, col) {
  col++;
  if (col === 9) { col = 0; row++; }
  return row < 9 ? [row, col] : null;
}

function* solveFrom(board, row, col) {
  if (board[row][col] !== 0) {
    const nxt = nextCell(row, col);
    if (!nxt) { yield { type: "solved", row: -1, col: -1, num: 0 }; return true; }
    return yield* solveFrom(board, nxt[0], nxt[1]);
  }

  for (let num = 1; num <= 9; num++) {
    yield { type: "try", row, col, num };

    if (isSafe(board, row, col, num)) {
      board[row][col] = num;
      yield { type: "place", row, col, num };

      const nxt = nextCell(row, col);
      let success;
      if (!nxt) {
        success = true;
        yield { type: "solved", row: -1, col: -1, num: 0 };
      } else {
        success = yield* solveFrom(board, nxt[0], nxt[1]);
      }

      if (success) return true;

      board[row][col] = 0;
      yield { type: "backtrack", row, col, num };
    } else {
      yield { type: "invalid", row, col, num };
    }
  }
  return false;
}

function* solveGenerator(board) {
  const ok = yield* solveFrom(board, 0, 0);
  if (!ok) yield { type: "failed", row: -1, col: -1, num: 0 };
  return ok;
}

/* ===========================================================
   9. Animation driver
   =========================================================== */
const SPEEDS = {
  slow:     { delay: 220, batch: 1 },
  medium:   { delay: 45,  batch: 1 },
  fast:     { delay: 6,   batch: 25 },
  veryfast: { delay: 0,   batch: 4000 },
};

el.speedButtons.addEventListener("click", e => {
  const btn = e.target.closest(".speed-btn");
  if (!btn) return;
  document.querySelectorAll(".speed-btn").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
  state.speed = btn.dataset.speed;
});

el.solveBtn.addEventListener("click", () => {
  const conflicts = validateBoard(state.board);
  if (conflicts.length > 0) {
    showValidation(conflicts);
    return;
  }
  hideValidation();

  // The board as it stands right now becomes the "original" puzzle;
  // the solver works on a separate copy so we can always Reset back.
  state.originalBoard = cloneBoard(state.board);
  const working = cloneBoard(state.board);

  state.stepSource = solveGenerator(working);
  state.workingBoardRef = working;
  startSolvingUI();
});

function startSolvingUI() {
  setMode("solving");
  state.stats = { steps: 0, attempts: 0, backtracks: 0 };
  state.lastEventType = null;
  state.startTime = performance.now();
  clearConsole();
  logSys("Solve started: scanning row by row, left to right.");
  runLoop();
}

function runLoop() {
  if (state.mode !== "solving") return;
  const cfg = SPEEDS[state.speed];
  let lastEvent = null;
  let doneFlag = false;

  for (let i = 0; i < cfg.batch; i++) {
    const { value, done } = state.stepSource.next();
    if (done) { doneFlag = true; break; }

    state.stats.steps++;
    if (value.type === "try") state.stats.attempts++;
    if (value.type === "backtrack") state.stats.backtracks++;
    state.lastEventType = value.type;
    lastEvent = value;

    // At slow/medium speed (batch === 1) every decision is logged.
    // At higher speeds only the meaningful outcomes are logged, to
    // keep the console readable and avoid flooding the DOM.
    if (cfg.batch === 1) {
      logEvent(value);
    } else if ((value.type === "place" || value.type === "backtrack") && cfg.batch <= 25) {
      logEvent(value);
    } else if (value.type === "solved" || value.type === "failed") {
      logEvent(value);
    }
  }

  state.board = state.workingBoardRef;
  renderBoard(eventToHighlight(lastEvent));
  updateStatsPanel(lastEvent);

  if (doneFlag) {
    finishSolve();
    return;
  }
  state.timeoutHandle = setTimeout(runLoop, cfg.delay);
}

function eventToHighlight(ev) {
  if (!ev || ev.row < 0 || ev.col < 0) return null;
  switch (ev.type) {
    case "try": return { row: ev.row, col: ev.col, kind: "trying", num: ev.num };
    case "invalid": return { row: ev.row, col: ev.col, kind: "backtrack", num: ev.num };
    case "place": return { row: ev.row, col: ev.col, kind: "current" };
    case "backtrack": return { row: ev.row, col: ev.col, kind: "backtrack", num: ev.num };
    default: return null;
  }
}

function logEvent(ev) {
  const pos = `Row ${ev.row + 1}, Col ${ev.col + 1}`;
  switch (ev.type) {
    case "try": logLine(`Trying ${ev.num} at ${pos}`, "sys"); break;
    case "invalid": logLine(`${ev.num} cannot be placed at ${pos}`, "sys"); break;
    case "place": logLine(`${ev.num} placed at ${pos}`, "place"); break;
    case "backtrack": logLine(`Dead end — removing ${ev.num} from ${pos}`, "backtrack"); break;
    case "solved": logLine("Solved! Every cell filled.", "solved"); break;
    case "failed": logLine("No solution exists for this puzzle.", "backtrack"); break;
  }
}

function updateStatsPanel(ev) {
  el.statSteps.textContent = state.stats.steps.toLocaleString();
  el.statAttempts.textContent = state.stats.attempts.toLocaleString();
  el.statBacktracks.textContent = state.stats.backtracks.toLocaleString();

  let filled = 0;
  for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) if (state.board[r][c] !== 0) filled++;
  el.statFilled.textContent = filled;

  el.statTime.textContent = ((performance.now() - state.startTime) / 1000).toFixed(1) + "s";

  if (ev && ev.row >= 0) {
    el.stateCell.textContent = `Row ${ev.row + 1}, Col ${ev.col + 1}`;
  }
  if (ev) {
    switch (ev.type) {
      case "try": el.stateAction.textContent = `Trying ${ev.num}`; break;
      case "invalid": el.stateAction.textContent = `${ev.num} invalid here`; break;
      case "place": el.stateAction.textContent = `Placed ${ev.num}`; break;
      case "backtrack": el.stateAction.textContent = `Backtracking (removed ${ev.num})`; break;
      case "solved": el.stateAction.textContent = "Solved"; break;
      case "failed": el.stateAction.textContent = "No solution"; break;
    }
  }
  el.stateAlgorithm.textContent = state.mode === "solving" ? "Backtracking" : (state.mode === "finished" ? "Finished" : "Idle");
}

function finishSolve() {
  clearTimeout(state.timeoutHandle);
  const solved = state.lastEventType === "solved";
  setMode("finished");
  el.statusPill.textContent = solved ? "Status: Solved" : "Status: No solution";
  el.stateAction.textContent = solved ? "Solved" : "No solution found";
  el.engineLabel.textContent = "engine: idle";
  el.engineDot.classList.remove("running");
  renderBoard();
}

el.stopBtn.addEventListener("click", stopSolving);
function stopSolving() {
  if (state.mode !== "solving") return;
  clearTimeout(state.timeoutHandle);
  state.stepSource = null;
  setMode("finished");
  logSys("Stopped by user. Board reflects the current partial search.");
  el.statusPill.textContent = "Status: Stopped";
  el.engineLabel.textContent = "engine: idle";
  el.engineDot.classList.remove("running");
}

el.resetBtn.addEventListener("click", () => {
  clearTimeout(state.timeoutHandle);
  state.stepSource = null;
  state.board = cloneBoard(state.originalBoard);
  state.selected = null;
  setMode("editing");
  hideValidation();
  resetStatsPanel();
  logSys("Reset to the puzzle's original state.");
  renderBoard();
});

function setMode(mode) {
  state.mode = mode;
  el.solveBtn.disabled = mode !== "editing";
  el.stopBtn.disabled = mode !== "solving";
  el.clearBoardBtn.disabled = mode !== "editing";
  el.validateBtn.disabled = mode === "solving";
  el.difficultySelect.disabled = mode !== "editing";
  el.puzzleSelect.disabled = mode !== "editing";
  el.loadExampleBtn.disabled = mode !== "editing";

  if (mode === "solving") {
    el.statusPill.textContent = "Status: Solving…";
    el.engineLabel.textContent = "engine: running";
    el.engineDot.classList.add("running");
  } else if (mode === "editing") {
    el.statusPill.textContent = "Status: Idle";
    el.engineLabel.textContent = "engine: idle";
    el.engineDot.classList.remove("running");
  }
  el.stateAlgorithm.textContent = mode === "solving" ? "Backtracking" : (mode === "finished" ? "Finished" : "Idle");
}

function resetStatsPanel() {
  state.stats = { steps: 0, attempts: 0, backtracks: 0 };
  el.statSteps.textContent = "0";
  el.statAttempts.textContent = "0";
  el.statBacktracks.textContent = "0";
  el.statFilled.textContent = "0";
  el.statTime.textContent = "0.0s";
  el.stateCell.textContent = "—";
  el.stateAction.textContent = "Waiting to start";
}

/* ===========================================================
   10. Console log panel
   =========================================================== */
const MAX_LOG_LINES = 300;
function logLine(text, cls) {
  const line = document.createElement("div");
  line.className = "line " + (cls || "");
  line.textContent = text;
  el.console.appendChild(line);
  while (el.console.children.length > MAX_LOG_LINES) {
    el.console.removeChild(el.console.firstChild);
  }
  el.console.scrollTop = el.console.scrollHeight;
}
function logSys(text) { logLine(text, "sys"); }
function clearConsole() { el.console.innerHTML = ""; }
el.clearConsoleBtn.addEventListener("click", clearConsole);

/* ===========================================================
   11. Init
   =========================================================== */
function init() {
  buildBoardDom();
  populatePuzzleSelect();
  const first = PUZZLES.easy[0];
  const board = rowsToBoard(first.rows);
  state.board = cloneBoard(board);
  state.originalBoard = cloneBoard(board);
  setMode("editing");
  renderBoard();
  logSys("Ready. Load an example or switch to Enter Your Own.");
}
init();
