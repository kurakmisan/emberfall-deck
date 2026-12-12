// EMBERFALL DECK — run state creation, meta-progression save (validated),
// and run scoring. No DOM here except a guarded localStorage.

import { RNG } from './rng.js';
import { STARTER_DECK, makeCard } from './cards.js';
import { genRunMap } from './map_gen.js';

export const ASCENSIONS = [
  { level: 0, name: 'Lantern Bearer', desc: 'The tower as it is.' },
  { level: 1, name: 'Damp Wick', desc: 'Enemies have +8% HP and hit +1 harder.' },
  { level: 2, name: 'Rising Water', desc: 'Enemies +16% HP and hit +2 harder.' },
  { level: 3, name: 'The Ninth Dark', desc: 'Enemies +24% HP, hit +3 harder, start with a curse.' },
];

/** A fresh run: 10-card starter deck, 80 HP, 99 gold, 3-act map. */
export function createRun(seed, ascension = 0) {
  const rng = new RNG(seed);
  const deck = STARTER_DECK.map((id) => makeCard(id));
  if (ascension >= 3) deck.push(makeCard('heavy_chain'));
  return {
    seed, ascension, rng,
    screen: 'map', // map | combat | reward | shop | rest | event | treasure | victory | defeat
    act: 1, floor: 0, currentNodeId: null, pathTaken: [],
    map: genRunMap(rng),
    hp: 80, maxHp: 80, gold: 99,
    deck, relics: [], potions: ['ember_flask'], potionSlots: 3,
    combat: null, reward: null, shop: null, event: null, eventResult: null,
    stats: { combatsWon: 0, elitesSlain: 0, bossesSlain: 0, cardsPlayed: 0, damageDealt: 0, goldEarned: 0, floorsClimbed: 0 },
    log: ['You light the lantern and step onto the Flooded Stair.'],
    startedAt: Date.now(),
  };
}

export function logLine(run, text) {
  run.log.push(text);
  if (run.log.length > 40) run.log.shift();
}

/** Run score shown on victory/defeat and kept in meta history. */
export function scoreRun(run, won) {
  const s = run.stats;
  const parts = {
    floors: s.floorsClimbed * 100,
    combats: s.combatsWon * 60,
    elites: s.elitesSlain * 250,
    bosses: s.bossesSlain * 600,
    deck: run.deck.length * 10,
    relics: run.relics.length * 80,
    gold: run.gold,
    hp: Math.max(0, run.hp) * 2,
    victory: won ? 1000 : 0,
    ascension: run.ascension * 300,
  };
  parts.total = Object.values(parts).reduce((a, b) => a + b, 0);
  return parts;
}

// ---- meta save (best score, history, unlocked ascension) ----
const META_KEY = 'emberfall-deck-meta-v1';
export function defaultMeta() {
  return { runs: 0, wins: 0, bestScore: 0, bestFloor: 0, unlockedAscension: 0, history: [] };
}

/** Validate anything that comes out of storage; corrupt saves become defaults. */
export function validateMeta(raw) {
  const m = defaultMeta();
  if (!raw || typeof raw !== 'object') return m;
  const num = (v, max) => (Number.isFinite(v) && v >= 0 ? Math.min(Math.floor(v), max) : 0);
  m.runs = num(raw.runs, 100000);
  m.wins = Math.min(m.runs, num(raw.wins, 100000));
  m.bestScore = num(raw.bestScore, 10000000);
  m.bestFloor = num(raw.bestFloor, 18);
  m.unlockedAscension = Math.min(3, num(raw.unlockedAscension, 3));
  if (Array.isArray(raw.history)) {
    m.history = raw.history
      .filter((h) => h && typeof h === 'object' && Number.isFinite(h.score))
      .slice(0, 5)
      .map((h) => ({
        score: Math.max(0, Math.floor(h.score)),
        won: !!h.won,
        floor: num(h.floor, 18),
        seed: typeof h.seed === 'string' ? h.seed.slice(0, 40) : 'unknown',
        ascension: Math.min(3, num(h.ascension, 3)),
      }));
  }
  return m;
}

export function loadMeta() {
  try {
    if (typeof localStorage === 'undefined') return defaultMeta();
    return validateMeta(JSON.parse(localStorage.getItem(META_KEY) || 'null'));
  } catch {
    return defaultMeta();
  }
}
export function saveMeta(meta) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch { /* storage unavailable: the game still plays */ }
}

/** Record a finished run into meta; returns the updated meta. */
export function recordRun(meta, run, won) {
  const score = scoreRun(run, won).total;
  meta.runs++;
  if (won) {
    meta.wins++;
    meta.unlockedAscension = Math.min(3, Math.max(meta.unlockedAscension, run.ascension + 1));
  }
  meta.bestScore = Math.max(meta.bestScore, score);
  meta.bestFloor = Math.max(meta.bestFloor, run.stats.floorsClimbed);
  meta.history.unshift({ score, won, floor: run.stats.floorsClimbed, seed: run.seed, ascension: run.ascension });
  meta.history = meta.history.slice(0, 5);
  saveMeta(meta);
  return meta;
}
