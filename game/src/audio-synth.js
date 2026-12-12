// All Emberwick sound is synthesized with WebAudio: soft steps, a hedge
// thud you can feel, key chimes, and a little gate-opening arpeggio.

let audioContext = null;

function ensureContext() {
  if (!audioContext) {
    const Constructor = window.AudioContext || window.webkitAudioContext;
    if (!Constructor) return null;
    audioContext = new Constructor();
  }
  if (audioContext.state === 'suspended') audioContext.resume();
  return audioContext;
}

function tone({ frequency, endFrequency, seconds, type = 'sine', volume = 0.12, delay = 0 }) {
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + seconds);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + seconds + 0.05);
}

export const sounds = {
  unlock() { ensureContext(); },
  step() { tone({ frequency: 210, endFrequency: 150, seconds: 0.07, type: 'triangle', volume: 0.045 }); },
  bump() { tone({ frequency: 92, endFrequency: 55, seconds: 0.16, type: 'sine', volume: 0.2 }); },
  deadEnd() {
    tone({ frequency: 196, seconds: 0.22, type: 'triangle', volume: 0.11 });
    tone({ frequency: 147, seconds: 0.3, type: 'triangle', volume: 0.11, delay: 0.13 });
  },
  key() {
    tone({ frequency: 1320, seconds: 0.14, volume: 0.1 });
    tone({ frequency: 1760, seconds: 0.2, volume: 0.1, delay: 0.09 });
  },
  gate() {
    tone({ frequency: 330, endFrequency: 660, seconds: 0.35, type: 'triangle', volume: 0.12 });
    tone({ frequency: 990, seconds: 0.25, volume: 0.08, delay: 0.18 });
  },
  gem() { tone({ frequency: 1568, endFrequency: 2093, seconds: 0.18, volume: 0.09 }); },
  ember() { tone({ frequency: 440, endFrequency: 880, seconds: 0.2, type: 'sawtooth', volume: 0.05 }); },
  burn() { tone({ frequency: 700, endFrequency: 120, seconds: 0.4, type: 'sawtooth', volume: 0.07 }); },
  portal() { tone({ frequency: 520, endFrequency: 1560, seconds: 0.32, type: 'sine', volume: 0.11 }); },
  hint() { tone({ frequency: 1175, seconds: 0.3, volume: 0.07 }); },
  win() {
    [523, 659, 784, 1047, 1319].forEach((frequency, i) =>
      tone({ frequency, seconds: 0.42, type: 'triangle', volume: 0.12, delay: i * 0.13 }));
  },
};
