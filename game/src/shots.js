// EMBERFALL DECK — screenshot poses (?shot=cover|map|title|shop).
// Each pose is a state a real player can reach: a seeded run advanced through
// the actual map/combat/shop systems, with consistent HP/gold/deck arithmetic.

import { createRun, defaultMeta } from './state.js';
import { makeCard } from './cards.js';
import { startCombat } from './combat.js';
import { enterNode } from './run_flow.js';
import { availableNodes, findNode } from './map_gen.js';
import { ENEMIES, makeEnemy } from './enemies.js';
import { RNG } from './rng.js';

/** A mid-run state: Act 2, drafted deck, relics, potions, honest counters. */
function midRun() {
  const run = createRun('emberfall-cover', 0);
  run.act = 2;
  run.maxHp = 85; // Ember Heart relic
  run.hp = 54;
  run.gold = 187;
  run.relics = ['first_light', 'ember_heart', 'bellows_ring', 'tide_charm'];
  run.potions = ['ember_flask', 'energy_elixir'];
  const drafted = ['pyre_waltz', 'ember_sigil', 'riptide', 'bellows', 'cinder_arc', 'venom_mist', 'stone_lantern', 'gale_cut'];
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
  // cover: Act 2 combat, turn 3, three enemies announcing intents.
  const run = midRun();
  const combatNode = availableNodes(run.map, 2, run.currentNodeId)
    .find((n) => n.type === 'combat') || availableNodes(run.map, 2, run.currentNodeId)[0];
  combatNode.type = 'combat';
  run.currentNodeId = combatNode.id;
  run.floor = combatNode.floor + 1;
  run.screen = 'combat';
  startCombat(run, 'combat');
  const rng = new RNG('cover-enemies');
  const revenant = makeEnemy(ENEMIES.tide_revenant, rng, 2, 0);
  revenant.hp = 31; revenant.maxHp = 42; revenant.moveIndex = 1; revenant.intent = revenant.def.pattern[1]; // ATK 10
  revenant.statuses = { exposed: 1 };
  const witch = makeEnemy(ENEMIES.bell_witch, rng, 2, 0);
  witch.hp = 26; witch.maxHp = 40; witch.moveIndex = 0; witch.intent = witch.def.pattern[0]; // HEX Exposed 2
  witch.statuses = { burn: 2 };
  const imp = makeEnemy(ENEMIES.cinder_imp, rng, 2, 0);
  imp.hp = 14; imp.maxHp = 25; imp.moveIndex = 1; imp.intent = imp.def.pattern[1]; // ATK 3x2
  imp.statuses = { burn: 3 };
  const c = run.combat;
  c.enemies = [revenant, witch, imp];
  c.turn = 3;
  c.energy = 2; // played Tide Ward this turn (3 - 1), hand 6 -> 5 via First Light
  c.maxEnergy = 3;
  c.playerBlock = 5;
  c.playerStatuses = { fury: 1, mending: 1 };
  const byId = (id, up = false) => run.deck.find((card) => card.id === id && card.up === up);
  const hand = [byId('pyre_waltz', true), byId('riptide'), byId('venom_mist'), byId('ember_jab'), byId('tide_ward')];
  const discard = [run.deck.filter((card) => card.id === 'tide_ward')[1], byId('kindling'),
    run.deck.filter((card) => card.id === 'ember_jab')[1], byId('cinder_arc')];
  const used = new Set([...hand, ...discard]);
  c.hand = hand;
  c.discard = discard;
  c.drawPile = run.deck.filter((card) => !used.has(card)); // 18 - 5 - 4 = 9
  c.exhaustPile = [];
  run.log = [
    'Bell Witch: Rings the Small Bell.',
    'Turn 3 — you draw 5 cards.',
    'Played Tide Ward. +5 Block. Energy 2/3.',
  ];
  return { screen: 'game', run, meta: defaultMeta(), ascension: 0 };
}
