// Emberwick game flow: level setup, stepping, tools that change the route,
// penalties for wrong turns, scoring, and the demo scenes for screenshots.

import { levelConfig } from './levels.js';
import { generateMaze, gateOnEdge, isDeadEnd, lockedGateEdges } from './maze-generator.js';
import { DIRECTIONS, findPath, neighboursOf } from './pathfinding.js';
import { drawWorld } from './render-world.js';
import { drawMinimap } from './minimap.js';
import { attachControls } from './player-controller.js';
import { sounds } from './audio-synth.js';
import {
  finishOverlayHtml, grabHud, hideOverlay, refreshHud, showOverlay, showToast, startOverlayHtml,
} from './hud.js';

const mazeCanvas = document.getElementById('maze-canvas');
const minimapCanvas = document.getElementById('minimap-canvas');
const hud = grabHud();
const params = new URLSearchParams(window.location.search);
const demoMode = params.get('demo');
const seedBase = demoMode
  ? Number(params.get('seed') || 777001)
  : Math.floor(Math.random() * 1000000000);

const state = {
  mode: 'start', // start | playing | paused | finished
  config: null,
  maze: null,
  player: { cell: 0, renderX: 0, renderY: 0, facing: DIRECTIONS[1], moving: false },
  explored: new Set(),
  visited: new Map(),
  deadEndsCharged: new Set(),
  elapsedSeconds: 0,
  penaltySeconds: 0,
  steps: 0,
  score: 0,
  scoreAtLevelStart: 0,
  keysHeld: 0,
  embersHeld: 1,
  hintsLeft: 2,
  lanternRadius: 2,
  jarTaken: false,
  hintPath: null,
  hintUntil: 0,
  shakeUntil: 0,
  flashUntil: 0,
  walkQueue: [],
  tween: null,
  portalCooldownCell: -1,
  levelNumber: 1,
};

function cellXY(index) {
  return { x: index % state.maze.cols, y: Math.floor(index / state.maze.cols) };
}

function revealAround(index) {
  // Lantern light spills a few corridors out from the keeper.
  const seen = new Set([index]);
  let frontier = [index];
  for (let depth = 0; depth < state.lanternRadius; depth++) {
    const next = [];
    for (const cell of frontier) {
      for (const step of neighboursOf(state.maze, cell)) {
        if (!seen.has(step.index)) {
          seen.add(step.index);
          next.push(step.index);
        }
      }
    }
    frontier = next;
  }
  for (const cell of seen) state.explored.add(cell);
}

function startLevel(levelNumber) {
  state.levelNumber = levelNumber;
  state.config = levelConfig(levelNumber);
  state.maze = generateMaze(state.config, seedBase + levelNumber * 7919);
  state.player.cell = state.maze.start;
  const start = cellXY(state.maze.start);
  state.player.renderX = start.x;
  state.player.renderY = start.y;
  state.player.facing = DIRECTIONS[1];
  state.player.moving = false;
  state.explored = new Set();
  state.visited = new Map([[state.maze.start, 1]]);
  state.deadEndsCharged = new Set();
  state.elapsedSeconds = 0;
  state.penaltySeconds = 0;
  state.steps = 0;
  state.scoreAtLevelStart = state.score;
  state.keysHeld = 0;
  state.embersHeld = 1;
  state.hintsLeft = 2;
  state.lanternRadius = 2;
  state.jarTaken = false;
  state.hintPath = null;
  state.walkQueue = [];
  state.tween = null;
  state.portalCooldownCell = -1;
  revealAround(state.maze.start);
  refreshHud(hud, state);
}

function collectAt(cell, silent) {
  const maze = state.maze;
  for (const key of maze.keys) {
    if (!key.taken && key.cell === cell) {
      key.taken = true;
      state.keysHeld += 1;
      state.score += 50;
      if (!silent) { sounds.key(); showToast(hud, '⚷ Brass key! A locked gate will open.'); }
    }
  }
  for (const gem of maze.gems) {
    if (!gem.taken && gem.cell === cell) {
      gem.taken = true;
      state.score += 150;
      if (!silent) { sounds.gem(); showToast(hud, '✦ Moon gem +150'); }
    }
  }
  for (const ember of maze.emberPickups) {
    if (!ember.taken && ember.cell === cell) {
      ember.taken = true;
      state.embersHeld += 1;
      state.score += 40;
      if (!silent) { sounds.ember(); showToast(hud, '◆ Ember charge — Space burns a hedge.'); }
    }
  }
  if (maze.lanternJar === cell && !state.jarTaken) {
    state.jarTaken = true;
    state.lanternRadius = 3;
    state.score += 100;
    revealAround(cell);
    if (!silent) { sounds.key(); showToast(hud, '✦ Firefly jar! Your lantern reaches further.'); }
  }
}

