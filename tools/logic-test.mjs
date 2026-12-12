// EMBERFALL DECK — logic tests: imports the real game modules in Node and
// verifies combat math, statuses, intents, deck cycling, map connectivity,
// rewards, shop/rest/event flow and save validation. No DOM involved.
import { RNG, dailySeed } from '../game/src/rng.js';
import { CARDS, COLLECTIBLE, CURSE_IDS, STARTER_DECK, makeCard, rollCardRewards } from '../game/src/cards.js';
import { ENEMIES, ELITES, BOSSES, makeEnemy, intentDamage, intentPerHit, intentLabel, rollEncounter } from '../game/src/enemies.js';
import { RELIC_LIST, POTION_LIST } from '../game/src/relics.js';
import { EVENTS } from '../game/src/events.js';
import { genRunMap, allReachable, availableNodes } from '../game/src/map_gen.js';
import { createRun, validateMeta, scoreRun, ASCENSIONS } from '../game/src/state.js';
import { startCombat, playCard, endTurn, drawCards, attackDamage, usePotion, aliveEnemies } from '../game/src/combat.js';
import { enterNode, claimReward, finishCombatVictory, genShop, buyShopCard, restHeal, chooseEvent, pickerChoose } from '../game/src/run_flow.js';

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
  e.moveIndex = 1; e.intent = e.def.pattern[1]; // atk 10
  const base = intentDamage(e);
  e.statuses = { chill: 2 };
  const chilled = intentDamage(e);
  e.statuses = { frail: 1 };
  const frailed = intentDamage(e);
  check('intent damage: chill -4, frail -25%', base === 10 && chilled === 6 && frailed === 7, `(${base}/${chilled}/${frailed})`);
}
// ---- Regression tests for the independent audit's four defects ----
const harmless = (run) => run.combat.enemies.forEach((e) => { e.intent = { kind: 'block', block: 1 }; e.def = { ...e.def, pattern: [{ kind: 'block', block: 1 }] }; });
function duel(seed, def, moveIndex, relics = []) {
  const run = createRun(seed, 0);
  run.relics.push(...relics);
  run.screen = 'combat';
  startCombat(run, 'combat');
  const e = makeEnemy(def, new RNG(seed + '-e'), 1, 0);
  e.hp = 200; e.maxHp = 200; e.moveIndex = moveIndex; e.intent = e.def.pattern[moveIndex];
  run.combat.enemies = [e];
  return { run, c: run.combat, e };
}
// (a) Brass Lantern: 6 Block is really there on turn 1 and absorbs the first hit
{
  const { run, c, e } = duel('reg-a', ENEMIES.ash_hound, 0, ['brass_lantern']); // atk 6
  check('REG a1: Brass Lantern gives 6 Block on turn 1', c.turn === 1 && c.playerBlock === 6, `(block ${c.playerBlock})`);
  const hp = run.hp;
  c.hand = [];
  endTurn(run);
  check('REG a2: Brass Lantern Block absorbs the turn-1 attack (6 atk vs 6 Block = 0 HP lost)', run.hp === hp, `(hp ${hp}->${run.hp})`);
  check('REG a3: Brass Lantern is turn 1 only (turn 2 Block 0)', c.turn === 2 && c.playerBlock === 0);
  const both = duel('reg-a2', ENEMIES.ash_hound, 0, ['brass_lantern', 'wardens_key']);
  check("REG a4: Brass Lantern + Warden's Key stack to 8 on turn 1", both.c.playerBlock === 8, `(block ${both.c.playerBlock})`);
  both.c.hand = []; endTurn(both.run);
  check("REG a5: Warden's Key alone gives 2 on turn 2", both.c.playerBlock === 2);
  const none = duel('reg-a3', ENEMIES.ash_hound, 0);
  check('REG a6: no relic -> 0 Block on turn 1', none.c.playerBlock === 0);
}
// (b) Exposed on the player raises enemy hits by 50% and the pill says so
{
  const { run, c, e } = duel('reg-b', ENEMIES.lantern_eater, 1); // hex Exposed 1, then atk 10
  c.hand = []; endTurn(run); // hex lands
  check('REG b1: enemy hex applies Exposed 1 to the player', c.playerStatuses.exposed === 1 && e.intent.dmg === 10);
  check('REG b2: intent pill shows the Exposed damage (10 -> 15)', intentPerHit(e, 0, c.playerStatuses) === 15 && intentLabel(e, 0, c.playerStatuses) === '\u2694 15', `(${intentLabel(e, 0, c.playerStatuses)})`);
  const hp = run.hp;
  c.hand = []; endTurn(run);
  check('REG b3: Exposed player really takes 15 from a 10 attack', run.hp === hp - 15, `(hp ${hp}->${run.hp})`);
  check('REG b4: Exposed 1 expires after the enemy round it amplified', !c.playerStatuses.exposed);
  // multi-hit: pill per-hit x hits equals real HP loss
  const m = duel('reg-b2', ENEMIES.cinder_imp, 1); // atk 3x2
  m.c.playerStatuses.exposed = 1;
  const hp2 = m.run.hp;
  m.c.hand = []; endTurn(m.run);
  check('REG b5: multi-hit vs Exposed player: 3x2 -> 4x2 = 8, pill total = real loss', hp2 - m.run.hp === 8 && intentPerHit({ ...m.e, intent: m.e.def.pattern[1] }, 0, { exposed: 1 }) === 4, `(lost ${hp2 - m.run.hp})`);
}
// (b) Chill on the player weakens the player's attacks by 2 per stack
{
  const { run, c, e } = duel('reg-b3', ENEMIES.tide_revenant, 0); // atk 6 + Chill 1
  const hp = run.hp;
  c.hand = []; endTurn(run);
  check('REG b6: Cold Grasp hits for 6 and leaves Chill 1 on the player', run.hp === hp - 6 && c.playerStatuses.chill === 1);
  harmless(run);
  c.hand = [makeCard('ember_jab')]; c.energy = 3;
  const ehp = e.hp;
  playCard(run, 0, 0);
  check('REG b7: Chilled player deals 6 - 2 = 4 with Ember Jab', ehp - e.hp === 4, `(dealt ${ehp - e.hp})`);
  c.hand = []; endTurn(run);
  check('REG b8: Chill 1 expires after the player turn it weakened', !c.playerStatuses.chill);
  check('REG b9: attackDamage chill -2/stack, never negative', attackDamage(10, { chill: 2 }, {}) === 6 && attackDamage(3, { chill: 5 }, {}) === 0);
}
// (c) Frail 1 on the player lasts one full player turn
{
  const { run, c, e } = duel('reg-c', ENEMIES.drowned_acolyte, 1); // hex Frail 1
  c.hand = []; endTurn(run);
  check('REG c1: Frail 1 is still on the player when their turn starts', c.playerStatuses.frail === 1, `(frail ${c.playerStatuses.frail})`);
  harmless(run);
  c.hand = [makeCard('ember_jab'), makeCard('ember_jab')]; c.energy = 3;
  let ehp = e.hp;
  playCard(run, 0, 0);
  check('REG c2: Frail player deals floor(6 x 0.75) = 4', ehp - e.hp === 4, `(dealt ${ehp - e.hp})`);
  ehp = e.hp; playCard(run, 0, 0);
  check('REG c3: Frail lasts the whole turn (second attack also 4)', ehp - e.hp === 4);
  c.hand = []; endTurn(run);
  check('REG c4: Frail 1 gone on the following turn', !c.playerStatuses.frail);
  c.hand = [makeCard('ember_jab')]; c.energy = 3; e.block = 0; ehp = e.hp;
  playCard(run, 0, 0);
  check('REG c5: damage back to 6 once Frail expired', ehp - e.hp === 6);
  const two = duel('reg-c2', ENEMIES.shade_ferryman, 0); // hex Frail 2
  two.c.hand = []; endTurn(two.run);
  harmless(two.run);
  const t1 = two.c.playerStatuses.frail;
  two.c.hand = []; endTurn(two.run);
  const t2 = two.c.playerStatuses.frail;
  two.c.hand = []; endTurn(two.run);
  check('REG c6: Frail 2 covers exactly two player turns (2 -> 1 -> gone)', t1 === 2 && t2 === 1 && !two.c.playerStatuses.frail, `(${t1}/${t2}/${two.c.playerStatuses.frail})`);
}
// (d) Coral Brute's Briars retaliate against attack cards
{
  const { run, c, e } = duel('reg-d', ENEMIES.coral_brute, 3); // buff Briars 3
  c.hand = []; endTurn(run);
  check('REG d1: Grows Spines gives the Coral Brute Briars 3', e.statuses.briars === 3);
  harmless(run);
  c.hand = [makeCard('ember_jab'), makeCard('tide_ward'), makeCard('ember_jab')]; c.energy = 3;
  let hp = run.hp; let ehp = e.hp;
  playCard(run, 0, 0);
  check('REG d2: attacking into Briars costs the player 3 HP (and the hit still lands)', hp - run.hp === 3 && ehp - e.hp === 6, `(lost ${hp - run.hp})`);
  playCard(run, 0, null); // Tide Ward +5 Block
  hp = run.hp;
  playCard(run, 0, 0);
  check('REG d3: Block absorbs Briars (5 Block -> 2, no HP lost)', run.hp === hp && c.playerBlock === 2, `(block ${c.playerBlock})`);
  run.potions = ['ember_flask']; hp = run.hp;
  usePotion(run, 0, 0);
  check('REG d4: potions do not trigger Briars', run.hp === hp);
  const lethal = duel('reg-d2', ENEMIES.coral_brute, 0);
  lethal.e.statuses.briars = 3; lethal.run.hp = 2;
  lethal.c.hand = [makeCard('ember_jab')]; lethal.c.energy = 3;
  playCard(lethal.run, 0, 0);
  check('REG d5: Briars can be lethal -> defeat, HP clamped to 0', lethal.c.over && !lethal.c.won && lethal.run.hp === 0);
}
// Pill == real damage even when another enemy hexes earlier in the same round
{
  const { run, c } = duel('reg-e', ENEMIES.bell_witch, 0); // hex Exposed 2
  const hound = makeEnemy(ENEMIES.ash_hound, new RNG('reg-e-h'), 1, 0);
  hound.moveIndex = 1; hound.intent = hound.def.pattern[1]; // atk 8
  c.enemies.push(hound);
  const pill = intentDamage(hound, 0, c.playerStatuses);
  const hp = run.hp;
  c.hand = []; endTurn(run);
  check('REG e1: hex cast this round lands after all enemies act (pill 8 == HP lost 8)', pill === 8 && hp - run.hp === 8 && c.playerStatuses.exposed === 2, `(pill ${pill}, lost ${hp - run.hp})`);
}
// Burn/Venom finishing the last enemy at end of turn must end the combat
{
  const { run, c, e } = duel('reg-g', ENEMIES.ash_hound, 0);
  e.hp = 3; e.statuses = { burn: 5 };
  const hp = run.hp;
  c.hand = []; endTurn(run);
  check('REG g1: last enemy dying to Burn at end of turn wins the combat (no empty next turn)', c.over && c.won && c.turn === 1 && run.hp === hp);
}
// Second audit: deck grid always fits, map guarantees hold, ascension text is true
{
  const { deckGridLayout } = await import('../game/src/render_screens.js');
  let fits = true;
  for (let n = 1; n <= 60; n++) {
    const g = deckGridLayout(n);
    const rows = Math.ceil(n / g.cols);
    const bottom = g.startY + rows * (g.cardH + 8) - 8;
    const right = g.startX + g.cols * (g.cardW + 8) - 8;
    if (g.startY < 85.9 || bottom > 424.1 || g.startX < 39.9 || right > 1240.1 || g.cardW < 40) fits = false;
  }
  check('REG h1: deck viewer/picker lays out 1..60 cards fully inside the canvas, above the button', fits);
  let missing = 0;
  for (let s = 0; s < 500; s++) {
    for (const act of genRunMap(new RNG('guar-' + s))) {
      const types = new Set(act.floors.flat().map((n) => n.type));
      for (const t of ['shop', 'rest', 'event', 'treasure']) if (!types.has(t)) missing++;
    }
  }
  check('REG h2: every act of 500 maps has a shop, rest, event and treasure', missing === 0, `missing ${missing}`);
  const e = makeEnemy(ENEMIES.ash_hound, new RNG('asc'), 1, 2);
  e.intent = { kind: 'attack', dmg: 10, hits: 1 }; e.statuses = {};
  check('REG h3: ascension 2 text says +2 and a 10 attack shows 12', /\+2 harder/.test(ASCENSIONS[2].desc) && intentDamage(e, 2, {}) === 12);
}
// Minor audit items
{
  const run = createRun('reg-f', 3);
  const i = run.deck.findIndex((x) => x.id === 'heavy_chain');
  run.picker = { mode: 'upgrade', returnScreen: 'rest' };
  check('REG f1: curses cannot be upgraded through the picker', pickerChoose(run, i) === false && !run.deck[i].up);
  check('REG f2: meta wins clamped to runs', validateMeta({ runs: 2, wins: 9 }).wins === 2);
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
