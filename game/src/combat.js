// EMBERFALL DECK — combat engine: energy, hand, piles, block, 8 statuses,
// enemy intents executed in order, potions, relic hooks. Pure logic, no DOM:
// every function returns visual events the renderer turns into floaters/sound.

import { cardFx, cardCost, cardName, rollCardRewards } from './cards.js';
import { rollEncounter, makeEnemy, advanceIntent, intentDamage, intentPerHit } from './enemies.js';
import { POTIONS, rollPotion, rollRelicOffers } from './relics.js';
import { logLine } from './state.js';

export function hasRelic(run, id) { return run.relics.includes(id); }
export function aliveEnemies(combat) { return combat.enemies.filter((e) => e.hp > 0); }

export function startCombat(run, kind) {
  const rng = run.rng.fork('combat-' + run.act + '-' + run.stats.floorsClimbed + '-' + run.stats.combatsWon);
  const defs = rollEncounter(rng, run.act, kind);
  const combat = {
    kind, turn: 0, energy: 0, maxEnergy: 3, energyNext: 0,
    enemies: defs.map((d) => makeEnemy(d, rng, run.act, run.ascension)),
    drawPile: rng.shuffle([...run.deck]), hand: [], discard: [], exhaustPile: [],
    playerBlock: 0, playerStatuses: {}, powers: [], over: false, won: false,
    cardsPlayedThisTurn: 0,
  };
  run.combat = combat;
  const events = [];
  if (hasRelic(run, 'bellows_ring')) combat.playerStatuses.fury = 1;
  if (hasRelic(run, 'briar_crown')) combat.playerStatuses.briars = 3;
  if (hasRelic(run, 'smouldering_idol')) for (const e of combat.enemies) addStatus(e.statuses, 'burn', 2);
  logLine(run, kind === 'boss' ? `👑 ${combat.enemies[0].name} bars the way!`
    : kind === 'elite' ? `☠ Elite: ${combat.enemies.map((e) => e.name).join(' + ')}`
    : `⚔ ${combat.enemies.map((e) => e.name).join(' + ')}`);
  startPlayerTurn(run, events);
  return events;
}

export function addStatus(statuses, key, n) {
  statuses[key] = (statuses[key] || 0) + n;
  if (statuses[key] <= 0) delete statuses[key];
}

/** Draw n cards, reshuffling the discard pile into the draw pile when empty. */
export function drawCards(run, n, events = []) {
  const c = run.combat;
  for (let i = 0; i < n; i++) {
    if (!c.drawPile.length) {
      if (!c.discard.length) break;
      c.drawPile = run.rng.shuffle([...c.discard]);
      c.discard = [];
      events.push({ kind: 'reshuffle' });
      logLine(run, 'Discard pile reshuffled into the draw pile.');
    }
    if (c.hand.length >= 10) { c.discard.push(c.drawPile.pop()); continue; }
    c.hand.push(c.drawPile.pop());
  }
  return events;
}

function tickDamageStatuses(run, statuses, applyDamage, events, who) {
  if (statuses.burn) {
    const dmg = statuses.burn;
    applyDamage(dmg);
    events.push({ kind: 'statusDmg', who, status: 'burn', amount: dmg });
    statuses.burn = Math.floor(statuses.burn / 2);
    if (!statuses.burn) delete statuses.burn;
  }
  if (statuses.venom) {
    const dmg = statuses.venom;
    applyDamage(dmg);
    events.push({ kind: 'statusDmg', who, status: 'venom', amount: dmg });
    addStatus(statuses, 'venom', -1);
  }
}

export function startPlayerTurn(run, events = []) {
  const c = run.combat;
  c.turn++;
  c.cardsPlayedThisTurn = 0;
  // Block resets each turn; relic Block is granted after the reset so it
  // survives: Warden's Key every turn, Brass Lantern on the opening turn.
  c.playerBlock = (hasRelic(run, 'wardens_key') ? 2 : 0)
    + (c.turn === 1 && hasRelic(run, 'brass_lantern') ? 6 : 0);
  // Mending heals, Burn/Venom bite, at the start of your turn.
  if (c.playerStatuses.mending) {
    const heal = Math.min(c.playerStatuses.mending, run.maxHp - run.hp);
    run.hp += heal;
    events.push({ kind: 'heal', who: 'player', amount: heal });
    addStatus(c.playerStatuses, 'mending', -1);
  }
  tickDamageStatuses(run, c.playerStatuses, (d) => { run.hp -= d; }, events, 'player');
  if (checkDefeat(run, events)) return events;
  c.energy = c.maxEnergy + c.energyNext + (c.turn === 1 && hasRelic(run, 'second_breath') ? 1 : 0);
  c.energyNext = 0;
  for (const p of c.powers) {
    const burn = p === 'emberSigil2' ? 2 : p === 'emberSigil' ? 1 : 0;
    if (burn) for (const e of aliveEnemies(c)) addStatus(e.statuses, 'burn', burn);
  }
  drawCards(run, 5 + (c.turn === 1 && hasRelic(run, 'first_light') ? 1 : 0), events);
  return events;
}

