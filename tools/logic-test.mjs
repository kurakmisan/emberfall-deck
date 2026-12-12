// EMBERFALL DECK — logic tests: imports the real game modules in Node and
// verifies combat math, statuses, intents, deck cycling, map connectivity,
// rewards, shop/rest/event flow and save validation. No DOM involved.
import { RNG, dailySeed } from '../game/src/rng.js';
import { CARDS, COLLECTIBLE, CURSE_IDS, STARTER_DECK, makeCard, rollCardRewards } from '../game/src/cards.js';
import { ENEMIES, ELITES, BOSSES, makeEnemy, intentDamage, rollEncounter } from '../game/src/enemies.js';
import { RELIC_LIST, POTION_LIST } from '../game/src/relics.js';
import { EVENTS } from '../game/src/events.js';
import { genRunMap, allReachable, availableNodes } from '../game/src/map_gen.js';
import { createRun, validateMeta, scoreRun } from '../game/src/state.js';
import { startCombat, playCard, endTurn, drawCards, attackDamage, usePotion, aliveEnemies } from '../game/src/combat.js';
import { enterNode, claimReward, finishCombatVictory, genShop, buyShopCard, restHeal, chooseEvent } from '../game/src/run_flow.js';

let pass = 0;
let fail = 0;
function check(name, cond, extra = '') {
  if (cond) { pass++; console.log('PASS', name, extra); }
  else { fail++; console.log('FAIL', name, extra); }
}

// Content depth
check('44 collectible cards', COLLECTIBLE.length === 44, `(${COLLECTIBLE.length})`);
check('3 curses', CURSE_IDS.length === 3);
check('starter deck is 10', STARTER_DECK.length === 10);
check('12 enemies, 3 elites, 3 bosses', Object.keys(ENEMIES).length === 12 && Object.keys(ELITES).length === 3 && Object.keys(BOSSES).length === 3);
check('14 relics, 7 potions, 8 events', RELIC_LIST.length === 14 && POTION_LIST.length === 7 && EVENTS.length === 8);
check('every card has upgrade text or is a curse', Object.values(CARDS).every((c) => c.rarity === 'curse' || c.upText.length > 0));
check('card costs within 0-3', Object.values(CARDS).every((c) => c.cost >= 0 && c.cost <= 3));

// RNG determinism
const r1 = new RNG('seed-a');
const r2 = new RNG('seed-a');
check('seeded RNG deterministic', [r1.next(), r1.next()].join() === [r2.next(), r2.next()].join());
check('daily seed format', /^daily-\d{4}-\d{2}-\d{2}$/.test(dailySeed(new Date(2026, 11, 12))));

// Map: 3 acts x 6 floors, everything reachable, boss reachable, types present
for (const seed of ['alpha', 'beta-2', 'gamma-99', 'daily-2026-12-12']) {
  const map = genRunMap(new RNG(seed));
  const ok = map.length === 3 && map.every((a) => a.floors.length === 6 && allReachable(a) && a.boss.type === 'boss');
  check(`map ${seed}: 3 acts, 18 floors, all nodes + boss reachable`, ok);
  const types = new Set(map.flatMap((a) => a.floors.flat().map((n) => n.type)));
  check(`map ${seed}: all 7 room types present`, ['combat', 'elite', 'event', 'shop', 'rest', 'treasure', 'boss'].every((t) => types.has(t)), [...types].join(','));
}

