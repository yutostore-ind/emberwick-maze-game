// Drawing the garden itself: stone paths, leafy hedges, fog over the
// unexplored, a glowing golden gate, and the lantern keeper.

import { cellHash } from './seeded-random.js';

export function mazeLayout(canvas, maze) {
  const pad = 26;
  const cell = Math.min((canvas.width - pad * 2) / maze.cols, (canvas.height - pad * 2) / maze.rows);
  return {
    cell,
    originX: (canvas.width - cell * maze.cols) / 2,
    originY: (canvas.height - cell * maze.rows) / 2,
  };
}

export function cellAtPoint(canvas, maze, pointX, pointY) {
  const { cell, originX, originY } = mazeLayout(canvas, maze);
  const x = Math.floor((pointX - originX) / cell);
  const y = Math.floor((pointY - originY) / cell);
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return -1;
  return y * maze.cols + x;
}

function drawFloors(ctx, state, layout) {
  const { maze } = state;
  const { cell, originX, originY } = layout;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const index = y * maze.cols + x;
      const left = originX + x * cell;
      const top = originY + y * cell;
      if (!state.explored.has(index)) {
        // Fog: a dark hedge-top silhouette, no corridor detail.
        ctx.fillStyle = (x + y) % 2 ? '#0a2422' : '#0c2926';
        ctx.fillRect(left, top, cell + 1, cell + 1);
        continue;
      }
      const walked = state.visited.has(index);
      ctx.fillStyle = (x + y) % 2 ? '#e8dcc0' : '#dfd0ac';
      if (!walked) ctx.fillStyle = (x + y) % 2 ? '#cdbd97' : '#c2b088';
      ctx.fillRect(left, top, cell + 1, cell + 1);
      ctx.strokeStyle = 'rgba(120, 96, 58, 0.25)';
      ctx.lineWidth = 1;
      ctx.strokeRect(left + 0.5, top + 0.5, cell - 1, cell - 1);
    }
  }
}