function arriveAt(cell, silent = false) {
  state.player.cell = cell;
  const pos = cellXY(cell);
  state.player.renderX = pos.x;
  state.player.renderY = pos.y;
  state.visited.set(cell, (state.visited.get(cell) || 0) + 1);
  revealAround(cell);
  collectAt(cell, silent);

  // Portal pads swap places — a sideways shortcut, if you dare.
  if (state.maze.portals.includes(cell) && state.portalCooldownCell !== cell) {
    const other = state.maze.portals.find((portal) => portal !== cell);
    state.portalCooldownCell = other;
    if (!silent) { sounds.portal(); showToast(hud, '◎ Portal! The garden folds sideways.'); }
    state.player.cell = other;
    const otherPos = cellXY(other);
    state.player.renderX = otherPos.x;
    state.player.renderY = otherPos.y;
    state.visited.set(other, (state.visited.get(other) || 0) + 1);
    revealAround(other);
    collectAt(other, silent);
    cell = other;
  } else if (!state.maze.portals.includes(cell)) {
    state.portalCooldownCell = -1;
  }

  // A wrong turn costs: first visit to a dead end adds time and docks score.
  if (isDeadEnd(state.maze, cell) && !state.deadEndsCharged.has(cell)) {
    const hasTreasure = state.maze.keys.some((k) => k.cell === cell)
      || state.maze.gems.some((g) => g.cell === cell)
      || state.maze.emberPickups.some((e) => e.cell === cell)
      || state.maze.lanternJar === cell;
    if (!hasTreasure) {
      state.deadEndsCharged.add(cell);
      state.penaltySeconds += 3;
      state.score = Math.max(state.scoreAtLevelStart, state.score - 25);
      if (!silent) {
        sounds.deadEnd();
        state.flashUntil = performance.now() + 260;
        showToast(hud, 'Dead end! +3s — breadcrumbs mark the way back.');
      }
    }
  }

  if (cell === state.maze.exit && state.mode === 'playing' && !silent) finishLevel(false);
  refreshHud(hud, state);
}

function tryStep(direction, silent = false) {
  if (state.mode !== 'playing' && !silent) return false;
  const from = state.player.cell;
  const pos = cellXY(from);
  state.player.facing = direction;
  const nx = pos.x + direction.dx;
  const ny = pos.y + direction.dy;
  if (nx < 0 || ny < 0 || nx >= state.maze.cols || ny >= state.maze.rows
      || (state.maze.walls[from] & direction.wall)) {
    if (!silent) {
      sounds.bump();
      state.shakeUntil = performance.now() + 220;
      state.walkQueue = [];
      showToast(hud, state.embersHeld > 0
        ? 'Hedge! Press Space to burn through ◆'
        : 'Hedge! No way through here.');
    }
    return false;
  }
  const target = ny * state.maze.cols + nx;
  const gate = gateOnEdge(state.maze, from, target);
  if (gate && !gate.open) {
    if (state.keysHeld > 0) {
      gate.open = true;
      state.keysHeld -= 1;
      state.score += 75;
      if (!silent) { sounds.gate(); showToast(hud, '⚷ Gate unlocked! +75'); }
    } else {
      if (!silent) {
        sounds.bump();
        state.shakeUntil = performance.now() + 220;
        state.walkQueue = [];
        showToast(hud, 'Locked gate ⚷ — find a brass key first.');
      }
      return false;
    }
  }
  state.steps += 1;
  if (silent) {
    arriveAt(target, true);
    return true;
  }
  sounds.step();
  state.tween = {
    fromX: state.player.renderX,
    fromY: state.player.renderY,
    toX: nx,
    toY: ny,
    target,
    startedAt: performance.now(),
    duration: 105,
  };
  state.player.moving = true;
  return true;
}