// Combat setup
function freshCombat(seed = 'logic-1') {
  const run = createRun(seed, 0);
  run.screen = 'combat';
  startCombat(run, 'combat');
  return run;
}
{
  const run = freshCombat();
  const c = run.combat;
  check('combat: hand 5, energy 3/3, draw pile 5', c.hand.length === 5 && c.energy === 3 && c.drawPile.length === 5,
    `(hand ${c.hand.length}, energy ${c.energy}, draw ${c.drawPile.length})`);
  check('combat: 1-3 enemies with intents', c.enemies.length >= 1 && c.enemies.length <= 3 && c.enemies.every((e) => e.intent));
}
// Attack math: fury / frail / exposed
check('attackDamage base', attackDamage(10, {}, {}) === 10);
check('attackDamage fury+2', attackDamage(10, { fury: 2 }, {}) === 12);
check('attackDamage frail -25%', attackDamage(10, { frail: 1 }, {}) === 7);
check('attackDamage exposed +50%', attackDamage(10, {}, { exposed: 1 }) === 15);
// Play a card: energy spent, enemy HP drops, card to discard
{
  const run = freshCombat('logic-2');
  const c = run.combat;
  c.hand = [makeCard('ember_jab')];
  c.energy = 3;
  const target = c.enemies[0];
  const hpBefore = target.hp;
  const res = playCard(run, 0, 0);
  check('play Ember Jab: ok, -1 energy, 6 dmg, discard+1',
    res.ok && c.energy === 2 && target.hp === hpBefore - 6 && c.discard.length === 1);
}
// Block absorbs, intent executes on end turn, energy refills, new hand
{
  const run = freshCombat('logic-3');
  const c = run.combat;
  c.enemies = [makeEnemy(ENEMIES.ash_hound, new RNG('x'), 1, 0)]; // pattern[?] force attack 7
  c.enemies[0].moveIndex = 0;
  c.enemies[0].intent = c.enemies[0].def.pattern[0];
  c.hand = [makeCard('tide_ward')];
  playCard(run, 0, null);
  const hpBefore = run.hp;
  endTurn(run);
  check('block absorbs intent (6 atk vs 5 block = -1 HP)', run.hp === hpBefore - 1, `(hp ${hpBefore}->${run.hp})`);
  check('new turn: energy refilled, hand 5, intent advanced',
    c.energy === 3 && c.hand.length === 5 && c.enemies[0].intent.dmg === 8);
}
// Burn ticks and halves; venom ticks and decays
{
  const run = freshCombat('logic-4');
  const c = run.combat;
  const e = makeEnemy(ENEMIES.coral_brute, new RNG('y'), 1, 0);
  e.hp = 40; e.maxHp = 40; e.moveIndex = 0; e.intent = e.def.pattern[0]; // block move
  e.statuses = { burn: 6, venom: 3 };
  c.enemies = [e];
  endTurn(run);
  check('burn 6 + venom 3 tick, burn halves to 3, venom to 2',
    e.hp === 31 && e.statuses.burn === 3 && e.statuses.venom === 2, `(hp ${e.hp})`);
}
// Chill + frail reduce intent damage
{
  const e = makeEnemy(ENEMIES.coral_brute, new RNG('z'), 1, 0);
  e.moveIndex = 1; e.intent = e.def.pattern[1]; // atk 12
  const base = intentDamage(e);
  e.statuses = { chill: 2 };
  const chilled = intentDamage(e);
  e.statuses = { frail: 1 };
  const frailed = intentDamage(e);
  check('intent damage: chill -4, frail -25%', base === 10 && chilled === 6 && frailed === 7, `(${base}/${chilled}/${frailed})`);
}
// Reshuffle discard into draw
{
  const run = freshCombat('logic-5');
  const c = run.combat;
  c.drawPile = [];
  c.discard = [makeCard('ember_jab'), makeCard('tide_ward'), makeCard('kindling')];
  c.hand = [];
  drawCards(run, 2);
  check('reshuffle: hand 2, draw 1, discard 0', c.hand.length === 2 && c.drawPile.length === 1 && c.discard.length === 0);
}
// Curse unplayable + end-of-turn bite
{
  const run = freshCombat('logic-6');
  const c = run.combat;
  c.hand = [makeCard('sodden_page')];
  const res = playCard(run, 0, null);
  const hpBefore = run.hp;
  // Make enemy harmless: block intent
  c.enemies.forEach((e) => { e.intent = { kind: 'block', block: 5 }; });
  endTurn(run);
  check('curse unplayable and bites 1 HP at end of turn', !res.ok && run.hp === hpBefore - 1);
}
// Potion works
{
  const run = freshCombat('logic-7');
  run.potions = ['ember_flask'];
  const target = run.combat.enemies[0];
  target.hp = 30;
  const res = usePotion(run, 0, 0);
  check('ember flask deals 14', res.ok && target.hp === 16 && run.potions.length === 0);
}
// Victory -> reward -> claim adds card, returns to map
{
  const run = createRun('logic-8', 0);
  const node = availableNodes(run.map, 1, null)[0];
  enterNode(run, node);
  run.combat.enemies.forEach((e) => { e.hp = 1; });
  run.combat.hand = [makeCard('cinder_arc')];
  run.combat.energy = 3;
  playCard(run, 0, null);
  check('AoE kill wins combat', run.combat.over && run.combat.won);
  finishCombatVictory(run);
  check('reward screen with 3 choices + gold', run.screen === 'reward' && run.reward.choices.length === 3 && run.reward.gold > 0);
  const deckBefore = run.deck.length;
  claimReward(run, 0);
  check('claim adds card, back to map, node done', run.deck.length === deckBefore + 1 && run.screen === 'map' && node.done);
}
// Reward rarity distribution sanity over many rolls
{
  const rng = new RNG('rarity');
  let rare = 0; let total = 0;
  for (let i = 0; i < 400; i++) for (const id of rollCardRewards(rng, 1, 3)) { total++; if (CARDS[id].rarity === 'rare') rare++; }
  check('act1 rare rate ~8% (3-15%)', rare / total > 0.03 && rare / total < 0.15, `(${(rare / total * 100).toFixed(1)}%)`);
}
// Shop: buy card deducts gold; cannot overspend
{
  const run = createRun('logic-9', 0);
  run.gold = 500;
  run.shop = genShop(run, new RNG('shop'));
  run.screen = 'shop';
  const price = run.shop.cards[0].price;
  const ok = buyShopCard(run, 0);
  check('shop buy card', ok && run.gold === 500 - price && run.deck.length === 11);
  run.gold = 0;
  check('shop refuses overspend', buyShopCard(run, 1) === false);
}
// Rest heal capped at max HP
{
  const run = createRun('logic-10', 0);
  run.hp = run.maxHp - 3;
  restHeal(run);
  check('rest heal capped', run.hp === run.maxHp && run.restUsed);
}
// Event choice has real consequence
{
  const run = createRun('logic-11', 0);
  run.hp = 40;
  const node = run.map[0].floors.flat().find((n) => n.type === 'event') || run.map[0].floors[1][0];
  node.type = 'event';
  enterNode(run, node);
  const before = JSON.stringify([run.hp, run.gold, run.deck.length, run.relics.length]);
  const result = chooseEvent(run, 0);
  const after = JSON.stringify([run.hp, run.gold, run.deck.length, run.relics.length]);
  check('event choice changes state', !!result && before !== after, `(${run.event.id})`);
}
// Encounters by act/kind
{
  const rng = new RNG('enc');
  check('boss encounter is the act boss', rollEncounter(rng, 3, 'boss')[0].id === 'keeper_ninth_flame');
  check('elite encounter includes an elite', rollEncounter(rng, 2, 'elite').some((d) => ELITES[d.id]));
}
// Ascension 3 adds curse; score parts sum to total
{
  const run = createRun('logic-12', 3);
  check('ascension 3 starts with Heavy Chain', run.deck.length === 11 && run.deck.some((c) => c.id === 'heavy_chain'));
  const s = scoreRun(run, true);
  const sum = Object.entries(s).filter(([k]) => k !== 'total').reduce((a, [, v]) => a + v, 0);
  check('score parts sum to total', sum === s.total, `(${s.total})`);
}
// Corrupt meta validation
{
  const m = validateMeta({ runs: 'x', wins: -5, bestScore: 1e999, unlockedAscension: 99, history: [{ score: 'a' }, { score: 100, seed: 5 }] });
  check('corrupt meta clamped', m.runs === 0 && m.wins === 0 && m.bestScore === 0 && m.unlockedAscension === 3 && m.history.length === 1);
  check('null meta -> defaults', validateMeta(null).runs === 0);
}
// Full simulated run: greedy bot climbs until victory/defeat (balance smoke)
{
  let wins = 0; let runs = 0; let floorsTotal = 0;
  for (let s = 0; s < 12; s++) {
    const run = createRun('bot-' + s, 0);
    runs++;
    let guard = 0;
    while (!['victory', 'defeat'].includes(run.screen) && guard++ < 600) {
      if (run.screen === 'map') {
        const opts = availableNodes(run.map, run.act, run.currentNodeId);
        if (!opts.length) break;
        const pref = run.hp < 30 ? ['rest', 'shop', 'event', 'treasure', 'combat', 'elite', 'boss']
          : ['elite', 'treasure', 'event', 'combat', 'shop', 'rest', 'boss'];
        enterNode(run, [...opts].sort((a, b) => pref.indexOf(a.type) - pref.indexOf(b.type))[0]);
      } else if (run.screen === 'combat') {
        const c = run.combat;
        let played = true;
        while (played && !c.over) {
          played = false;
          for (let i = 0; i < c.hand.length; i++) {
            const inst = c.hand[i];
            if (CARDS[inst.id].cost <= c.energy && !CARDS[inst.id].fx.unplayable) {
              const alive = aliveEnemies(c);
              const target = alive.length ? c.enemies.indexOf(alive.sort((a, b) => a.hp - b.hp)[0]) : null;
              if (playCard(run, i, target).ok) { played = true; break; }
            }
          }
        }
        if (!c.over) endTurn(run);
        if (c.over && c.won) finishCombatVictory(run);
        else if (c.over) run.screen = 'defeat';
      } else if (run.screen === 'reward') {
        claimReward(run, 0);
        if (run.screen === 'victory') break;
      } else if (run.screen === 'rest') {
        if (run.hp < run.maxHp * 0.75) restHeal(run);
        run.restUsed = true;
        // leave via completeCurrentNode equivalent
        const { completeCurrentNode } = await import('../game/src/run_flow.js');
        completeCurrentNode(run);
      } else if (run.screen === 'shop' || run.screen === 'treasure') {
        const { completeCurrentNode, claimTreasure } = await import('../game/src/run_flow.js');
        if (run.screen === 'treasure') claimTreasure(run);
        completeCurrentNode(run);
      } else if (run.screen === 'event') {
        chooseEvent(run, 0);
        if (run.screen === 'event') {
          const { completeCurrentNode } = await import('../game/src/run_flow.js');
          completeCurrentNode(run);
        }
      } else break;
      if (run.hp <= 0) run.screen = 'defeat';
    }
    floorsTotal += run.stats.floorsClimbed;
    if (run.screen === 'victory') wins++;
    console.log(`  bot run ${s}: ${run.screen}, floors ${run.stats.floorsClimbed}/18, hp ${Math.max(0, run.hp)}, deck ${run.deck.length}`);
  }
  check('greedy bot reaches deep floors (avg >= 6)', floorsTotal / runs >= 6, `(avg ${(floorsTotal / runs).toFixed(1)}, wins ${wins}/${runs})`);
}

console.log(`\nLOGIC TESTS: ${pass} passed, ${fail} failed, ${pass + fail} total`);
process.exit(fail ? 1 : 0);
