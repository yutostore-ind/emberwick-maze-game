// Breadth-first routes through the hedge: solution paths, click-to-walk,
// firefly hints, and the reachability checks that keep every maze fair.

export const DIRECTIONS = [
  { name: 'north', dx: 0, dy: -1, wall: 1, opposite: 4 },
  { name: 'east', dx: 1, dy: 0, wall: 2, opposite: 8 },
  { name: 'south', dx: 0, dy: 1, wall: 4, opposite: 1 },
  { name: 'west', dx: -1, dy: 0, wall: 8, opposite: 2 },
];

export function cellIndex(maze, x, y) {
  return y * maze.cols + x;
}

export function insideMaze(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
}

// An edge is walkable when there is no hedge, or when its gate is open.
// options.blockedEdges: a Set of "a-b" edge keys treated as shut (locked gates).
export function edgeKey(a, b) {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

export function neighboursOf(maze, index, options = {}) {
  const x = index % maze.cols;
  const y = Math.floor(index / maze.cols);
  const walls = maze.walls[index];
  const result = [];
  for (const dir of DIRECTIONS) {
    if (walls & dir.wall) continue;
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (!insideMaze(maze, nx, ny)) continue;
    const next = cellIndex(maze, nx, ny);
    if (options.blockedEdges && options.blockedEdges.has(edgeKey(index, next))) continue;
    result.push({ index: next, direction: dir });
  }
  return result;
}

export function findPath(maze, from, to, options = {}) {
  if (from === to) return [from];
  const cameFrom = new Map([[from, -1]]);
  const queue = [from];
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    for (const step of neighboursOf(maze, current, options)) {
      if (cameFrom.has(step.index)) continue;
      cameFrom.set(step.index, current);
      if (step.index === to) {
        const path = [to];
        let cursor = to;
        while (cameFrom.get(cursor) !== -1) {
          cursor = cameFrom.get(cursor);
          path.push(cursor);
        }
        return path.reverse();
      }
      queue.push(step.index);
    }
  }
  return null;
}

export function reachableCells(maze, from, options = {}) {
  const seen = new Set([from]);
  const queue = [from];
  for (let head = 0; head < queue.length; head++) {
    for (const step of neighboursOf(maze, queue[head], options)) {
      if (!seen.has(step.index)) {
        seen.add(step.index);
        queue.push(step.index);
      }
    }
  }
  return seen;
}

export function distanceField(maze, from, options = {}) {
  const distance = new Map([[from, 0]]);
  const queue = [from];
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    for (const step of neighboursOf(maze, current, options)) {
      if (!distance.has(step.index)) {
        distance.set(step.index, distance.get(current) + 1);
        queue.push(step.index);
      }
    }
  }
  return distance;
}

export function openDegree(maze, index) {
  return neighboursOf(maze, index).length;
}