/** Attack damage after Fury, Frail, Chill (attacker) and Exposed (defender). */
export function attackDamage(base, attackerStatuses, defenderStatuses) {
  let dmg = base + (attackerStatuses.fury || 0);
  if (attackerStatuses.frail) dmg = Math.floor(dmg * 0.75);
  dmg = Math.max(0, dmg - (attackerStatuses.chill || 0) * 2);
  if (defenderStatuses.exposed) dmg = Math.floor(dmg * 1.5);
  return Math.max(0, dmg);
}

export function damageEnemy(run, enemy, amount, events, { ignoreBlock = false } = {}) {
  if (enemy.hp <= 0) return 0;
  let remaining = amount;
  let blocked = 0;
  if (!ignoreBlock && enemy.block > 0) {
    blocked = Math.min(enemy.block, remaining);
    enemy.block -= blocked;
    remaining -= blocked;
  }
  enemy.hp -= remaining;
  enemy.flash = 1;
  run.stats.damageDealt += remaining;
  events.push({ kind: 'dmg', who: enemy, amount: remaining, blocked });
  if (enemy.hp <= 0) {
    enemy.hp = 0;
    events.push({ kind: 'death', who: enemy });
    logLine(run, `${enemy.name} is extinguished.`);
  }
  return remaining;
}

export function damagePlayer(run, amount, events, source = null) {
  const c = run.combat;
  let remaining = amount;
  let blocked = 0;
  if (c.playerBlock > 0) {
    blocked = Math.min(c.playerBlock, remaining);
    c.playerBlock -= blocked;
    remaining -= blocked;
  }
  run.hp -= remaining;
  events.push({ kind: 'dmg', who: 'player', amount: remaining, blocked });
  if (source && c.playerStatuses.briars && source.hp > 0) {
    damageEnemy(run, source, c.playerStatuses.briars, events, { ignoreBlock: true });
  }
  return remaining;
}

function checkDefeat(run, events) {
  if (run.hp <= 0 && run.combat && !run.combat.over) {
    run.hp = 0;
    run.combat.over = true;
    run.combat.won = false;
    events.push({ kind: 'defeat' });
  }
  return run.combat?.over && !run.combat.won;
}
function checkVictory(run, events) {
  const c = run.combat;
  if (!c.over && aliveEnemies(c).length === 0) {
    c.over = true;
    c.won = true;
    events.push({ kind: 'victory' });
    if (hasRelic(run, 'tide_charm')) run.hp = Math.min(run.maxHp, run.hp + 4);
  }
  return c.over && c.won;
}

