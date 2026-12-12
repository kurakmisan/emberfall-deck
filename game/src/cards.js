// EMBERFALL DECK — the card pool: 44 collectible cards + 3 curse/status cards.
// Elements: ember (fire), tide (water/ward), shade (shadow), bell (sound/ritual).
// Effects are plain data so combat.js and the logic tests share one truth.
// fx fields: dmg, hits, aoe, block, draw, energy, heal, gold, exhaust,
//   self {status: n}, foe {status: n} (target or all when aoe), loseHp,
//   power (persistent combat flag), addToHand (card id), randomHit.

const C = (id, name, cost, type, rarity, element, text, fx, upText, upFx) =>
  ({ id, name, cost, type, rarity, element, text, fx, upText, upFx });

export const CARDS = {
  // ---- starter deck cards (rarity 'starter', never in reward pools) ----
  ember_jab: C('ember_jab', 'Ember Jab', 1, 'attack', 'starter', 'ember',
    'Deal 6 damage.', { dmg: 6 }, 'Deal 9 damage.', { dmg: 9 }),
  tide_ward: C('tide_ward', 'Tide Ward', 1, 'skill', 'starter', 'tide',
    'Gain 5 Block.', { block: 5 }, 'Gain 8 Block.', { block: 8 }),
  lantern_flare: C('lantern_flare', 'Lantern Flare', 2, 'attack', 'starter', 'ember',
    'Deal 11 damage. Apply 2 Burn.', { dmg: 11, foe: { burn: 2 } },
    'Deal 15 damage. Apply 3 Burn.', { dmg: 15, foe: { burn: 3 } }),
  kindling: C('kindling', 'Kindling', 0, 'skill', 'starter', 'ember',
    'Gain 1 Energy. Exhaust.', { energy: 1, exhaust: true },
    'Gain 2 Energy. Exhaust.', { energy: 2, exhaust: true }),

  // ---- common attacks ----
  cinder_arc: C('cinder_arc', 'Cinder Arc', 1, 'attack', 'common', 'ember',
    'Deal 4 damage to ALL enemies.', { dmg: 4, aoe: true },
    'Deal 6 damage to ALL enemies.', { dmg: 6, aoe: true }),
  tide_lash: C('tide_lash', 'Tide Lash', 1, 'attack', 'common', 'tide',
    'Deal 7 damage. Apply 1 Chill.', { dmg: 7, foe: { chill: 1 } },
    'Deal 10 damage. Apply 1 Chill.', { dmg: 10, foe: { chill: 1 } }),
  shade_needle: C('shade_needle', 'Shade Needle', 0, 'attack', 'common', 'shade',
    'Deal 4 damage.', { dmg: 4 }, 'Deal 6 damage.', { dmg: 6 }),
  hook_of_ash: C('hook_of_ash', 'Hook of Ash', 1, 'attack', 'common', 'shade',
    'Deal 5 damage. Apply 1 Exposed.', { dmg: 5, foe: { exposed: 1 } },
    'Deal 7 damage. Apply 2 Exposed.', { dmg: 7, foe: { exposed: 2 } }),
  bell_strike: C('bell_strike', 'Bell Strike', 1, 'attack', 'common', 'bell',
    'Deal 3 damage twice.', { dmg: 3, hits: 2 },
    'Deal 4 damage twice.', { dmg: 4, hits: 2 }),
  silt_slam: C('silt_slam', 'Silt Slam', 2, 'attack', 'common', 'tide',
    'Deal 12 damage.', { dmg: 12 }, 'Deal 16 damage.', { dmg: 16 }),
  venom_dart: C('venom_dart', 'Venom Dart', 1, 'attack', 'common', 'shade',
    'Deal 3 damage. Apply 3 Venom.', { dmg: 3, foe: { venom: 3 } },
    'Deal 5 damage. Apply 4 Venom.', { dmg: 5, foe: { venom: 4 } }),
  gale_cut: C('gale_cut', 'Gale Cut', 1, 'attack', 'common', 'bell',
    'Deal 5 damage. Draw 1 card.', { dmg: 5, draw: 1 },
    'Deal 8 damage. Draw 1 card.', { dmg: 8, draw: 1 }),

  // ---- common skills ----
  mist_veil: C('mist_veil', 'Mist Veil', 1, 'skill', 'common', 'tide',
    'Gain 4 Block. Draw 1 card.', { block: 4, draw: 1 },
    'Gain 6 Block. Draw 1 card.', { block: 6, draw: 1 }),
  ember_guard: C('ember_guard', 'Ember Guard', 1, 'skill', 'common', 'ember',
    'Gain 7 Block.', { block: 7 }, 'Gain 10 Block.', { block: 10 }),
  second_wind: C('second_wind', 'Second Wind', 1, 'skill', 'common', 'bell',
    'Heal 5 HP. Exhaust.', { heal: 5, exhaust: true },
    'Heal 8 HP. Exhaust.', { heal: 8, exhaust: true }),
  smoke_step: C('smoke_step', 'Smoke Step', 1, 'skill', 'common', 'shade',
    'Gain 3 Block. Apply 1 Frail to ALL enemies.', { block: 3, aoe: true, foe: { frail: 1 } },
    'Gain 5 Block. Apply 1 Frail to ALL enemies.', { block: 5, aoe: true, foe: { frail: 1 } }),
  oil_flask: C('oil_flask', 'Oil Flask', 0, 'skill', 'common', 'ember',
    'Apply 3 Burn. Exhaust.', { foe: { burn: 3 }, exhaust: true },
    'Apply 5 Burn. Exhaust.', { foe: { burn: 5 }, exhaust: true }),
  deep_breath: C('deep_breath', 'Deep Breath', 0, 'skill', 'common', 'tide',
    'Draw 2 cards. Exhaust.', { draw: 2, exhaust: true },
    'Draw 3 cards. Exhaust.', { draw: 3, exhaust: true }),
  briar_cloak: C('briar_cloak', 'Briar Cloak', 1, 'skill', 'common', 'shade',
    'Gain 4 Block and 3 Briars.', { block: 4, self: { briars: 3 } },
    'Gain 6 Block and 5 Briars.', { block: 6, self: { briars: 5 } }),
  tolling: C('tolling', 'Tolling', 1, 'skill', 'common', 'bell',
    'Apply 2 Exposed to ALL enemies.', { aoe: true, foe: { exposed: 2 } },
    'Apply 3 Exposed to ALL enemies.', { aoe: true, foe: { exposed: 3 } }),

  // ---- uncommon attacks ----
  pyre_waltz: C('pyre_waltz', 'Pyre Waltz', 2, 'attack', 'uncommon', 'ember',
    'Deal 5 damage twice. Apply 1 Burn.', { dmg: 5, hits: 2, foe: { burn: 1 } },
    'Deal 7 damage twice. Apply 1 Burn.', { dmg: 7, hits: 2, foe: { burn: 1 } }),
  riptide: C('riptide', 'Riptide', 1, 'attack', 'uncommon', 'tide',
    'Deal 8 damage. Apply 2 Chill.', { dmg: 8, foe: { chill: 2 } },
    'Deal 11 damage. Apply 3 Chill.', { dmg: 11, foe: { chill: 3 } }),
  umbral_cut: C('umbral_cut', 'Umbral Cut', 1, 'attack', 'uncommon', 'shade',
    'Deal 11 damage. Lose 2 HP.', { dmg: 11, loseHp: 2 },
    'Deal 15 damage. Lose 2 HP.', { dmg: 15, loseHp: 2 }),
  choir_of_teeth: C('choir_of_teeth', 'Choir of Teeth', 2, 'attack', 'uncommon', 'bell',
    'Deal 3 damage to ALL enemies 3 times.', { dmg: 3, hits: 3, aoe: true },
    'Deal 4 damage to ALL enemies 3 times.', { dmg: 4, hits: 3, aoe: true }),
  drowned_harpoon: C('drowned_harpoon', 'Drowned Harpoon', 2, 'attack', 'uncommon', 'tide',
    'Deal 14 damage. Gain 6 Block.', { dmg: 14, block: 6 },
    'Deal 18 damage. Gain 8 Block.', { dmg: 18, block: 8 }),
  ember_rain: C('ember_rain', 'Ember Rain', 2, 'attack', 'uncommon', 'ember',
    'Deal 6 damage to ALL enemies. Apply 2 Burn to ALL.', { dmg: 6, aoe: true, foe: { burn: 2 } },
    'Deal 8 damage to ALL enemies. Apply 3 Burn to ALL.', { dmg: 8, aoe: true, foe: { burn: 3 } }),
  grave_bell: C('grave_bell', 'Grave Bell', 1, 'attack', 'uncommon', 'bell',
    'Deal 6 damage. If it kills, gain 20 gold.', { dmg: 6, goldOnKill: 20 },
    'Deal 9 damage. If it kills, gain 30 gold.', { dmg: 9, goldOnKill: 30 }),
  shade_riposte: C('shade_riposte', 'Shade Riposte', 1, 'attack', 'uncommon', 'shade',
    'Deal damage equal to your Block (min 4).', { dmgFromBlock: true },
    'Deal damage equal to your Block + 4 (min 8).', { dmgFromBlock: true, dmgBonus: 4 }),

  // ---- uncommon skills & powers ----
  bellows: C('bellows', 'Bellows', 1, 'power', 'uncommon', 'ember',
    'Gain 1 Fury (attacks deal +1).', { self: { fury: 1 }, power: true },
    'Gain 2 Fury.', { self: { fury: 2 }, power: true }),
  stone_lantern: C('stone_lantern', 'Stone Lantern', 2, 'skill', 'uncommon', 'tide',
    'Gain 13 Block.', { block: 13 }, 'Gain 17 Block.', { block: 17 }),
  deep_current: C('deep_current', 'Deep Current', 1, 'skill', 'uncommon', 'tide',
    'Draw 3 cards.', { draw: 3 }, 'Draw 3 cards. Gain 1 Energy.', { draw: 3, energy: 1 }),
  ember_sigil: C('ember_sigil', 'Ember Sigil', 1, 'power', 'uncommon', 'ember',
    'At turn start, apply 1 Burn to ALL enemies.', { power: 'emberSigil' },
    'At turn start, apply 2 Burn to ALL enemies.', { power: 'emberSigil2' }),
  mending_chant: C('mending_chant', 'Mending Chant', 1, 'power', 'uncommon', 'bell',
    'Gain 2 Mending (heal each turn).', { self: { mending: 2 }, power: true },
    'Gain 3 Mending.', { self: { mending: 3 }, power: true }),
  thorn_mantle: C('thorn_mantle', 'Thorn Mantle', 1, 'power', 'uncommon', 'shade',
    'Gain 4 Briars. Attackers take damage.', { self: { briars: 4 }, power: true },
    'Gain 6 Briars.', { self: { briars: 6 }, power: true }),
  harbour_light: C('harbour_light', 'Harbour Light', 1, 'skill', 'uncommon', 'bell',
    'Gain 6 Block. Gain 1 Energy next turn.', { block: 6, energyNext: 1 },
    'Gain 9 Block. Gain 1 Energy next turn.', { block: 9, energyNext: 1 }),
  venom_mist: C('venom_mist', 'Venom Mist', 1, 'skill', 'uncommon', 'shade',
    'Apply 4 Venom to ALL enemies.', { aoe: true, foe: { venom: 4 } },
    'Apply 6 Venom to ALL enemies.', { aoe: true, foe: { venom: 6 } }),
  frost_bell: C('frost_bell', 'Frost Bell', 1, 'skill', 'uncommon', 'tide',
    'Apply 3 Chill and 1 Frail to ALL enemies.', { aoe: true, foe: { chill: 3, frail: 1 } },
    'Apply 4 Chill and 2 Frail to ALL enemies.', { aoe: true, foe: { chill: 4, frail: 2 } }),
  blood_tithe: C('blood_tithe', 'Blood Tithe', 0, 'skill', 'uncommon', 'shade',
    'Lose 3 HP. Gain 2 Energy. Exhaust.', { loseHp: 3, energy: 2, exhaust: true },
    'Lose 3 HP. Gain 3 Energy. Exhaust.', { loseHp: 3, energy: 3, exhaust: true }),

  // ---- rare ----
  sunken_sun: C('sunken_sun', 'Sunken Sun', 3, 'attack', 'rare', 'ember',
    'Deal 19 damage to ALL enemies.', { dmg: 19, aoe: true },
    'Deal 25 damage to ALL enemies.', { dmg: 25, aoe: true }),
  leviathan_wake: C('leviathan_wake', 'Leviathan Wake', 2, 'attack', 'rare', 'tide',
    'Deal 13 damage. Gain 9 Block. Draw 1.', { dmg: 13, block: 9, draw: 1 },
    'Deal 17 damage. Gain 12 Block. Draw 1.', { dmg: 17, block: 12, draw: 1 }),
  phoenix_ledger: C('phoenix_ledger', 'Phoenix Ledger', 2, 'power', 'rare', 'ember',
    'Gain 2 Fury and 2 Mending.', { self: { fury: 2, mending: 2 }, power: true },
    'Gain 3 Fury and 3 Mending.', { self: { fury: 3, mending: 3 }, power: true }),
  time_of_tides: C('time_of_tides', 'Time of Tides', 2, 'skill', 'rare', 'tide',
    'Draw 4 cards. Gain 1 Energy. Exhaust.', { draw: 4, energy: 1, exhaust: true },
    'Draw 5 cards. Gain 2 Energy. Exhaust.', { draw: 5, energy: 2, exhaust: true }),
  void_lantern: C('void_lantern', 'Void Lantern', 2, 'attack', 'rare', 'shade',
    'Deal 15 damage. Apply 2 Frail and 2 Exposed.', { dmg: 15, foe: { frail: 2, exposed: 2 } },
    'Deal 19 damage. Apply 3 Frail and 3 Exposed.', { dmg: 19, foe: { frail: 3, exposed: 3 } }),
  ninth_flame: C('ninth_flame', 'Ninth Flame', 3, 'power', 'rare', 'ember',
    'Gain 3 Fury. At turn start apply 2 Burn to ALL.', { self: { fury: 3 }, power: 'emberSigil2' },
    'Gain 4 Fury. At turn start apply 2 Burn to ALL.', { self: { fury: 4 }, power: 'emberSigil2' }),
  cathedral_wave: C('cathedral_wave', 'Cathedral Wave', 3, 'skill', 'rare', 'tide',
    'Gain 20 Block. Heal 6 HP.', { block: 20, heal: 6 },
    'Gain 26 Block. Heal 9 HP.', { block: 26, heal: 9 }),
  final_toll: C('final_toll', 'Final Toll', 2, 'attack', 'rare', 'bell',
    'Deal 4 damage 4 times to a random enemy.', { dmg: 4, hits: 4, randomHit: true },
    'Deal 5 damage 4 times to a random enemy.', { dmg: 5, hits: 4, randomHit: true }),
  second_dawn: C('second_dawn', 'Second Dawn', 1, 'skill', 'rare', 'bell',
    'Heal 10 HP. Draw 2. Exhaust.', { heal: 10, draw: 2, exhaust: true },
    'Heal 14 HP. Draw 2. Exhaust.', { heal: 14, draw: 2, exhaust: true }),
  kings_ransom: C('kings_ransom', "King's Ransom", 1, 'skill', 'rare', 'bell',
    'Gain 45 gold. Exhaust.', { gold: 45, exhaust: true },
    'Gain 70 gold. Exhaust.', { gold: 70, exhaust: true }),

  // ---- curses & status cards (unplayable, clog the deck) ----
  sodden_page: C('sodden_page', 'Sodden Page', 0, 'curse', 'curse', 'tide',
    'Unplayable. At end of turn, lose 1 HP.', { unplayable: true, endTurnLoseHp: 1 }, '', {}),
  heavy_chain: C('heavy_chain', 'Heavy Chain', 0, 'curse', 'curse', 'shade',
    'Unplayable. It only weighs you down.', { unplayable: true }, '', {}),
  drowned_bell_curse: C('drowned_bell_curse', 'Drowned Bell', 0, 'curse', 'curse', 'bell',
    'Unplayable. At end of turn, take 2 damage.', { unplayable: true, endTurnLoseHp: 2 }, '', {}),
};

