// Deterministic random numbers, so a seed always grows the same Emberwick maze.

export function makeSeededRandom(seed) {
  let state = (seed >>> 0) || 1;
  // mulberry32: tiny, fast, good enough for hedges and fireflies.
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomInt(random, low, highInclusive) {
  return low + Math.floor(random() * (highInclusive - low + 1));
}

export function shuffleInPlace(random, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
  return list;
}

// Stable 0..1 hash of a cell, used for leaf speckles that never flicker.
export function cellHash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
