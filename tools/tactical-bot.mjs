// EMBERFALL DECK — tactical bot: plays whole seeded runs through the real
// game modules the way a careful player would (block what the intent pills
// announce, kill what can be killed, rest when hurt, draft for the deck).
// It answers one question honestly: can a run be WON? Usage:
//   node tools/tactical-bot.mjs [runs=40] [ascension=0]
import { CARDS, cardFx, cardCost } from '../game/src/cards.js';
import { intentDamage } from '../game/src/enemies.js';
import { POTIONS } from '../game/src/relics.js';
import { availableNodes } from '../game/src/map_gen.js';
import { createRun } from '../game/src/state.js';
import { playCard, endTurn, usePotion, attackDamage, aliveEnemies } from '../game/src/combat.js';
import {
  enterNode, claimReward, finishCombatVictory, completeCurrentNode, buyShopRelic, buyShopCard,
  payCardRemoval, pickerChoose, restHeal, restUpgradeStart, chooseEvent, claimTreasure,
} from '../game/src/run_flow.js';

const RUNS = Number(process.argv[2] || 40);
const ASC = Number(process.argv[3] || 0);
const RARITY = { rare: 3, uncommon: 2, common: 1, starter: 0, curse: -1 };

function incoming(run) {
  const c = run.combat;
  return aliveEnemies(c).reduce((a, e) => a + intentDamage(e, run.ascension, c.playerStatuses), 0);
}

/** Value of playing hand[i] now; returns {score, target}. */
function rate(run, i) {
  const c = run.combat;
  const inst = c.hand[i];
  const fx = cardFx(inst);
  const cost = cardCost(inst);
  if (fx.unplayable || cost > c.energy) return null;
  const alive = aliveEnemies(c);
  const need = Math.max(0, incoming(run) - c.playerBlock);
  let score = 0;
  let target = null;
  const hits = fx.hits || 1;
  const base = fx.dmgFromBlock ? Math.max(4, c.playerBlock) + (fx.dmgBonus || 0) : (fx.dmg || 0);
  if (base) {
    const dmgOn = (e) => {
      const per = attackDamage(base, c.playerStatuses, e.statuses);
      const thorn = Math.max(0, (e.statuses.briars || 0) * hits - c.playerBlock);
      return Math.max(0, Math.min(e.hp + e.block, per * hits) - e.block) - thorn * 1.5;
    };
    if (fx.aoe) score += alive.reduce((a, e) => a + dmgOn(e), 0);
    else {
      let best = -1e9;
      for (const e of alive) {
        const per = attackDamage(base, c.playerStatuses, e.statuses) * hits;
        const kills = per >= e.hp + e.block;
        const v = dmgOn(e) + (kills ? 6 + intentDamage(e, run.ascension, c.playerStatuses) * 1.2 : 0)
          + intentDamage(e, run.ascension, c.playerStatuses) * 0.05 - e.hp * 0.01;
        if (v > best) { best = v; target = c.enemies.indexOf(e); }
      }
      score += best;
    }
  }
  if (fx.block) score += Math.min(fx.block, need) * 1.5 + Math.max(0, fx.block - need) * 0.1;
  if (fx.foe) {
    const n = fx.aoe ? alive.length : 1;
    for (const [k, v] of Object.entries(fx.foe)) {
      score += n * v * ({ burn: 1.3, venom: 1.6, chill: 1.6, frail: 2.2, exposed: 2.2 }[k] || 1);
    }
    if (!fx.aoe && target == null) {
      target = c.enemies.indexOf([...alive].sort((a, b) => intentDamage(b, run.ascension) - intentDamage(a, run.ascension))[0]);
    }
  }
  if (fx.self) for (const [k, v] of Object.entries(fx.self)) score += v * ({ fury: 4, mending: 2, briars: 2 }[k] || 1);
  if (fx.power) score += 6;
  if (fx.draw) score += fx.draw * 2.5;
  if (fx.energy) score += fx.energy * 5;
  if (fx.energyNext) score += fx.energyNext * 3;
  if (fx.heal) score += Math.min(fx.heal, run.maxHp - run.hp) * 1.2;
  if (fx.loseHp) score -= fx.loseHp * (run.hp < 25 ? 4 : 1.2);
  return { score: score / Math.max(0.6, cost), target };
}

function fight(run) {
  const c = run.combat;
  let guard = 0;
  while (!c.over && guard++ < 400) {
    // Potions: use when the round would hurt badly or on elites/bosses.
    for (let p = run.potions.length - 1; p >= 0 && !c.over; p--) {
      const fx = POTIONS[run.potions[p]].fx;
      const danger = incoming(run) - c.playerBlock >= Math.min(14, run.hp * 0.4);
      const big = c.kind !== 'combat' || run.hp < run.maxHp * 0.45;
      if ((fx.block || fx.heal) ? (danger && (fx.block || run.hp < run.maxHp - 12)) : big) {
        const alive = aliveEnemies(c);
        const t = c.enemies.indexOf([...alive].sort((a, b) => b.hp - a.hp)[0]);
        usePotion(run, p, t);
      }
    }
    let played = true;
    while (played && !c.over) {
      played = false;
      let best = null;
      for (let i = 0; i < c.hand.length; i++) {
        const r = rate(run, i);
        if (r && r.score > 0.2 && (!best || r.score > best.score)) best = { ...r, i };
      }
      if (best && playCard(run, best.i, best.target).ok) played = true;
    }
    if (!c.over) endTurn(run);
  }
}

