// EMBERFALL DECK — run flow between rooms: entering nodes, card rewards,
// shop, rest site, events, treasure, act transitions, victory and defeat.

import { makeCard, cardName, rollCardRewards, cardPrice, CARDS } from './cards.js';
import { RELICS, POTIONS, rollPotion, rollRelicOffers } from './relics.js';
import { EVENTS } from './events.js';
import { findNode, ACT_NAMES } from './map_gen.js';
import { startCombat, combatRewards, hasRelic } from './combat.js';
import { logLine } from './state.js';

/** Enter a map node and switch to its screen. Returns combat events if any. */
export function enterNode(run, node) {
  run.currentNodeId = node.id;
  run.floor = node.floor + 1;
  run.pathTaken.push(node.id);
  const rng = run.rng.fork('node-' + node.id);
  if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') {
    run.screen = 'combat';
    return startCombat(run, node.type);
  }
  if (node.type === 'shop') { run.screen = 'shop'; run.shop = genShop(run, rng); }
  else if (node.type === 'rest') { run.screen = 'rest'; run.restUsed = false; }
  else if (node.type === 'event') {
    run.screen = 'event';
    run.event = rng.pick(EVENTS);
    run.eventResult = null;
  } else if (node.type === 'treasure') {
    run.screen = 'treasure';
    const relic = rollRelicOffers(rng, run.relics, 1)[0] ?? null;
    run.treasure = { gold: rng.int(35, 65), relic: relic?.id ?? null, potion: rollPotion(rng), claimed: false };
  }
  return [];
}

/** Mark the current node done and move on: map, next act, or victory. */
export function completeCurrentNode(run) {
  const node = findNode(run.map, run.currentNodeId);
  if (node && !node.done) {
    node.done = true;
    run.stats.floorsClimbed++;
  }
  run.combat = null;
  run.reward = null;
  run.shop = null;
  run.event = null;
  run.treasure = null;
  if (node?.type === 'boss') {
    if (run.act >= 3) {
      run.screen = 'victory';
      logLine(run, 'The Ninth Flame is yours. Dawn breaks over the harbour.');
      return 'victory';
    }
    run.act++;
    run.currentNodeId = null;
    run.floor = 0;
    run.hp = Math.min(run.maxHp, run.hp + 20);
    run.screen = 'map';
    logLine(run, `Act ${run.act}: ${ACT_NAMES[run.act - 1]}. You catch your breath (+20 HP).`);
    return 'next-act';
  }
  run.screen = 'map';
  return 'map';
}

/** Combat ended in victory: build the reward screen. */
export function finishCombatVictory(run) {
  const kind = run.combat.kind;
  run.stats.combatsWon++;
  if (kind === 'elite') run.stats.elitesSlain++;
  if (kind === 'boss') run.stats.bossesSlain++;
  run.reward = combatRewards(run, kind);
  run.gold += run.reward.gold;
  run.stats.goldEarned += run.reward.gold;
  if (run.reward.relic) gainRelic(run, run.reward.relic);
  if (run.reward.potion && run.potions.length < run.potionSlots) run.potions.push(run.reward.potion);
  run.screen = 'reward';
  logLine(run, `Victory! +${run.reward.gold} gold. Choose a card for your deck.`);
}

export function gainRelic(run, relicId) {
  if (!relicId || run.relics.includes(relicId)) return null;
  run.relics.push(relicId);
  if (relicId === 'ember_heart') { run.maxHp += 10; run.hp = Math.min(run.maxHp, run.hp + 10); }
  if (relicId === 'alchemist_belt') {
    run.potionSlots++;
    if (run.potions.length < run.potionSlots) run.potions.push(rollPotion(run.rng));
  }
  logLine(run, `Relic gained: ${RELICS[relicId].name}.`);
  return RELICS[relicId];
}

/** Take reward choice i (or -1 to skip), then return to the map. */
export function claimReward(run, choiceIndex) {
  if (choiceIndex >= 0 && run.reward?.choices[choiceIndex]) {
    const inst = makeCard(run.reward.choices[choiceIndex]);
    run.deck.push(inst);
    logLine(run, `${cardName(inst)} added to your deck (${run.deck.length} cards).`);
  } else {
    logLine(run, 'You leave the spoils and climb on.');
  }
  return completeCurrentNode(run);
}

