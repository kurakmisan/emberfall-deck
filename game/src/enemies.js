// EMBERFALL DECK — bestiary: 12 enemy types, 3 elites, 3 act bosses.
// Each enemy has a visible intent cycle: it announces its next move
// (attack / block / buff / debuff) so the player plans around it.
// art: procedural body recipe drawn by render_combat.js (no image files).

const E = (id, name, acts, hp, pattern, art) => ({ id, name, acts, hp, pattern, art });
// pattern moves: {kind, dmg, hits, block, self:{status:n}, debuff:{status:n} applied to player, label}
const atk = (dmg, hits = 1) => ({ kind: 'attack', dmg, hits });
const blk = (block) => ({ kind: 'block', block });
const buff = (self, label) => ({ kind: 'buff', self, label });
const debuff = (d, label) => ({ kind: 'debuff', debuff: d, label });
const atkDebuff = (dmg, d, label) => ({ kind: 'attack', dmg, hits: 1, debuff: d, label });

export const ENEMIES = {
  drowned_acolyte: E('drowned_acolyte', 'Drowned Acolyte', [1, 2], [26, 32],
    [atk(5), debuff({ frail: 1 }, 'Chant of Silt'), atk(7)],
    { body: 'robe', hue: 205, eyes: 2, hood: true }),
  cinder_imp: E('cinder_imp', 'Cinder Imp', [1, 2], [20, 25],
    [atk(4), atk(3, 2), buff({ fury: 1 }, 'Stokes Itself')],
    { body: 'imp', hue: 18, eyes: 2, horns: true }),
  ash_hound: E('ash_hound', 'Ash Hound', [1, 2], [24, 30],
    [atk(6), atk(8), blk(6)],
    { body: 'beast', hue: 28, eyes: 2, ears: true }),
  lantern_eater: E('lantern_eater', 'Lantern Eater', [1, 2, 3], [30, 38],
    [atk(7), debuff({ exposed: 1 }, 'Dims Your Light'), atk(10)],
    { body: 'blob', hue: 45, eyes: 3, mouth: true }),
  coral_brute: E('coral_brute', 'Coral Brute', [1, 2, 3], [38, 46],
    [blk(9), atk(10), atk(10), buff({ briars: 3 }, 'Grows Spines')],
    { body: 'brute', hue: 340, eyes: 2, spikes: true }),
  tide_revenant: E('tide_revenant', 'Tide Revenant', [2, 3], [34, 42],
    [atkDebuff(6, { chill: 1 }, 'Cold Grasp'), atk(9), blk(8)],
    { body: 'robe', hue: 190, eyes: 2, hood: true, glow: true }),
  shade_ferryman: E('shade_ferryman', 'Shade Ferryman', [2, 3], [36, 44],
    [debuff({ frail: 2 }, 'Collects the Toll'), atk(11), atk(5, 2)],
    { body: 'robe', hue: 262, eyes: 1, hood: true, staff: true }),
  ember_wisp: E('ember_wisp', 'Ember Wisp', [1, 2, 3], [18, 23],
    [atk(4, 2), buff({ fury: 2 }, 'Flares Up'), atk(7)],
    { body: 'wisp', hue: 32, eyes: 2, glow: true }),
  silt_golem: E('silt_golem', 'Silt Golem', [2, 3], [48, 58],
    [atk(12), blk(12), atk(8, 2)],
    { body: 'brute', hue: 95, eyes: 2, spikes: false }),
  bell_witch: E('bell_witch', 'Bell Witch', [2, 3], [32, 40],
    [debuff({ exposed: 2 }, 'Rings the Small Bell'), atk(8), buff({ mending: 3 }, 'Hums a Mend')],
    { body: 'robe', hue: 285, eyes: 2, hood: true, bell: true }),
  choir_teeth: E('choir_teeth', 'Choir of Teeth', [3], [40, 48],
    [atk(4, 3), debuff({ frail: 1, exposed: 1 }, 'Harmonises'), atk(13)],
    { body: 'blob', hue: 350, eyes: 5, mouth: true }),
  rust_leviathan: E('rust_leviathan', 'Rust Leviathan', [3], [55, 66],
    [atk(14), blk(14), atk(7, 2), buff({ fury: 1 }, 'Sheds Rust')],
    { body: 'serpent', hue: 16, eyes: 2, horns: true }),
};

export const ELITES = {
  gilded_diver: E('gilded_diver', 'The Gilded Diver', [1, 2, 3], [72, 82],
    [atk(10), blk(14), atk(6, 2), debuff({ frail: 2 }, 'Floods the Chamber')],
    { body: 'brute', hue: 48, eyes: 1, helm: true, glow: true }),
  mother_of_cinders: E('mother_of_cinders', 'Mother of Cinders', [1, 2, 3], [66, 76],
    [atkDebuff(8, { exposed: 1 }, 'Ashen Kiss'), atk(5, 2), buff({ fury: 2 }, 'Births Embers'), atk(12)],
    { body: 'robe', hue: 8, eyes: 3, horns: true, glow: true }),
  captain_hollow: E('captain_hollow', 'Captain Hollow', [1, 2, 3], [78, 88],
    [atk(11), debuff({ frail: 1, exposed: 1 }, 'Orders the Drowned'), blk(16), atk(8, 2)],
    { body: 'robe', hue: 215, eyes: 2, hood: true, staff: true }),
};