function draftValue(run, id) {
  const d = CARDS[id];
  const blocks = run.deck.filter((x) => CARDS[x.id].fx.block).length;
  let v = RARITY[d.rarity] * 2 + (d.fx.aoe ? 1.5 : 0) + (d.fx.draw ? 1 : 0) + (d.type === 'power' || d.fx.power ? 1.5 : 0);
  if (d.fx.block && blocks < run.deck.length * 0.4) v += 2;
  if (d.cost === 3) v -= 1;
  return v;
}

function playRun(seed) {
  const run = createRun(seed, ASC);
  let guard = 0;
  while (!['victory', 'defeat'].includes(run.screen) && guard++ < 800) {
    if (run.hp <= 0) { run.screen = 'defeat'; break; }
    if (run.screen === 'map') {
      const opts = availableNodes(run.map, run.act, run.currentNodeId);
      if (!opts.length) break;
      const frac = run.hp / run.maxHp;
      const pref = frac < 0.55 ? ['rest', 'treasure', 'shop', 'event', 'combat', 'elite', 'boss']
        : frac < 0.8 ? ['treasure', 'event', 'shop', 'combat', 'rest', 'elite', 'boss']
        : ['treasure', 'elite', 'combat', 'event', 'shop', 'rest', 'boss'];
      enterNode(run, [...opts].sort((a, b) => pref.indexOf(a.type) - pref.indexOf(b.type))[0]);
    } else if (run.screen === 'combat') {
      fight(run);
      if (run.combat.won) finishCombatVictory(run); else run.screen = 'defeat';
    } else if (run.screen === 'reward') {
      const ch = run.reward.choices.map((id, i) => ({ i, v: draftValue(run, id) })).sort((a, b) => b.v - a.v)[0];
      claimReward(run, run.deck.length >= 24 && ch.v < 5 ? -1 : ch.i);
    } else if (run.screen === 'rest') {
      if (run.hp < run.maxHp * 0.7) restHeal(run);
      else if (restUpgradeStart(run)) {
        const idx = run.deck.map((x, i) => ({ i, v: x.up ? -9 : RARITY[CARDS[x.id].rarity] })).sort((a, b) => b.v - a.v)[0].i;
        if (!pickerChoose(run, idx)) { run.screen = 'rest'; run.picker = null; }
      }
      completeCurrentNode(run);
    } else if (run.screen === 'shop') {
      run.shop.relics.forEach((_, i) => buyShopRelic(run, i));
      const pick = run.shop.cards.map((x, i) => ({ i, v: draftValue(run, x.id) })).sort((a, b) => b.v - a.v)[0];
      if (pick.v >= 5) buyShopCard(run, pick.i);
      if (payCardRemoval(run)) {
        const idx = run.deck.findIndex((x) => CARDS[x.id].rarity === 'curse');
        const starter = run.deck.findIndex((x) => x.id === 'ember_jab' && !x.up);
        pickerChoose(run, idx >= 0 ? idx : starter >= 0 ? starter : 0);
      }
      completeCurrentNode(run);
    } else if (run.screen === 'treasure') {
      claimTreasure(run);
      completeCurrentNode(run);
    } else if (run.screen === 'event') {
      chooseEvent(run, run.hp < run.maxHp * 0.5 ? run.event.choices.length - 1 : 0);
      if (run.screen === 'event') completeCurrentNode(run);
    } else break;
  }
  return run;
}

let wins = 0; let floors = 0; const acts = [0, 0, 0, 0];
for (let s = 0; s < RUNS; s++) {
  const run = playRun('tactical-' + s);
  const won = run.screen === 'victory';
  if (won) wins++;
  floors += run.stats.floorsClimbed;
  acts[won ? 3 : run.act - 1]++;
  console.log(`run ${String(s).padStart(2)}: ${won ? 'VICTORY' : 'defeat '} floors ${String(run.stats.floorsClimbed).padStart(2)}/18 hp ${Math.max(0, run.hp)}/${run.maxHp} deck ${run.deck.length} relics ${run.relics.length}`);
}
console.log(`\nTACTICAL BOT (ascension ${ASC}): ${wins}/${RUNS} victories (${(wins / RUNS * 100).toFixed(0)}%), avg floors ${(floors / RUNS).toFixed(1)}/18`);
console.log(`died in act 1: ${acts[0]}, act 2: ${acts[1]}, act 3: ${acts[2]}, won: ${acts[3]}`);
