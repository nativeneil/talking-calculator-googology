// Tiny Web Audio synth. Everything is generated, so it works offline and
// needs no audio files. Digits play notes on a pentatonic scale, so any
// number he types sounds like a tune.

const STORAGE_KEY = "soundEnabled";

// C major pentatonic, 0 lowest, 9 highest.
const DIGIT_NOTES = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

let context = null;
let enabled = readEnabled();

function readEnabled() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === null ? true : stored === "true";
  } catch {
    return true;
  }
}

function getContext() {
  if (!enabled) {
    return null;
  }
  const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Ctor) {
    return null;
  }
  if (!context) {
    try {
      context = new Ctor();
    } catch {
      return null;
    }
  }
  if (context.state === "suspended") {
    context.resume().catch(() => {});
  }
  return context;
}

function tone(freq, { start = 0, duration = 0.18, type = "sine", volume = 0.18, slideTo = null } = {}) {
  const ctx = getContext();
  if (!ctx) {
    return;
  }
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) {
    osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + duration);
  }
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

export function isSoundEnabled() {
  return enabled;
}

export function setSoundEnabled(value) {
  enabled = Boolean(value);
  try {
    localStorage.setItem(STORAGE_KEY, String(enabled));
  } catch {
    // storage unavailable: keep the in-memory setting
  }
  if (!enabled && context) {
    context.suspend().catch(() => {});
  }
}

export const sounds = {
  digit(value) {
    const index = Number(value);
    if (Number.isInteger(index) && DIGIT_NOTES[index]) {
      tone(DIGIT_NOTES[index], { type: "triangle", duration: 0.22, volume: 0.2 });
    } else {
      tone(1046.5, { type: "sine", duration: 0.08, volume: 0.12 });
    }
  },
  operator(op) {
    const map = { "+": [520, 780], "-": [780, 520], "*": [440, 990], "/": [990, 440] };
    const [from, to] = map[op] || [600, 700];
    tone(from, { type: "square", duration: 0.12, volume: 0.06, slideTo: to });
  },
  clear() {
    tone(500, { type: "sawtooth", duration: 0.25, volume: 0.06, slideTo: 120 });
  },
  back() {
    tone(330, { type: "triangle", duration: 0.08, volume: 0.1 });
  },
  equals() {
    [523.25, 659.25, 783.99].forEach((f, i) => tone(f, { start: i * 0.07, duration: 0.3, type: "triangle" }));
  },
  sparkle() {
    [1318.5, 1568, 2093, 2637].forEach((f, i) => tone(f, { start: i * 0.06, duration: 0.25, volume: 0.08 }));
  },
  whoosh() {
    tone(180, { type: "sawtooth", duration: 0.9, volume: 0.07, slideTo: 1800 });
  },
  wobble() {
    tone(300, { type: "sine", duration: 0.5, volume: 0.12, slideTo: 90 });
  },
  fanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    notes.forEach((f, i) => tone(f, { start: i * 0.11, duration: i === notes.length - 1 ? 0.6 : 0.16, type: "square", volume: 0.07 }));
  },
  pop(index = 0) {
    tone(DIGIT_NOTES[index % DIGIT_NOTES.length] * 2, { duration: 0.07, volume: 0.07 });
  },
  page() {
    tone(660, { type: "triangle", duration: 0.09, volume: 0.1, slideTo: 990 });
  },
};