/** Play hand[handIndex] at enemies[targetIndex] (target may be null for AoE/self). */
export function playCard(run, handIndex, targetIndex = null) {
  const c = run.combat;
  const inst = c.hand[handIndex];
  if (!inst || c.over) return { ok: false, reason: 'No card there.', events: [] };
  const fx = cardFx(inst);
  if (fx.unplayable) return { ok: false, reason: cardName(inst) + ' is unplayable.', events: [] };
  const cost = cardCost(inst);
  if (cost > c.energy) return { ok: false, reason: 'Not enough Energy.', events: [] };
  const alive = aliveEnemies(c);
  let target = targetIndex != null ? c.enemies[targetIndex] : null;
  if ((fx.dmg || fx.dmgFromBlock || fx.foe) && !fx.aoe && !fx.randomHit) {
    if (!target || target.hp <= 0) target = alive[0];
    if (!target) return { ok: false, reason: 'No target.', events: [] };
  }
  c.energy -= cost;
  c.hand.splice(handIndex, 1);
  c.cardsPlayedThisTurn++;
  run.stats.cardsPlayed++;
  const events = [{ kind: 'card', name: cardName(inst), element: inst.id }];
  logLine(run, `Played ${cardName(inst)}.`);

  const targets = fx.aoe ? aliveEnemies(c) : target ? [target] : [];
  if (fx.self) for (const [k, v] of Object.entries(fx.self)) {
    addStatus(c.playerStatuses, k, v);
    events.push({ kind: 'status', who: 'player', status: k, amount: v });
  }
  if (fx.power && typeof fx.power === 'string') c.powers.push(fx.power);
  if (fx.block) { c.playerBlock += fx.block; events.push({ kind: 'block', who: 'player', amount: fx.block }); }
  if (fx.heal) {
    const heal = Math.min(fx.heal, run.maxHp - run.hp);
    run.hp += heal;
    events.push({ kind: 'heal', who: 'player', amount: heal });
  }
  if (fx.loseHp) { run.hp -= fx.loseHp; events.push({ kind: 'dmg', who: 'player', amount: fx.loseHp, blocked: 0 }); }
  if (fx.gold) { run.gold += fx.gold; run.stats.goldEarned += fx.gold; }
  if (fx.energy) c.energy += fx.energy;
  if (fx.energyNext) c.energyNext += fx.energyNext;

  const hits = fx.hits || 1;
  for (let h = 0; h < hits; h++) {
    const hitTargets = fx.randomHit
      ? [run.rng.pick(aliveEnemies(c))].filter(Boolean)
      : targets.filter((e) => e.hp > 0);
    for (const e of hitTargets) {
      let base = fx.dmg || 0;
      if (fx.dmgFromBlock) base = Math.max(4, c.playerBlock) + (fx.dmgBonus || 0);
      if (base) {
        const wasAlive = e.hp > 0;
        damageEnemy(run, e, attackDamage(base, c.playerStatuses, e.statuses), events);
        // The defender's Briars bite the attacker on every hit (your Block absorbs it).
        if (e.statuses.briars) {
          damagePlayer(run, e.statuses.briars, events);
          logLine(run, `${e.name}'s Briars prick you for ${e.statuses.briars}.`);
        }
        if (fx.goldOnKill && wasAlive && e.hp <= 0) {
          run.gold += fx.goldOnKill;
          run.stats.goldEarned += fx.goldOnKill;
          logLine(run, `Grave Bell tolls: +${fx.goldOnKill} gold.`);
        }
      }
    }
  }
  if (fx.foe) for (const e of targets.filter((x) => x.hp > 0)) {
    for (const [k, v] of Object.entries(fx.foe)) {
      addStatus(e.statuses, k, v);
      events.push({ kind: 'status', who: e, status: k, amount: v });
    }
  }
  if (fx.draw) drawCards(run, fx.draw, events);
  if (fx.exhaust || fx.power) c.exhaustPile.push(inst); else c.discard.push(inst);
  checkDefeat(run, events);
  if (!c.over) checkVictory(run, events);
  return { ok: true, events };
}

export function usePotion(run, potionIndex, targetIndex = null) {
  const c = run.combat;
  const id = run.potions[potionIndex];
  if (!id || !c || c.over) return { ok: false, reason: 'No potion.', events: [] };
  const def = POTIONS[id];
  const fx = def.fx;
  let target = targetIndex != null ? c.enemies[targetIndex] : aliveEnemies(c)[0];
  if (fx.target && (!target || target.hp <= 0)) return { ok: false, reason: 'Pick a target.', events: [] };
  run.potions.splice(potionIndex, 1);
  const events = [{ kind: 'potion', name: def.name }];
  logLine(run, `Drank ${def.name}.`);
  if (fx.dmg && target) damageEnemy(run, target, fx.dmg, events);
  if (fx.block) { c.playerBlock += fx.block; events.push({ kind: 'block', who: 'player', amount: fx.block }); }
  if (fx.heal) {
    const heal = Math.min(fx.heal, run.maxHp - run.hp);
    run.hp += heal;
    events.push({ kind: 'heal', who: 'player', amount: heal });
  }
  if (fx.energy) c.energy += fx.energy;
  if (fx.self) for (const [k, v] of Object.entries(fx.self)) addStatus(c.playerStatuses, k, v);
  if (fx.foe) {
    const targets = fx.aoe ? aliveEnemies(c) : [target].filter(Boolean);
    for (const e of targets) for (const [k, v] of Object.entries(fx.foe)) addStatus(e.statuses, k, v);
  }
  if (!c.over) checkVictory(run, events);
  return { ok: true, events };
}