function stepToward(cell, silent = false) {
  const from = cellXY(state.player.cell);
  const to = cellXY(cell);
  const direction = DIRECTIONS.find((dir) => from.x + dir.dx === to.x && from.y + dir.dy === to.y);
  return direction ? tryStep(direction, silent) : false;
}

function burnHedge() {
  if (state.mode !== 'playing') return;
  const direction = state.player.facing;
  const pos = cellXY(state.player.cell);
  const nx = pos.x + direction.dx;
  const ny = pos.y + direction.dy;
  if (state.embersHeld <= 0) { showToast(hud, 'No ember charges left ◆'); return; }
  if (nx < 0 || ny < 0 || nx >= state.maze.cols || ny >= state.maze.rows) return;
  if (!(state.maze.walls[state.player.cell] & direction.wall)) {
    showToast(hud, 'Face a hedge to burn it ◆');
    return;
  }
  const target = ny * state.maze.cols + nx;
  state.maze.walls[state.player.cell] &= ~direction.wall;
  state.maze.walls[target] &= ~direction.opposite;
  state.embersHeld -= 1;
  state.penaltySeconds += 2;
  sounds.burn();
  showToast(hud, '◆ Hedge burned! A new shortcut (+2s).');
  revealAround(state.player.cell);
  refreshHud(hud, state);
}

function fireflyHint() {
  if (state.mode !== 'playing') return;
  if (state.hintsLeft <= 0) { showToast(hud, 'No firefly hints left ✦'); return; }
  // Route via a key first when a shut gate blocks the direct way.
  let path = findPath(state.maze, state.player.cell, state.maze.exit, { blockedEdges: lockedGateEdges(state.maze) });
  if (!path) {
    const key = state.maze.keys.find((k) => !k.taken);
    if (key) path = findPath(state.maze, state.player.cell, key.cell, { blockedEdges: lockedGateEdges(state.maze) });
  }
  if (!path) path = findPath(state.maze, state.player.cell, state.maze.exit);
  if (!path) return;
  state.hintsLeft -= 1;
  state.penaltySeconds += 5;
  state.hintPath = path;
  state.hintUntil = performance.now() + 4200;
  sounds.hint();
  showToast(hud, '✦ Fireflies show the way (+5s).');
  refreshHud(hud, state);
}

function walkTo(cell) {
  if (state.mode !== 'playing') return;
  const path = findPath(state.maze, state.player.cell, cell, { blockedEdges: lockedGateEdges(state.maze) });
  if (!path || path.length < 2) {
    if (cell !== state.player.cell) showToast(hud, 'No open route there — a gate or hedge blocks it.');
    return;
  }
  state.walkQueue = path.slice(1);
}

function finishLevel(silent = false) {
  state.mode = 'finished';
  const totalTime = state.elapsedSeconds + state.penaltySeconds;
  const parBonus = Math.max(0, Math.round((state.config.parSeconds - totalTime) * 10));
  const levelScore = 1000 + parBonus - state.steps * 2;
  state.score += Math.max(200, levelScore);
  state.lastLevelScore = Math.max(200, levelScore);
  if (!silent) sounds.win();
  showOverlay(
    hud,
    '✦ Golden Gate Reached ✦',
    finishOverlayHtml(state, state.lastLevelScore),
    `Enter garden ${state.levelNumber + 1} →`,
  );
  refreshHud(hud, state);
}

function togglePause() {
  if (state.mode === 'playing') {
    state.mode = 'paused';
    showOverlay(hud, 'Paused', '<p>The fireflies wait with you. The clock is stopped.</p>', 'Keep exploring');
  } else if (state.mode === 'paused') {
    state.mode = 'playing';
    hideOverlay(hud);
  }
}

hud.overlayButton.addEventListener('click', () => {
  sounds.unlock();
  if (state.mode === 'start') {
    state.mode = 'playing';
    hideOverlay(hud);
    showToast(hud, 'Find the golden gate ✦');
  } else if (state.mode === 'paused') {
    togglePause();
  } else if (state.mode === 'finished') {
    startLevel(state.levelNumber + 1);
    state.mode = 'playing';
    hideOverlay(hud);
    showToast(hud, `Garden ${state.levelNumber}: ${state.config.name}`);
  }
});

