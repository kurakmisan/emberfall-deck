// EMBERFALL DECK — 14 relics with real mechanical hooks, and 7 potions.
// Relic effects are read by combat.js / run_flow.js via run.relics ids.

const R = (id, name, icon, desc, price) => ({ id, name, icon, desc, price });

export const RELICS = {
  brass_lantern: R('brass_lantern', 'Brass Lantern', '🏮', 'Start each combat with 6 Block.', 150),
  first_light: R('first_light', 'First Light', '🌅', 'Draw 1 extra card on turn 1 of each combat.', 140),
  ember_heart: R('ember_heart', 'Ember Heart', '❤', '+10 Max HP. Heal 10 now.', 160),
  tide_charm: R('tide_charm', 'Tide Charm', '🌊', 'Heal 4 HP after every combat.', 150),
  bellows_ring: R('bellows_ring', 'Bellows Ring', '💍', 'Start each combat with 1 Fury.', 170),
  briar_crown: R('briar_crown', 'Briar Crown', '👑', 'Start each combat with 3 Briars.', 150),
  smouldering_idol: R('smouldering_idol', 'Smouldering Idol', '🗿', 'At combat start, apply 2 Burn to ALL enemies.', 160),
  merchants_seal: R('merchants_seal', "Merchant's Seal", '🧾', 'Shop prices are 25% lower.', 130),
  deep_pockets: R('deep_pockets', 'Deep Pockets', '👛', 'Gain 30% more gold from combat.', 140),
  alchemist_belt: R('alchemist_belt', "Alchemist's Belt", '🧪', '+1 potion slot. Gain a random potion.', 130),
  pilgrims_staff: R('pilgrims_staff', "Pilgrim's Staff", '🦯', 'Rest sites heal 50% more and upgrading also heals 6.', 140),
  scholars_lens: R('scholars_lens', "Scholar's Lens", '🔍', 'Card rewards offer 4 choices instead of 3.', 180),
  second_breath: R('second_breath', 'Second Breath', '🫁', '+1 Energy on turn 1 of each combat.', 170),
  wardens_key: R('wardens_key', "Warden's Key", '🗝', 'Start each turn with 2 Block.', 190),
};
export const RELIC_LIST = Object.values(RELICS);

/** Relics the player does not own yet, shuffled for offers. */
export function rollRelicOffers(rng, ownedIds, count = 1) {
  const pool = RELIC_LIST.filter((r) => !ownedIds.includes(r.id));
  return rng.shuffle([...pool]).slice(0, count);
}

const P = (id, name, icon, desc, price, fx) => ({ id, name, icon, desc, price, fx });
export const POTIONS = {
  ember_flask: P('ember_flask', 'Ember Flask', '🧨', 'Deal 14 damage to an enemy.', 50, { dmg: 14, target: true }),
  tide_draught: P('tide_draught', 'Tide Draught', '💧', 'Gain 12 Block.', 45, { block: 12 }),
  fury_tonic: P('fury_tonic', 'Fury Tonic', '🍶', 'Gain 2 Fury.', 55, { self: { fury: 2 } }),
  mending_salve: P('mending_salve', 'Mending Salve', '🧴', 'Heal 14 HP.', 50, { heal: 14 }),
  energy_elixir: P('energy_elixir', 'Energy Elixir', '⚡', 'Gain 2 Energy.', 55, { energy: 2 }),
  venom_vial: P('venom_vial', 'Venom Vial', '☠', 'Apply 7 Venom to an enemy.', 50, { foe: { venom: 7 }, target: true }),
  smoke_bomb: P('smoke_bomb', 'Smoke Bomb', '💨', 'Apply 2 Frail to ALL enemies.', 45, { aoe: true, foe: { frail: 2 } }),
};
export const POTION_LIST = Object.values(POTIONS);
export function rollPotion(rng) { return rng.pick(POTION_LIST).id; }
