// EMBERFALL DECK — synthesised WebAudio sound: no audio files, no network.
// Everything is guarded so a browser without audio simply stays silent.

let ctx = null;
let muted = false;
let musicTimer = null;
let musicStep = 0;

function ensureCtx() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
  const ac = ensureCtx();
  if (!ac || muted) return;
  try {
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch { /* silent */ }
}

function noise(dur, gain = 0.05, delay = 0) {
  const ac = ensureCtx();
  if (!ac || muted) return;
  try {
    const t0 = ac.currentTime + delay;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const g = ac.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1400;
    src.connect(filter).connect(g).connect(ac.destination);
    src.start(t0);
  } catch { /* silent */ }
}

/** Play a named effect: card, hit, block, heal, gold, death, turn, win, lose, click. */
export function sfx(name) {
  switch (name) {
    case 'click': tone(660, 0.06, 'triangle', 0.04); break;
    case 'card': noise(0.12, 0.04); tone(440, 0.1, 'triangle', 0.03, 660); break;
    case 'hit': noise(0.16, 0.09); tone(160, 0.16, 'sawtooth', 0.06, 70); break;
    case 'block': tone(320, 0.12, 'square', 0.035, 240); break;
    case 'heal': tone(523, 0.18, 'sine', 0.05); tone(784, 0.24, 'sine', 0.05, null, 0.09); break;
    case 'gold': tone(988, 0.09, 'triangle', 0.05); tone(1319, 0.14, 'triangle', 0.05, null, 0.06); break;
    case 'death': tone(300, 0.4, 'sawtooth', 0.05, 50); noise(0.3, 0.05); break;
    case 'turn': tone(392, 0.1, 'triangle', 0.04); break;
    case 'potion': tone(500, 0.16, 'sine', 0.05, 900); break;
    case 'win': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.06, null, i * 0.12)); break;
    case 'lose': [392, 330, 262, 196].forEach((f, i) => tone(f, 0.35, 'triangle', 0.06, null, i * 0.16)); break;
    case 'bell': tone(196, 0.8, 'sine', 0.09); tone(294, 0.6, 'sine', 0.04); break;
  }
}

/** A slow, drowned music-box loop in D minor pentatonic. Starts with the first run; the sound button mutes it. */
const MELODY = [293.7, 0, 349.2, 440, 0, 392, 349.2, 0, 293.7, 0, 261.6, 293.7, 0, 220, 0, 0];
export function toggleMusic() {
  if (musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
    return false;
  }
  if (!ensureCtx()) return false;
  musicTimer = setInterval(() => {
    const f = MELODY[musicStep % MELODY.length];
    musicStep++;
    if (f) tone(f, 0.55, 'sine', 0.028);
    if (musicStep % 16 === 0) tone(146.8, 1.4, 'triangle', 0.03);
  }, 420);
  return true;
}
/** Start the music-box loop once (first run); the mute button silences it. */
export function startMusic() { if (!musicTimer) toggleMusic(); }
export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }
