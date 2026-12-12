// The heads-up display: run clock, step counter, score, satchel, toasts,
// and the start / pause / finish overlays.

export function formatClock(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

export function grabHud() {
  const byId = (id) => document.getElementById(id);
  return {
    time: byId('stat-time'),
    steps: byId('stat-steps'),
    score: byId('stat-score'),
    level: byId('stat-level'),
    mapPercent: byId('map-percent'),
    levelName: byId('level-name'),
    keys: byId('tool-keys'),
    embers: byId('tool-embers'),
    gems: byId('tool-gems'),
    hints: byId('tool-hints'),
    objective: byId('objective'),
    parTime: byId('par-time'),
    toast: byId('toast'),
    overlay: byId('overlay'),
    overlayTitle: byId('overlay-title'),
    overlayBody: byId('overlay-body'),
    overlayButton: byId('overlay-button'),
  };
}

export function refreshHud(hud, state) {
  hud.time.textContent = formatClock(state.elapsedSeconds + state.penaltySeconds);
  hud.steps.textContent = String(state.steps);
  hud.score.textContent = String(state.score);
  hud.level.textContent = String(state.config.number);
  hud.levelName.textContent = state.config.name;
  hud.parTime.textContent = `par ${formatClock(state.config.parSeconds)}`;
  hud.keys.textContent = String(state.keysHeld);
  hud.embers.textContent = String(state.embersHeld);
  const gemsTaken = state.maze.gems.filter((gem) => gem.taken).length;
  hud.gems.textContent = `${gemsTaken}/${state.maze.gems.length}`;
  hud.hints.textContent = String(state.hintsLeft);
  const exploredShare = state.explored.size / (state.maze.cols * state.maze.rows);
  hud.mapPercent.textContent = `${Math.round(exploredShare * 100)}% explored`;
  const shutGates = state.maze.gates.filter((gate) => !gate.open).length;
  hud.objective.textContent = shutGates > 0
    ? `Reach the golden gate. ${shutGates} locked gate${shutGates > 1 ? 's' : ''} on the way — find a brass key. Dead ends cost +3s.`
    : 'Reach the golden gate. Dead ends cost +3s, hints +5s.';
}

let toastTimer = null;
export function showToast(hud, message, milliseconds = 1900) {
  hud.toast.textContent = message;
  hud.toast.classList.remove('hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => hud.toast.classList.add('hidden'), milliseconds);
}

export function showOverlay(hud, title, bodyHtml, buttonLabel) {
  hud.overlayTitle.textContent = title;
  hud.overlayBody.innerHTML = bodyHtml;
  hud.overlayButton.textContent = buttonLabel;
  hud.overlay.classList.remove('hidden');
}

export function hideOverlay(hud) {
  hud.overlay.classList.add('hidden');
}

export function startOverlayHtml() {
  return `<p>You are the lantern keeper of <strong>Emberwick</strong>. Cross each
    hedge garden to the <strong>golden gate</strong> — the map fills in as you walk,
    and the clock counts every step.</p>
    <p>⚷ Brass keys open locked gates · ◆ embers burn a hedge shortcut ·
    ✦ moon gems score · portals move you sideways.<br>
    A dead end costs <strong>+3 seconds</strong>. A firefly hint costs <strong>+5</strong>.</p>
    <p>Move with <strong>arrow keys / WASD</strong>, or <strong>click</strong> a corridor to walk there.</p>`;
}

export function finishOverlayHtml(state, levelScore) {
  const totalTime = state.elapsedSeconds + state.penaltySeconds;
  const gemsTaken = state.maze.gems.filter((gem) => gem.taken).length;
  const exploredShare = Math.round((state.explored.size / (state.maze.cols * state.maze.rows)) * 100);
  return `<p>The golden gate swings open. Garden ${state.config.number} — ${state.config.name} — is behind you.</p>
    <div class="big-stats">
      <div><strong>${formatClock(totalTime)}</strong><span>TIME</span></div>
      <div><strong>${state.steps}</strong><span>STEPS</span></div>
      <div><strong>${levelScore}</strong><span>GARDEN SCORE</span></div>
    </div>
    <p>✦ ${gemsTaken}/${state.maze.gems.length} moon gems · map ${exploredShare}% explored ·
    par ${formatClock(state.config.parSeconds)}${totalTime <= state.config.parSeconds ? ' — under par!' : ''}</p>`;
}
