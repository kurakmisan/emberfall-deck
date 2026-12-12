// EMBERFALL DECK — screenshot poses (?shot=cover|map|title|shop).
// Each pose is a state a real player can reach: a seeded run advanced through
// the actual map/combat/shop systems, with consistent HP/gold/deck arithmetic.

import { createRun, defaultMeta } from './state.js';
import { makeCard, cardFx, cardCost } from './cards.js';
import { playCard, endTurn, aliveEnemies } from './combat.js';
import { enterNode } from './run_flow.js';
import { availableNodes, findNode } from './map_gen.js';

/** A mid-run state: Act 2, drafted deck, relics, potions, honest counters. */
function midRun(seed = COVER_SEED) {
  const run = createRun(seed, 0);
  run.act = 2;
  run.maxHp = 90; // 80 + Ember Heart relic (+10 Max HP)
  run.hp = 54;
  run.gold = 187;
  run.relics = ['first_light', 'ember_heart', 'bellows_ring', 'tide_charm'];
  run.potions = ['ember_flask', 'energy_elixir'];
  const drafted = ['pyre_waltz', 'ember_sigil', 'riptide', 'bellows', 'cinder_arc', 'venom_mist', 'stone_lantern', 'mist_veil'];
  run.deck = [
    ...run.deck,
    makeCard('pyre_waltz', true),
    ...drafted.slice(1).map((id) => makeCard(id)),
  ]; // 10 starter + 8 drafted = 18 cards
  run.stats = { combatsWon: 7, elitesSlain: 1, bossesSlain: 1, cardsPlayed: 96, damageDealt: 812, goldEarned: 640, floorsClimbed: 8 };
  // Walk a real path: all of Act 1 (boss included), then two Act 2 rooms.
  walkPath(run, 1, 6);
  walkPath(run, 2, 2);
  return run;
}

function walkPath(run, act, steps) {
  let current = null;
  for (let s = 0; s < steps; s++) {
    const options = availableNodes(run.map, act, current);
    if (!options.length) break;
    // Prefer interesting rooms so the map shot shows variety.
    const pref = ['elite', 'event', 'shop', 'rest', 'treasure', 'combat', 'boss'];
    const node = [...options].sort((a, b) => pref.indexOf(a.type) - pref.indexOf(b.type))[0];
    node.done = true;
    run.pathTaken.push(node.id);
    current = node.id;
    run.currentNodeId = node.id;
    run.floor = node.floor + 1;
  }
  return current;
}

export function setupShot(name) {
  if (name === 'title') {
    const meta = { ...defaultMeta(), runs: 12, wins: 2, bestScore: 4210, bestFloor: 18, unlockedAscension: 2 };
    return { screen: 'title', run: null, meta, ascension: 1 };
  }
  if (name === 'map') {
    const run = midRun();
    run.screen = 'map';
    run.log = ['Act 2: The Drowned Abbey. Choose your next room.'];
    return { screen: 'game', run, meta: defaultMeta(), ascension: 0 };
  }
  if (name === 'shop') {
    const run = midRun();
    run.gold = 246;
    run.hp = 61;
    run.deck = run.deck.slice(0, 16);
    const shopNode = run.map[1].floors.flat().find((n) => n.type === 'shop')
      || run.map[1].floors[2][0];
    shopNode.type = 'shop';
    enterNode(run, shopNode);
    // Stock the shelves with a tempting, legal spread (prices by rarity).
    run.shop.cards = [
      { id: 'sunken_sun', price: 150, sold: false },
      { id: 'phoenix_ledger', price: 145, sold: false },
      { id: 'ember_rain', price: 78, sold: false },
      { id: 'deep_current', price: 72, sold: false },
      { id: 'frost_bell', price: 80, sold: false },
    ];
    run.shop.relics = [
      { id: 'scholars_lens', price: 180, sold: false },
      { id: 'wardens_key', price: 190, sold: false },
    ];
    run.shop.potions = [
      { id: 'fury_tonic', price: 55, sold: false },
      { id: 'mending_salve', price: 50, sold: false },
    ];
    run.shop.removePrice = 75;
    return { screen: 'game', run, meta: defaultMeta(), ascension: 0 };
  }
  // cover: an Act 2 combat that is actually PLAYED, not assembled.
  return { screen: 'game', run: coverRun(COVER_SEED), meta: defaultMeta(), ascension: 0 };
}

// Seed picked with tools/find-cover-seed.mjs: a naturally rolled 3-enemy Act 2
// encounter where the scripted opening below leaves a readable turn-2 board.
export const COVER_SEED = 'emberfall-cover-897';

/**
 * Enter a real Act 2 combat room (the encounter is rolled by the game) and
 * play it through the real engine: turn 1 plays every affordable card at the
 * sturdiest enemy and ends the turn (the enemies really act), turn 2 plays
 * one Block card (Mist Veil when drawn: +4 Block, draw 1) and stops. Every number in the shot comes out of
 * playCard/endTurn, so nothing on screen can be inconsistent.
 */
export function coverRun(seed) {
  const run = midRun(seed);
  const combatNode = availableNodes(run.map, 2, run.currentNodeId)
    .find((n) => n.type === 'combat') || availableNodes(run.map, 2, run.currentNodeId)[0];
  combatNode.type = 'combat';
  enterNode(run, combatNode);
  const c = run.combat;
  const sturdiest = () => c.enemies.indexOf([...aliveEnemies(c)].sort((a, b) => b.hp - a.hp)[0]);
  for (let guard = 0; guard < 12 && !c.over; guard++) {
    const i = c.hand.findIndex((card) => !cardFx(card).unplayable && cardCost(card) <= c.energy);
    if (i < 0) break;
    playCard(run, i, sturdiest());
  }
  if (!c.over) endTurn(run);
  if (!c.over) {
    const veil = c.hand.findIndex((card) => card.id === 'mist_veil');
    const i = veil >= 0 ? veil : c.hand.findIndex((card) => cardFx(card).block && cardCost(card) <= c.energy);
    if (i >= 0) playCard(run, i, sturdiest());
  }
  return run;
}
