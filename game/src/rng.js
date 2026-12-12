// EMBERFALL DECK — seeded random number generation.
// Every run is fully determined by its seed string, so a daily seed gives
// every player the same tower, the same map and the same card rewards.

/** Hash a seed string into a 32-bit integer (xmur3-style finaliser). */
export function hashSeed(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

/** A small deterministic RNG (mulberry32) with game-friendly helpers. */
export class RNG {
  constructor(seedString) {
    this.state = hashSeed(String(seedString)) || 1;
    this.seed = String(seedString);
  }
  /** Next float in [0, 1). */
  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** Integer in [min, max] inclusive. */
  int(min, max) {
    return min + Math.floor(this.next() * (max - min + 1));
  }
  /** True with probability p. */
  chance(p) {
    return this.next() < p;
  }
  /** Random element of a non-empty array. */
  pick(arr) {
    return arr[Math.floor(this.next() * arr.length)];
  }
  /** Weighted pick: items are [value, weight] pairs. */
  weighted(pairs) {
    let total = 0;
    for (const [, w] of pairs) total += w;
    let roll = this.next() * total;
    for (const [value, w] of pairs) {
      roll -= w;
      if (roll <= 0) return value;
    }
    return pairs[pairs.length - 1][0];
  }
  /** In-place Fisher-Yates shuffle; returns the array. */
  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  /** A child RNG for one subsystem, so map/card/enemy rolls stay independent. */
  fork(label) {
    return new RNG(this.seed + '::' + label);
  }
}

/** Today's daily seed, e.g. "daily-2026-12-12". */
export function dailySeed(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `daily-${y}-${m}-${d}`;
}

/** A fresh random seed word for a normal run. */
export function randomSeed() {
  const words = ['ember', 'tide', 'lantern', 'ash', 'bell', 'silt', 'cinder', 'drowned', 'harbour', 'ninth'];
  const a = words[Math.floor(Math.random() * words.length)];
  const b = words[Math.floor(Math.random() * words.length)];
  return `${a}-${b}-${Math.floor(Math.random() * 9000 + 1000)}`;
}