export const CARD_LIST = Object.values(CARDS);
export const COLLECTIBLE = CARD_LIST.filter((c) => ['common', 'uncommon', 'rare'].includes(c.rarity));
export const CURSE_IDS = ['sodden_page', 'heavy_chain', 'drowned_bell_curse'];
export const STARTER_DECK = [
  'ember_jab', 'ember_jab', 'ember_jab', 'ember_jab',
  'tide_ward', 'tide_ward', 'tide_ward', 'tide_ward',
  'lantern_flare', 'kindling',
];

let uidCounter = 1;
/** A card instance in a deck/hand. uid is unique within the session. */
export function makeCard(id, up = false) {
  if (!CARDS[id]) throw new Error('unknown card ' + id);
  return { uid: uidCounter++, id, up: !!up };
}
export function cardDef(inst) { return CARDS[inst.id]; }
export function cardName(inst) { return CARDS[inst.id].name + (inst.up ? '+' : ''); }
export function cardText(inst) { const d = CARDS[inst.id]; return inst.up && d.upText ? d.upText : d.text; }
export function cardFx(inst) { const d = CARDS[inst.id]; return inst.up && d.upFx && Object.keys(d.upFx).length ? d.upFx : d.fx; }
export function cardCost(inst) { return CARDS[inst.id].cost; }
export function needsTarget(inst) {
  const fx = cardFx(inst);
  return !fx.aoe && !fx.randomHit && (fx.dmg || fx.dmgFromBlock || fx.foe);
}