// ---- shop ----
export function shopPrice(run, base) {
  return hasRelic(run, 'merchants_seal') ? Math.round(base * 0.75) : base;
}
export function genShop(run, rng) {
  const cardIds = rollCardRewards(rng, run.act, 5);
  return {
    cards: cardIds.map((id) => ({ id, price: shopPrice(run, cardPrice(CARDS[id]) + rng.int(-5, 10)), sold: false })),
    relics: rollRelicOffers(rng, run.relics, 2).map((r) => ({ id: r.id, price: shopPrice(run, r.price), sold: false })),
    potions: [rollPotion(rng), rollPotion(rng)].map((id) => ({ id, price: shopPrice(run, POTIONS[id].price), sold: false })),
    removePrice: shopPrice(run, 75),
    removed: false,
  };
}
export function buyShopCard(run, i) {
  const item = run.shop?.cards[i];
  if (!item || item.sold || run.gold < item.price) return false;
  run.gold -= item.price;
  item.sold = true;
  const inst = makeCard(item.id);
  run.deck.push(inst);
  logLine(run, `Bought ${cardName(inst)} for ${item.price} gold.`);
  return true;
}
export function buyShopRelic(run, i) {
  const item = run.shop?.relics[i];
  if (!item || item.sold || run.gold < item.price) return false;
  run.gold -= item.price;
  item.sold = true;
  gainRelic(run, item.id);
  return true;
}
export function buyShopPotion(run, i) {
  const item = run.shop?.potions[i];
  if (!item || item.sold || run.gold < item.price || run.potions.length >= run.potionSlots) return false;
  run.gold -= item.price;
  item.sold = true;
  run.potions.push(item.id);
  logLine(run, `Bought ${POTIONS[item.id].name}.`);
  return true;
}
export function payCardRemoval(run) {
  if (!run.shop || run.shop.removed || run.gold < run.shop.removePrice) return false;
  run.gold -= run.shop.removePrice;
  run.shop.removed = true;
  run.picker = { mode: 'remove', returnScreen: 'shop' };
  run.screen = 'picker';
  return true;
}

// ---- rest site ----
export function restHealAmount(run) {
  const base = Math.round(run.maxHp * 0.3);
  return hasRelic(run, 'pilgrims_staff') ? Math.round(base * 1.5) : base;
}
export function restHeal(run) {
  if (run.restUsed) return false;
  run.restUsed = true;
  const heal = Math.min(restHealAmount(run), run.maxHp - run.hp);
  run.hp += heal;
  logLine(run, `You rest by the lantern. +${heal} HP.`);
  return true;
}
export function restUpgradeStart(run) {
  if (run.restUsed) return false;
  run.picker = { mode: 'upgrade', returnScreen: 'rest' };
  run.screen = 'picker';
  return true;
}

/** Resolve the card picker (remove at shop / upgrade at rest). */
export function pickerChoose(run, deckIndex) {
  const inst = run.deck[deckIndex];
  if (!inst || !run.picker) return false;
  if (run.picker.mode === 'remove') {
    run.deck.splice(deckIndex, 1);
    logLine(run, `${cardName(inst)} removed from your deck.`);
  } else {
    if (inst.up || CARDS[inst.id].rarity === 'curse') return false;
    inst.up = true;
    run.restUsed = true;
    if (hasRelic(run, 'pilgrims_staff')) run.hp = Math.min(run.maxHp, run.hp + 6);
    logLine(run, `${cardName(inst)} forged brighter.`);
  }
  run.screen = run.picker.returnScreen;
  run.picker = null;
  return true;
}
export function pickerCancel(run) {
  if (run.picker?.mode === 'remove' && run.shop) { /* paid already: keep picker honest, allow cancel with refund */ 
    run.gold += run.shop.removePrice;
    run.shop.removed = false;
  }
  run.screen = run.picker?.returnScreen ?? 'map';
  run.picker = null;
}

// ---- event & treasure ----
export function chooseEvent(run, i) {
  const choice = run.event?.choices[i];
  if (!choice || run.eventResult) return null;
  const rng = run.rng.fork('event-' + run.event.id + '-' + run.stats.floorsClimbed);
  run.eventResult = choice.apply(run, rng);
  logLine(run, run.eventResult);
  if (run.hp <= 0) { run.hp = 0; run.screen = 'defeat'; }
  return run.eventResult;
}
export function claimTreasure(run) {
  const t = run.treasure;
  if (!t || t.claimed) return false;
  t.claimed = true;
  run.gold += t.gold;
  run.stats.goldEarned += t.gold;
  if (t.relic) gainRelic(run, t.relic);
  if (run.potions.length < run.potionSlots) run.potions.push(t.potion);
  logLine(run, `Treasure: +${t.gold} gold${t.relic ? ', ' + RELICS[t.relic].name : ''}.`);
  return true;
}