export const BOSSES = {
  1: E('warden_first_bell', 'Warden of the First Bell', [1], [92, 92],
    [atk(10), debuff({ frail: 2 }, 'Tolls the First Bell'), atk(6, 2), blk(16), atk(15)],
    { body: 'brute', hue: 220, eyes: 2, bell: true, helm: true }),
  2: E('sunken_abbess', 'The Sunken Abbess', [2], [128, 128],
    [atkDebuff(10, { exposed: 1 }, 'Blessing of Depths'), atk(7, 2), buff({ mending: 4 }, 'Choir Mends Her'), atk(17), debuff({ frail: 2 }, 'Silence')],
    { body: 'robe', hue: 275, eyes: 3, hood: true, glow: true, staff: true }),
  3: E('keeper_ninth_flame', 'Keeper of the Ninth Flame', [3], [162, 162],
    [atk(12), atk(7, 3), buff({ fury: 2 }, 'Feeds the Flame'), debuff({ exposed: 2, frail: 1 }, 'Last Light Falters'), atk(21), blk(20)],
    { body: 'serpent', hue: 24, eyes: 3, horns: true, glow: true, wings: true }),
};

/** Create a live enemy instance with rolled HP and a starting intent. */
export function makeEnemy(def, rng, act, ascension = 0) {
  const scale = 1 + (act - 1) * 0.12 + ascension * 0.08;
  const hp = Math.round(rng.int(def.hp[0], def.hp[1]) * scale);
  const e = {
    id: def.id, name: def.name, def, hp, maxHp: hp, block: 0,
    statuses: {}, moveIndex: rng.int(0, def.pattern.length - 1),
    intent: null, elite: !!ELITES[def.id], boss: Object.values(BOSSES).some((b) => b.id === def.id),
    flash: 0, lunge: 0,
  };
  chooseIntent(e);
  return e;
}

/** Set the enemy's announced next move from its pattern cycle. */
export function chooseIntent(enemy) {
  enemy.intent = enemy.def.pattern[enemy.moveIndex % enemy.def.pattern.length];
  return enemy.intent;
}
export function advanceIntent(enemy) {
  enemy.moveIndex++;
  return chooseIntent(enemy);
}

/**
 * Damage ONE hit of the announced attack deals right now. Single source of
 * truth for the intent pill and for the hit itself: the enemy's own
 * Fury/Frail/Chill, then +50% when the player (the defender) is Exposed.
 */
export function intentPerHit(enemy, ascension = 0, playerStatuses = {}) {
  const m = enemy.intent;
  if (!m || m.kind !== 'attack') return 0;
  let per = m.dmg + (enemy.statuses.fury || 0) + ascension;
  if (enemy.statuses.frail) per = Math.floor(per * 0.75);
  per = Math.max(0, per - (enemy.statuses.chill || 0) * 2);
  if (playerStatuses.exposed) per = Math.floor(per * 1.5);
  return per;
}

/** Total damage the announced attack will deal right now (per hit x hits). */
export function intentDamage(enemy, ascension = 0, playerStatuses = {}) {
  const m = enemy.intent;
  if (!m || m.kind !== 'attack') return 0;
  return intentPerHit(enemy, ascension, playerStatuses) * (m.hits || 1);
}

/** Short label for the intent pill, e.g. "⚔ 8×2", "🛡 12", "▲ Fury". */
export function intentLabel(enemy, ascension = 0, playerStatuses = {}) {
  const m = enemy.intent;
  if (!m) return '';
  if (m.kind === 'attack') {
    const per = intentPerHit(enemy, ascension, playerStatuses);
    return '⚔ ' + per + ((m.hits || 1) > 1 ? '×' + m.hits : '');
  }
  if (m.kind === 'block') return '🛡 ' + m.block;
  if (m.kind === 'buff') return '▲ ' + (m.label || 'Buff');
  return '▼ ' + (m.label || 'Hex');
}

/** Pick an encounter: 1-3 enemies suited to the act and node kind. */
export function rollEncounter(rng, act, kind) {
  if (kind === 'boss') return [BOSSES[act]];
  if (kind === 'elite') {
    const elite = rng.pick(Object.values(ELITES));
    return act >= 2 && rng.chance(0.5)
      ? [elite, rng.pick(Object.values(ENEMIES).filter((e) => e.acts.includes(act)))]
      : [elite];
  }
  const pool = Object.values(ENEMIES).filter((e) => e.acts.includes(act));
  const n = rng.weighted([[1, 40], [2, 45], [3, 15]]);
  const out = [];
  for (let i = 0; i < n; i++) out.push(rng.pick(pool));
  return out;
}