document.getElementById('btn-hint').addEventListener('click', fireflyHint);
document.getElementById('btn-break').addEventListener('click', burnHedge);
document.getElementById('btn-pause').addEventListener('click', togglePause);
document.getElementById('btn-restart').addEventListener('click', () => {
  state.score = state.scoreAtLevelStart;
  startLevel(state.levelNumber);
  state.mode = 'playing';
  hideOverlay(hud);
});

attachControls({
  canvas: mazeCanvas,
  getMaze: () => state.maze,
  onStep: (direction) => { if (!state.tween) { state.walkQueue = []; tryStep(direction); } },
  onWalkTo: walkTo,
  onBurn: burnHedge,
  onHint: fireflyHint,
  onPause: togglePause,
  onRestart: () => document.getElementById('btn-restart').click(),
  onAnyKey: () => sounds.unlock(),
});

// Demo scenes: real game state, walked there by the game's own rules, so
// screenshots show an honest mid-run garden instead of a fresh start.
function simulateWalk(cells) {
  for (const cell of cells) {
    if (state.player.cell === cell) continue;
    if (!stepToward(cell, true)) break;
  }
}

function routeViaKeys(toExitShare) {
  const sequence = [];
  let cursor = state.player.cell;
  for (const key of state.maze.keys) {
    const leg = findPath(state.maze, cursor, key.cell, { blockedEdges: lockedGateEdges(state.maze) });
    if (leg) { sequence.push(...leg.slice(1)); cursor = key.cell; }
  }
  const finalLeg = findPath(state.maze, cursor, state.maze.exit);
  if (finalLeg) {
    const take = Math.max(1, Math.floor((finalLeg.length - 1) * toExitShare));
    sequence.push(...finalLeg.slice(1, 1 + take));
  }
  return sequence;
}

function setupDemo(mode) {
  if (mode === 'start') {
    startLevel(1);
    state.mode = 'start';
    showOverlay(hud, '✦ Emberwick ✦', startOverlayHtml(), 'Start exploring');
    return;
  }
  if (mode === 'cover') {
    startLevel(3);
    state.mode = 'playing';
    simulateWalk(routeViaKeys(0.62));
    state.elapsedSeconds = Math.round(state.steps * 0.72);
    showToast(hud, '⚷ Gate unlocked! The golden gate glows ahead.', 60000);
  } else if (mode === 'tools') {
    startLevel(4);
    state.mode = 'playing';
    simulateWalk(routeViaKeys(0.52));
    state.elapsedSeconds = Math.round(state.steps * 0.78);
    state.hintsLeft = 2;
    fireflyHint();
    state.hintUntil = performance.now() + 60000;
    showToast(hud, '✦ Firefly hint (+5s) — follow the golden dots.', 60000);
  } else if (mode === 'win') {
    startLevel(2);
    state.mode = 'playing';
    simulateWalk(routeViaKeys(1));
    state.elapsedSeconds = Math.round(state.steps * 0.66);
    if (state.mode !== 'finished') finishLevel(true);
  }
  refreshHud(hud, state);
}

if (demoMode) {
  setupDemo(demoMode);
} else {
  startLevel(1);
  state.mode = 'start';
  showOverlay(hud, '✦ Emberwick ✦', startOverlayHtml(), 'Start exploring');
}

let lastFrame = performance.now();
function frame(now) {
  const deltaSeconds = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (state.mode === 'playing') {
    state.elapsedSeconds += deltaSeconds;
    if (state.tween) {
      const t = Math.min(1, (now - state.tween.startedAt) / state.tween.duration);
      state.player.renderX = state.tween.fromX + (state.tween.toX - state.tween.fromX) * t;
      state.player.renderY = state.tween.fromY + (state.tween.toY - state.tween.fromY) * t;
      if (t >= 1) {
        const target = state.tween.target;
        state.tween = null;
        state.player.moving = false;
        arriveAt(target);
      }
    } else if (state.walkQueue.length > 0) {
      const next = state.walkQueue.shift();
      if (!stepToward(next)) state.walkQueue = [];
    }
    refreshHud(hud, state);
  }
  drawWorld(mazeCanvas, state, now);
  drawMinimap(minimapCanvas, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__emberwick = state;
