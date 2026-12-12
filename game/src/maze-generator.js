// Growing a fair Emberwick maze: carve corridors, braid a few loops, lock
// gates across the true route, and hide each key where it can be reached
// before its gate. Every maze is solvable by construction.

import { makeSeededRandom, shuffleInPlace } from './seeded-random.js';
import {
  DIRECTIONS, cellIndex, distanceField, edgeKey, findPath, insideMaze,
  neighboursOf, openDegree, reachableCells,
} from './pathfinding.js';

function carveCorridors(random, maze) {
  const visited = new Array(maze.cols * maze.rows).fill(false);
  const stack = [maze.start];
  visited[maze.start] = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const x = current % maze.cols;
    const y = Math.floor(current / maze.cols);
    const options = DIRECTIONS.filter((dir) => {
      const nx = x + dir.dx;
      const ny = y + dir.dy;
      return insideMaze(maze, nx, ny) && !visited[cellIndex(maze, nx, ny)];
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const dir = options[Math.floor(random() * options.length)];
    const next = cellIndex(maze, x + dir.dx, y + dir.dy);
    maze.walls[current] &= ~dir.wall;
    maze.walls[next] &= ~dir.opposite;
    visited[next] = true;
    stack.push(next);
  }
}

function braidLoops(random, maze, braidShare) {
  // Knock extra holes so a wrong turn can loop back instead of always dying.
  const attempts = Math.floor(maze.cols * maze.rows * braidShare);
  for (let i = 0; i < attempts; i++) {
    const x = 1 + Math.floor(random() * (maze.cols - 2));
    const y = 1 + Math.floor(random() * (maze.rows - 2));
    const dir = DIRECTIONS[Math.floor(random() * DIRECTIONS.length)];
    const here = cellIndex(maze, x, y);
    const next = cellIndex(maze, x + dir.dx, y + dir.dy);
    maze.walls[here] &= ~dir.wall;
    maze.walls[next] &= ~dir.opposite;
  }
}

function pickExit(maze) {
  const distances = distanceField(maze, maze.start);
  let best = maze.start;
  let bestDistance = -1;
  for (const [index, distance] of distances) {
    if (distance > bestDistance) {
      bestDistance = distance;
      best = index;
    }
  }
  return best;
}

function placeGatesAndKeys(random, maze, gateCount) {
  maze.gates = [];
  maze.keys = [];
  const solution = findPath(maze, maze.start, maze.exit);
  if (!solution || solution.length < 12) return;
  const blocked = new Set();
  const taken = new Set([maze.start, maze.exit]);
  for (let g = 0; g < gateCount; g++) {
    // Spread gates along the true route, never in the first or last steps.
    const share = (g + 1) / (gateCount + 1);
    let at = Math.floor(solution.length * share);
    let placed = false;
    for (let probe = 0; probe < solution.length && !placed; probe++) {
      const i = Math.min(solution.length - 2, Math.max(4, at + (probe % 2 ? -probe : probe)));
      const a = solution[i];
      const b = solution[i + 1];
      const key = edgeKey(a, b);
      if (blocked.has(key)) continue;
      // The key must be reachable from the start with every gate shut,
      // and the exit must still be reachable once this gate opens.
      const shut = new Set([...blocked, key]);
      const beforeGate = reachableCells(maze, maze.start, { blockedEdges: shut });
      if (beforeGate.has(maze.exit)) continue; // a loop bypasses it: not a real gate
      const keySpots = [...beforeGate].filter(
        (cell) => !taken.has(cell) && cell !== maze.start,
      );
      if (keySpots.length < 6) continue;
      // Prefer a dead end for the key: a detour worth taking.
      const deadEnds = keySpots.filter((cell) => openDegree(maze, cell) === 1);
      const pool = deadEnds.length > 0 ? deadEnds : keySpots;
      const keyCell = pool[Math.floor(random() * pool.length)];
      blocked.add(key);
      maze.gates.push({ a, b, edge: key, open: false });
      maze.keys.push({ cell: keyCell, taken: false });
      taken.add(keyCell);
      placed = true;
    }
    if (!placed) break;
  }
  maze.takenCells = taken;
}

function scatterTreasures(random, maze, config) {
  const distances = distanceField(maze, maze.start);
  const taken = maze.takenCells || new Set([maze.start, maze.exit]);
  const farCells = [...distances.entries()]
    .filter(([cell, d]) => d > 5 && !taken.has(cell))
    .map(([cell]) => cell);
  const deadEnds = shuffleInPlace(random, farCells.filter((c) => openDegree(maze, c) === 1));
  const anywhere = shuffleInPlace(random, [...farCells]);
  const pick = () => {
    while (deadEnds.length > 0) {
      const cell = deadEnds.pop();
      if (!taken.has(cell)) { taken.add(cell); return cell; }
    }
    while (anywhere.length > 0) {
      const cell = anywhere.pop();
      if (!taken.has(cell)) { taken.add(cell); return cell; }
    }
    return -1;
  };
  maze.gems = [];
  for (let i = 0; i < config.gems; i++) {
    const cell = pick();
    if (cell >= 0) maze.gems.push({ cell, taken: false });
  }
  maze.emberPickups = [];
  for (let i = 0; i < config.embers; i++) {
    const cell = pick();
    if (cell >= 0) maze.emberPickups.push({ cell, taken: false });
  }
  maze.lanternJar = pick();
  maze.portals = [];
  if (config.portals) {
    const first = pick();
    const second = pick();
    if (first >= 0 && second >= 0) maze.portals = [first, second];
  }
}

export function generateMaze(config, seed) {
  const random = makeSeededRandom(seed);
  const maze = {
    cols: config.cols,
    rows: config.rows,
    walls: new Array(config.cols * config.rows).fill(15),
    start: cellIndex({ cols: config.cols }, 0, config.rows - 1),
    exit: 0,
    gates: [],
    keys: [],
    gems: [],
    emberPickups: [],
    lanternJar: -1,
    portals: [],
  };
  carveCorridors(random, maze);
  braidLoops(random, maze, config.braid);
  maze.exit = pickExit(maze);
  placeGatesAndKeys(random, maze, config.gates);
  scatterTreasures(random, maze, config);
  maze.solution = findPath(maze, maze.start, maze.exit);
  return maze;
}

export function lockedGateEdges(maze) {
  const blocked = new Set();
  for (const gate of maze.gates) {
    if (!gate.open) blocked.add(gate.edge);
  }
  return blocked;
}

export function gateOnEdge(maze, a, b) {
  const key = edgeKey(a, b);
  return maze.gates.find((gate) => gate.edge === key) || null;
}

export function isDeadEnd(maze, index) {
  return index !== maze.start && index !== maze.exit && openDegree(maze, index) === 1;
}

export { neighboursOf };
