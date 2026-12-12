// Keyboard and mouse input: arrows/WASD step the keeper, clicking a
// corridor walks there, and the tool keys burn, hint, pause and restart.

import { DIRECTIONS } from './pathfinding.js';
import { cellAtPoint } from './render-world.js';

const KEY_TO_DIRECTION = {
  ArrowUp: 0, KeyW: 0,
  ArrowRight: 1, KeyD: 1,
  ArrowDown: 2, KeyS: 2,
  ArrowLeft: 3, KeyA: 3,
};

export function attachControls({ canvas, getMaze, onStep, onWalkTo, onBurn, onHint, onPause, onRestart, onAnyKey }) {
  const held = new Set();
  let repeatTimer = null;

  const heldDirection = () => {
    for (const code of held) {
      if (code in KEY_TO_DIRECTION) return DIRECTIONS[KEY_TO_DIRECTION[code]];
    }
    return null;
  };

  window.addEventListener('keydown', (event) => {
    onAnyKey();
    if (event.code in KEY_TO_DIRECTION) {
      event.preventDefault();
      if (!held.has(event.code)) {
        held.add(event.code);
        onStep(DIRECTIONS[KEY_TO_DIRECTION[event.code]]);
        if (!repeatTimer) {
          // Holding a key keeps walking, one hedge-row at a time.
          repeatTimer = setInterval(() => {
            const dir = heldDirection();
            if (dir) onStep(dir);
          }, 135);
        }
      }
      return;
    }
    if (event.code === 'Space') { event.preventDefault(); onBurn(); }
    else if (event.code === 'KeyH') onHint();
    else if (event.code === 'KeyP' || event.code === 'Escape') onPause();
    else if (event.code === 'KeyR') onRestart();
  });

  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    if (!heldDirection() && repeatTimer) {
      clearInterval(repeatTimer);
      repeatTimer = null;
    }
  });

  canvas.addEventListener('pointerdown', (event) => {
    onAnyKey();
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const cell = cellAtPoint(
      canvas, getMaze(),
      (event.clientX - rect.left) * scaleX,
      (event.clientY - rect.top) * scaleY,
    );
    if (cell >= 0) onWalkTo(cell);
  });
}
