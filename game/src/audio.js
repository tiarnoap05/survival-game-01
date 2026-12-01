// Tiny synthesized sound effects for SPORELIGHT: every sound is built from
// WebAudio oscillators, so the game ships no audio files at all.
let context = null;
let muted = false;

function ensureContext() {
  if (!context) {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
    } catch {
      context = null;
    }
  }
  if (context && context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, dur, type, vol, slideTo) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  gain.gain.setValueAtTime(vol, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + dur);
}

export function unlockAudio() {
  ensureContext();
}

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

// A short woody knock when the axe bites.
export function chopSound() {
  tone(150, 0.08, 'triangle', 0.18, 90);
  tone(320, 0.05, 'square', 0.06, 200);
}

// A bright blip when something lands in the pack.
export function pickupSound() {
  tone(660, 0.09, 'sine', 0.16, 990);
}

// A warm two-note chime when a structure is raised.
export function buildSound() {
  tone(392, 0.14, 'sine', 0.16);
  setTimeout(() => tone(587, 0.2, 'sine', 0.16), 90);
}

// A low thud when the player is hurt.
export function hurtSound() {
  tone(110, 0.18, 'sawtooth', 0.2, 55);
}

// A thin descending screech when a mite is banished.
export function miteDieSound() {
  tone(880, 0.22, 'sawtooth', 0.1, 220);
}

// A soft major chord at dawn.
export function dawnSound() {
  tone(262, 0.5, 'sine', 0.12);
  setTimeout(() => tone(330, 0.5, 'sine', 0.12), 120);
  setTimeout(() => tone(392, 0.7, 'sine', 0.12), 240);
}

// A low warning drone as night falls.
export function nightSound() {
  tone(98, 0.6, 'sine', 0.14, 65);
}
