// The eight named gardens of Emberwick. Later gardens are bigger, loopier,
// and lock more gates, so the tools matter more the deeper you go.

export const LEVELS = [
  { name: 'Hedge Gate', cols: 13, rows: 9, braid: 0.04, gates: 1, gems: 4, embers: 1, portals: false, parSeconds: 45 },
  { name: 'Firefly Hollow', cols: 15, rows: 11, braid: 0.06, gates: 1, gems: 5, embers: 1, portals: false, parSeconds: 60 },
  { name: 'Brasswood', cols: 17, rows: 11, braid: 0.08, gates: 1, gems: 5, embers: 2, portals: true, parSeconds: 75 },
  { name: 'The Long Rows', cols: 19, rows: 13, braid: 0.09, gates: 2, gems: 6, embers: 2, portals: true, parSeconds: 95 },
  { name: 'Moonwell Court', cols: 21, rows: 13, braid: 0.10, gates: 2, gems: 6, embers: 2, portals: true, parSeconds: 110 },
  { name: 'Thornchapel', cols: 23, rows: 15, braid: 0.11, gates: 2, gems: 7, embers: 3, portals: true, parSeconds: 130 },
  { name: 'Ember Deep', cols: 25, rows: 15, braid: 0.12, gates: 3, gems: 7, embers: 3, portals: true, parSeconds: 150 },
  { name: 'The Golden Root', cols: 27, rows: 17, braid: 0.13, gates: 3, gems: 8, embers: 3, portals: true, parSeconds: 175 },
];

export function levelConfig(levelNumber) {
  const base = LEVELS[Math.min(levelNumber, LEVELS.length) - 1];
  if (levelNumber <= LEVELS.length) return { ...base, number: levelNumber };
  // Past the last named garden, keep growing slowly forever.
  const extra = levelNumber - LEVELS.length;
  return {
    ...base,
    number: levelNumber,
    name: `Beyond the Root ${extra}`,
    cols: Math.min(31, base.cols + extra * 2),
    rows: Math.min(19, base.rows + extra),
    parSeconds: base.parSeconds + extra * 20,
  };
}