/** End the player turn: curses bite, hand discards, enemies execute intents. */
export function endTurn(run) {
  const c = run.combat;
  const events = [];
  if (c.over) return events;
  for (const inst of c.hand) {
    const fx = cardFx(inst);
    if (fx.endTurnLoseHp) {
      run.hp -= fx.endTurnLoseHp;
      events.push({ kind: 'dmg', who: 'player', amount: fx.endTurnLoseHp, blocked: 0 });
      logLine(run, `${cardName(inst)} drags you down (-${fx.endTurnLoseHp} HP).`);
    }
  }
  c.discard.push(...c.hand);
  c.hand = [];
  if (checkDefeat(run, events)) return events;
  // Frail and Chill weaken YOUR attacks, so they tick down once the turn they
  // weakened is over (a 1-stack hex therefore costs you one full turn).
  for (const k of ['frail', 'chill']) if (c.playerStatuses[k]) addStatus(c.playerStatuses, k, -1);
  // Hexes cast this round land after every enemy has acted, so each intent
  // pill shows exactly the damage that enemy deals.
  const pendingHexes = [];

  for (const e of c.enemies) {
    if (e.hp <= 0) continue;
    // Enemy's own Burn/Venom tick before it acts; Mending heals it.
    if (e.statuses.mending) {
      e.hp = Math.min(e.maxHp, e.hp + e.statuses.mending);
      addStatus(e.statuses, 'mending', -1);
    }
    tickDamageStatuses(run, e.statuses, (d) => damageEnemy(run, e, d, events, { ignoreBlock: true }), events, e);
    if (e.hp <= 0) {
      advanceIntent(e);
      // Burn/Venom may have finished the last enemy: that ends the combat now.
      if (checkVictory(run, events)) return events;
      continue;
    }
    e.block = 0; // last turn's block expires as its new turn begins
    const move = e.intent;
    e.lunge = 1;
    events.push({ kind: 'enemyAct', who: e, move: move.kind });
    if (move.kind === 'attack') {
      const perHit = intentPerHit(e, run.ascension, c.playerStatuses);
      for (let h = 0; h < (move.hits || 1); h++) {
        if (e.hp <= 0) break; // Briars may kill it mid-swing
        damagePlayer(run, perHit, events, e);
      }
      logLine(run, `${e.name} attacks for ${intentDamage(e, run.ascension, c.playerStatuses)}.`);
    } else if (move.kind === 'block') {
      e.block += move.block;
      events.push({ kind: 'block', who: e, amount: move.block });
      logLine(run, `${e.name} braces (+${move.block} Block).`);
    } else if (move.kind === 'buff') {
      for (const [k, v] of Object.entries(move.self || {})) addStatus(e.statuses, k, v);
      logLine(run, `${e.name}: ${move.label}.`);
    } else if (move.kind === 'debuff') {
      logLine(run, `${e.name}: ${move.label}.`);
    }
    if (move.debuff && e.hp > 0) pendingHexes.push(move.debuff);
    advanceIntent(e);
    if (checkDefeat(run, events)) return events;
    if (checkVictory(run, events)) return events;
  }
  // Duration statuses decay once per round.
  for (const e of c.enemies) for (const k of ['frail', 'exposed', 'chill']) if (e.statuses[k]) addStatus(e.statuses, k, -1);
  // Exposed makes you take more, so it ticks down after the enemy round it amplified.
  if (c.playerStatuses.exposed) addStatus(c.playerStatuses, 'exposed', -1);
  for (const hex of pendingHexes) {
    for (const [k, v] of Object.entries(hex)) {
      addStatus(c.playerStatuses, k, v);
      events.push({ kind: 'status', who: 'player', status: k, amount: v });
    }
  }
  if (!c.over) startPlayerTurn(run, events);
  return events;
}

/** Rewards for a won combat: gold, card choices, maybe potion/relic. */
export function combatRewards(run, kind) {
  const rng = run.rng.fork('reward-' + run.stats.floorsClimbed + '-' + run.stats.combatsWon);
  let gold = kind === 'boss' ? rng.int(90, 120) : kind === 'elite' ? rng.int(55, 80) : rng.int(14, 28);
  if (hasRelic(run, 'deep_pockets')) gold = Math.round(gold * 1.3);
  const choices = rollCardRewards(rng, run.act, hasRelic(run, 'scholars_lens') ? 4 : 3);
  const potion = rng.chance(kind === 'combat' ? 0.35 : 0.7) ? rollPotion(rng) : null;
  const relic = kind === 'elite' || kind === 'boss'
    ? (rollRelicOffers(rng, run.relics, 1)[0]?.id ?? null) : null;
  return { gold, choices, potion, relic, kind };
}