/** Roll `count` distinct reward cards. Rarity odds improve in later acts. */
export function rollCardRewards(rng, act, count = 3) {
  const rareW = 4 + act * 4;        // act1 8%, act2 12%, act3 16%
  const uncommonW = 30 + act * 3;
  const out = [];
  let guard = 0;
  while (out.length < count && guard++ < 200) {
    const rarity = rng.weighted([['common', 100 - rareW - uncommonW], ['uncommon', uncommonW], ['rare', rareW]]);
    const pool = COLLECTIBLE.filter((c) => c.rarity === rarity && !out.includes(c.id));
    if (pool.length) out.push(rng.pick(pool).id);
  }
  return out;
}

/** Shop price for a card by rarity (before relic discounts). */
export function cardPrice(def) {
  return { common: 45, uncommon: 75, rare: 150, starter: 35, curse: 0 }[def.rarity] ?? 50;
}

export const STATUS_INFO = {
  burn:    { name: 'Burn',    icon: '🔥', desc: 'Takes Burn damage at turn start, then Burn halves.' },
  venom:   { name: 'Venom',   icon: '☠',  desc: 'Takes Venom damage at turn start, then -1.' },
  chill:   { name: 'Chill',   icon: '❄',  desc: 'Attacks deal 2 less per Chill. -1 per turn.' },
  frail:   { name: 'Frail',   icon: '◌',  desc: 'Attacks deal 25% less. -1 per turn.' },
  exposed: { name: 'Exposed', icon: '◎',  desc: 'Takes 50% more attack damage. -1 per turn.' },
  fury:    { name: 'Fury',    icon: '⚔',  desc: 'Attacks deal +1 damage per Fury.' },
  mending: { name: 'Mending', icon: '✚',  desc: 'Heals at turn start, then -1.' },
  briars:  { name: 'Briars',  icon: '♆',  desc: 'Attackers take Briars damage on every hit.' },
};
