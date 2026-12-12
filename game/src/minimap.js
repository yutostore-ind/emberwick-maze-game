// The filling map: only corridors the lantern has reached are drawn, so the
// sidebar map literally grows as the run goes on.

export function drawMinimap(canvas, state) {
  const ctx = canvas.getContext('2d');
  const { maze } = state;
  const pad = 10;
  const cellW = (canvas.width - pad * 2) / maze.cols;
  const cellH = (canvas.height - pad * 2) / maze.rows;
  const cell = Math.min(cellW, cellH);
  const originX = (canvas.width - cell * maze.cols) / 2;
  const originY = (canvas.height - cell * maze.rows) / 2;
  const px = (x) => originX + x * cell;
  const py = (y) => originY + y * cell;

  ctx.fillStyle = '#05141a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Explored floors first, brighter where the keeper has actually walked.
  for (const index of state.explored) {
    const x = index % maze.cols;
    const y = Math.floor(index / maze.cols);
    const walked = state.visited.has(index);
    ctx.fillStyle = walked ? '#2e6b4f' : '#1d4a3a';
    ctx.fillRect(px(x) + 0.5, py(y) + 0.5, cell - 1, cell - 1);
  }

  // Breadcrumb trail.
  ctx.fillStyle = '#7ee2a8';
  for (const index of state.visited.keys()) {
    const x = index % maze.cols;
    const y = Math.floor(index / maze.cols);
    ctx.beginPath();
    ctx.arc(px(x) + cell / 2, py(y) + cell / 2, Math.max(1.4, cell * 0.11), 0, Math.PI * 2);
    ctx.fill();
  }

  // Hedge walls around explored cells.
  ctx.strokeStyle = '#0b2e22';
  ctx.lineWidth = Math.max(2, cell * 0.24);
  ctx.lineCap = 'round';
  for (const index of state.explored) {
    const x = index % maze.cols;
    const y = Math.floor(index / maze.cols);
    const walls = maze.walls[index];
    ctx.beginPath();
    if (walls & 1) { ctx.moveTo(px(x), py(y)); ctx.lineTo(px(x + 1), py(y)); }
    if (walls & 2) { ctx.moveTo(px(x + 1), py(y)); ctx.lineTo(px(x + 1), py(y + 1)); }
    if (walls & 4) { ctx.moveTo(px(x), py(y + 1)); ctx.lineTo(px(x + 1), py(y + 1)); }
    if (walls & 8) { ctx.moveTo(px(x), py(y)); ctx.lineTo(px(x), py(y + 1)); }
    ctx.stroke();
  }

  const marker = (index, color, radius, glow) => {
    const x = index % maze.cols;
    const y = Math.floor(index / maze.cols);
    ctx.save();
    if (glow) { ctx.shadowColor = color; ctx.shadowBlur = 10; }
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(px(x) + cell / 2, py(y) + cell / 2, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // The golden gate is always marked: worth finding, never hidden.
  marker(maze.exit, '#ffc93c', Math.max(4, cell * 0.34), true);
  for (const key of maze.keys) {
    if (!key.taken && state.explored.has(key.cell)) marker(key.cell, '#ff9f43', Math.max(3, cell * 0.26), false);
  }
  for (const portal of maze.portals) {
    if (state.explored.has(portal)) marker(portal, '#c792ff', Math.max(3, cell * 0.26), true);
  }
  marker(state.player.cell, '#fff3b0', Math.max(4, cell * 0.32), true);
  ctx.strokeStyle = '#ffd75e';
  ctx.lineWidth = 2;
  const playerX = state.player.cell % maze.cols;
  const playerY = Math.floor(state.player.cell / maze.cols);
  ctx.beginPath();
  ctx.arc(px(playerX) + cell / 2, py(playerY) + cell / 2, Math.max(6, cell * 0.48), 0, Math.PI * 2);
  ctx.stroke();
}