function drawTrailAndHint(ctx, state, layout, now) {
  const { maze } = state;
  const { cell, originX, originY } = layout;
  const center = (index) => ({
    x: originX + (index % maze.cols + 0.5) * cell,
    y: originY + (Math.floor(index / maze.cols) + 0.5) * cell,
  });
  // Breadcrumbs where the keeper has walked.
  ctx.fillStyle = 'rgba(46, 125, 84, 0.75)';
  for (const index of state.visited.keys()) {
    const p = center(index);
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(2, cell * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }
  // Firefly hint: a glowing dotted route that fades after a few seconds.
  if (state.hintPath && now < state.hintUntil) {
    ctx.save();
    ctx.strokeStyle = '#ffd75e';
    ctx.lineWidth = Math.max(3, cell * 0.14);
    ctx.lineCap = 'round';
    ctx.setLineDash([0.1, cell * 0.42]);
    ctx.shadowColor = '#ffc93c';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    state.hintPath.forEach((index, i) => {
      const p = center(index);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    ctx.restore();
  }
}

function drawHedges(ctx, state, layout) {
  const { maze } = state;
  const { cell, originX, originY } = layout;
  const thickness = Math.max(5, cell * 0.3);
  ctx.lineCap = 'round';
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const index = y * maze.cols + x;
      const walls = maze.walls[index];
      const seen = state.explored.has(index);
      const left = originX + x * cell;
      const top = originY + y * cell;
      const edges = [];
      if (walls & 1) edges.push([left, top, left + cell, top]);
      if (walls & 8) edges.push([left, top, left, top + cell]);
      if (y === maze.rows - 1 && (walls & 4)) edges.push([left, top + cell, left + cell, top + cell]);
      if (x === maze.cols - 1 && (walls & 2)) edges.push([left + cell, top, left + cell, top + cell]);
      for (const [x1, y1, x2, y2] of edges) {
        ctx.strokeStyle = seen ? '#14532d' : '#0e3329';
        ctx.lineWidth = thickness;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        if (seen) {
          // Leaf speckle along the hedge top.
          ctx.fillStyle = 'rgba(126, 226, 168, 0.5)';
          for (let s = 0; s < 3; s++) {
            const t = cellHash(x, y, s + (x1 === x2 ? 40 : 0));
            const sx = x1 + (x2 - x1) * (0.2 + t * 0.6);
            const sy = y1 + (y2 - y1) * (0.2 + t * 0.6);
            ctx.beginPath();
            ctx.arc(sx, sy - thickness * 0.12, Math.max(1.4, cell * 0.055), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
  }
}

function drawGate(ctx, state, layout, gate) {
  const { maze } = state;
  const { cell, originX, originY } = layout;
  const ax = gate.a % maze.cols;
  const ay = Math.floor(gate.a / maze.cols);
  const bx = gate.b % maze.cols;
  const by = Math.floor(gate.b / maze.cols);
  const midX = originX + ((ax + bx) / 2 + 0.5) * cell;
  const midY = originY + ((ay + by) / 2 + 0.5) * cell;
  const vertical = ax !== bx;
  ctx.save();
  ctx.translate(midX, midY);
  if (!vertical) ctx.rotate(Math.PI / 2);
  const w = cell * 0.34;
  const h = cell * 0.96;
  ctx.fillStyle = gate.open ? 'rgba(120, 90, 40, 0.35)' : '#8a5a1e';
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = gate.open ? 'rgba(255, 201, 60, 0.4)' : '#ffc93c';
  for (let i = -1; i <= 1; i++) ctx.fillRect(-w / 2, i * h * 0.3 - 2, w, 4);
  if (!gate.open) {
    ctx.fillStyle = '#5c3a10';
    ctx.beginPath();
    ctx.arc(0, 0, cell * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = `bold ${Math.max(11, cell * 0.34)}px Trebuchet MS, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚷', 0, 1);
  }
  ctx.restore();
}

function drawExit(ctx, state, layout, now) {
  const { maze } = state;
  const { cell, originX, originY } = layout;
  const x = maze.exit % maze.cols;
  const y = Math.floor(maze.exit / maze.cols);
  const cx = originX + (x + 0.5) * cell;
  const cy = originY + (y + 0.5) * cell;
  const pulse = 1 + Math.sin(now / 320) * 0.08;
  ctx.save();
  // Beacon of light so the way out is always findable, even through fog.
  const beam = ctx.createLinearGradient(cx, cy - cell * 2.4, cx, cy);
  beam.addColorStop(0, 'rgba(255, 215, 94, 0)');
  beam.addColorStop(1, 'rgba(255, 215, 94, 0.4)');
  ctx.fillStyle = beam;
  ctx.fillRect(cx - cell * 0.34, cy - cell * 2.4, cell * 0.68, cell * 2.4);
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 1.5 * pulse);
  glow.addColorStop(0, 'rgba(255, 233, 168, 0.95)');
  glow.addColorStop(0.45, 'rgba(255, 201, 60, 0.55)');
  glow.addColorStop(1, 'rgba(255, 201, 60, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, cell * 1.5 * pulse, 0, Math.PI * 2);
  ctx.fill();
  // Golden arch.
  ctx.strokeStyle = '#b97e10';
  ctx.lineWidth = Math.max(4, cell * 0.16);
  ctx.beginPath();
  ctx.arc(cx, cy + cell * 0.34, cell * 0.34, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#ffc93c';
  ctx.fillRect(cx - cell * 0.42, cy + cell * 0.3, cell * 0.16, cell * 0.2);
  ctx.fillRect(cx + cell * 0.26, cy + cell * 0.3, cell * 0.16, cell * 0.2);
  ctx.fillStyle = '#ffc93c';
  const labelW = Math.max(44, cell * 1.05);
  const labelH = Math.max(18, cell * 0.42);
  ctx.beginPath();
  ctx.roundRect(cx - labelW / 2, cy - labelH / 2, labelW, labelH, labelH / 2);
  ctx.fill();
  ctx.fillStyle = '#5c3a10';
  ctx.font = `bold ${Math.max(12, cell * 0.3)}px Trebuchet MS, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', cx, cy + 1);
  ctx.restore();
}

function drawPickups(ctx, state, layout, now) {
  const { maze } = state;
  const { cell, originX, originY } = layout;
  const center = (index) => ({
    x: originX + (index % maze.cols + 0.5) * cell,
    y: originY + (Math.floor(index / maze.cols) + 0.5) * cell,
  });
  const bob = Math.sin(now / 380) * cell * 0.05;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const key of maze.keys) {
    if (key.taken || !state.explored.has(key.cell)) continue;
    const p = center(key.cell);
    ctx.save();
    ctx.shadowColor = '#ff9f43';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#e07b1f';
    ctx.font = `bold ${cell * 0.72}px Trebuchet MS, sans-serif`;
    ctx.fillText('⚷', p.x, p.y + bob);
    ctx.restore();
  }
  for (const gem of maze.gems) {
    if (gem.taken || !state.explored.has(gem.cell)) continue;
    const p = center(gem.cell);
    ctx.save();
    ctx.shadowColor = '#8be9fd';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#1597b8';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - cell * 0.3 + bob);
    ctx.lineTo(p.x + cell * 0.22, p.y + bob);
    ctx.lineTo(p.x, p.y + cell * 0.3 + bob);
    ctx.lineTo(p.x - cell * 0.22, p.y + bob);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  for (const ember of maze.emberPickups) {
    if (ember.taken || !state.explored.has(ember.cell)) continue;
    const p = center(ember.cell);
    ctx.save();
    ctx.shadowColor = '#ff6b4a';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#e64a19';
    ctx.font = `bold ${cell * 0.6}px Trebuchet MS, sans-serif`;
    ctx.fillText('◆', p.x, p.y + bob);
    ctx.restore();
  }
  if (maze.lanternJar >= 0 && !state.jarTaken && state.explored.has(maze.lanternJar)) {
    const p = center(maze.lanternJar);
    ctx.save();
    ctx.shadowColor = '#ffd75e';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#b97e10';
    ctx.font = `bold ${cell * 0.62}px Trebuchet MS, sans-serif`;
    ctx.fillText('✦', p.x, p.y + bob);
    ctx.restore();
  }
  for (const portal of maze.portals) {
    if (!state.explored.has(portal)) continue;
    const p = center(portal);
    ctx.save();
    ctx.strokeStyle = '#9d6bff';
    ctx.lineWidth = Math.max(3, cell * 0.1);
    ctx.shadowColor = '#c792ff';
    ctx.shadowBlur = 12;
    for (let ring = 0; ring < 2; ring++) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, cell * (0.34 - ring * 0.13), now / 600 + ring, now / 600 + ring + Math.PI * 1.5);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawKeeper(ctx, state, layout, now) {
  const { cell, originX, originY } = layout;
  const cx = originX + (state.player.renderX + 0.5) * cell;
  const cy = originY + (state.player.renderY + 0.5) * cell;
  // Lantern light.
  const radius = cell * (state.lanternRadius + 0.9);
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, radius);
  glow.addColorStop(0, 'rgba(255, 240, 190, 0.5)');
  glow.addColorStop(1, 'rgba(255, 240, 190, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  const bob = state.player.moving ? Math.abs(Math.sin(now / 90)) * cell * 0.05 : 0;
  ctx.save();
  ctx.translate(cx, cy - bob);
  ctx.fillStyle = '#5b3a8e';
  ctx.beginPath();
  ctx.moveTo(0, -cell * 0.36);
  ctx.quadraticCurveTo(cell * 0.34, -cell * 0.05, cell * 0.28, cell * 0.36);
  ctx.quadraticCurveTo(0, cell * 0.46, -cell * 0.28, cell * 0.36);
  ctx.quadraticCurveTo(-cell * 0.34, -cell * 0.05, 0, -cell * 0.36);
  ctx.fill();
  ctx.fillStyle = '#ffe3c2';
  ctx.beginPath();
  ctx.arc(0, -cell * 0.2, cell * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3d2566';
  ctx.beginPath();
  ctx.arc(0, -cell * 0.27, cell * 0.19, Math.PI, 0);
  ctx.fill();
  // Lantern in hand, toward facing.
  const fx = state.player.facing.dx * cell * 0.34;
  const fy = state.player.facing.dy * cell * 0.3 + cell * 0.08;
  ctx.strokeStyle = '#7a5205';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cell * 0.16, cell * 0.05);
  ctx.lineTo(fx, fy - cell * 0.14);
  ctx.stroke();
  ctx.fillStyle = '#ffd75e';
  ctx.shadowColor = '#ffc93c';
  ctx.shadowBlur = 16;
  ctx.fillRect(fx - cell * 0.1, fy - cell * 0.14, cell * 0.2, cell * 0.26);
  ctx.restore();
}

function drawFireflies(ctx, state, layout, now) {
  const { maze } = state;
  const { cell, originX, originY } = layout;
  ctx.save();
  ctx.fillStyle = 'rgba(255, 233, 140, 0.9)';
  ctx.shadowColor = '#ffd75e';
  ctx.shadowBlur = 8;
  for (let i = 0; i < 26; i++) {
    const seedX = cellHash(i, 7, 1);
    const seedY = cellHash(i, 13, 2);
    const driftX = Math.sin(now / 1400 + i * 1.7) * cell * 0.5;
    const driftY = Math.cos(now / 1700 + i * 2.3) * cell * 0.4;
    const x = originX + seedX * maze.cols * cell + driftX;
    const y = originY + seedY * maze.rows * cell + driftY;
    const twinkle = 0.5 + 0.5 * Math.sin(now / 300 + i * 2.9);
    ctx.globalAlpha = 0.25 + twinkle * 0.75;
    ctx.beginPath();
    ctx.arc(x, y, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawWorld(canvas, state, now) {
  const ctx = canvas.getContext('2d');
  const layout = mazeLayout(canvas, state.maze);
  const background = ctx.createLinearGradient(0, 0, 0, canvas.height);
  background.addColorStop(0, '#0d2b2b');
  background.addColorStop(1, '#071a1e');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  if (now < state.shakeUntil) {
    const strength = 5 * ((state.shakeUntil - now) / 220);
    ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
  }
  drawFloors(ctx, state, layout);
  drawTrailAndHint(ctx, state, layout, now);
  drawPickups(ctx, state, layout, now);
  drawHedges(ctx, state, layout);
  for (const gate of state.maze.gates) drawGate(ctx, state, layout, gate);
  drawExit(ctx, state, layout, now);
  drawKeeper(ctx, state, layout, now);
  drawFireflies(ctx, state, layout, now);
  ctx.restore();

  if (now < state.flashUntil) {
    ctx.fillStyle = 'rgba(180, 40, 30, 0.16)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
}
