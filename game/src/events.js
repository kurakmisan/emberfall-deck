// EMBERFALL DECK — 8 story events. Every choice has a real, immediate
// consequence on HP, gold, deck, relics or potions; nothing is flavour-only.

import { makeCard, rollCardRewards, cardName } from './cards.js';
import { rollRelicOffers, rollPotion, POTIONS } from './relics.js';

function heal(run, n) { run.hp = Math.min(run.maxHp, run.hp + n); return n; }
function hurt(run, n) { run.hp -= n; return n; }
function addRelic(run, rng) {
  const [r] = rollRelicOffers(rng, run.relics, 1);
  if (!r) { run.gold += 60; return '60 gold (no relics left in the tower)'; }
  run.relics.push(r.id);
  if (r.id === 'ember_heart') { run.maxHp += 10; heal(run, 10); }
  if (r.id === 'alchemist_belt') { run.potionSlots++; gainPotion(run, rng); }
  return r.name;
}
function gainPotion(run, rng) {
  const id = rollPotion(rng);
  if (run.potions.length < run.potionSlots) { run.potions.push(id); return POTIONS[id].name; }
  run.gold += 25; return '25 gold (potion belt full)';
}
function addRandomCard(run, rng, upgraded = false) {
  const [id] = rollCardRewards(rng, run.act, 1);
  const inst = makeCard(id, upgraded);
  run.deck.push(inst);
  return cardName(inst);
}
function removeRandomCard(run, rng) {
  const idxs = run.deck.map((c, i) => i).filter((i) => run.deck[i].id !== 'kindling');
  if (!idxs.length) return 'nothing';
  const i = rng.pick(idxs);
  const [gone] = run.deck.splice(i, 1);
  return cardName(gone);
}
function upgradeRandomCard(run, rng) {
  const pool = run.deck.filter((c) => !c.up && !['sodden_page', 'heavy_chain', 'drowned_bell_curse'].includes(c.id));
  if (!pool.length) { heal(run, 6); return '6 HP (nothing to upgrade)'; }
  const c = rng.pick(pool);
  c.up = true;
  return cardName(c);
}
function addCurse(run, rng) {
  const id = rng.pick(['sodden_page', 'heavy_chain', 'drowned_bell_curse']);
  run.deck.push(makeCard(id));
  return { sodden_page: 'Sodden Page', heavy_chain: 'Heavy Chain', drowned_bell_curse: 'Drowned Bell' }[id];
}

export const EVENTS = [
  {
    id: 'flooded_shrine', title: 'The Flooded Shrine', icon: '⛩',
    body: 'A shrine stands knee-deep in black water. Coins glint under the surface, and something below is holding its breath.',
    choices: [
      { label: 'Pray at the shrine', desc: 'Heal 12 HP.', apply: (run) => `The water warms. You heal ${heal(run, 12)} HP.` },
      { label: 'Dive for the coins', desc: 'Gain 70 gold. Lose 6 HP. Gain a curse.', apply: (run, rng) => { run.gold += 70; hurt(run, 6); return `You surface with 70 gold, a cut hand (-6 HP) and a ${addCurse(run, rng)} in your pack.`; } },
      { label: 'Leave an offering', desc: 'Pay 40 gold. Upgrade a random card.', apply: (run, rng) => run.gold >= 40 ? (run.gold -= 40, `The shrine accepts. ${upgradeRandomCard(run, rng)} is blessed.`) : 'You cannot afford the offering. Nothing happens.' },
    ],
  },
  {
    id: 'lantern_ghost', title: 'The Lantern Ghost', icon: '👻',
    body: 'A keeper who drowned a century ago still tends her lamp. "Trade you," she whispers. "A memory for a flame."',
    choices: [
      { label: 'Trade a memory', desc: 'Remove a random card. Gain a relic.', apply: (run, rng) => `She takes ${removeRandomCard(run, rng)} from your deck and gives you ${addRelic(run, rng)}.` },
      { label: 'Ask for guidance', desc: 'Add an upgraded card to your deck.', apply: (run, rng) => `She teaches you ${addRandomCard(run, rng, true)}.` },
      { label: 'Walk away', desc: 'Nothing happens.', apply: () => 'Her light follows you a while, then fades.' },
    ],
  },
  {
    id: 'sunken_market', title: 'Sunken Market Stall', icon: '🏺',
    body: 'A stall of drowned wares, prices chalked by a careful hand. The merchant is a crab. The crab is professional.',
    choices: [
      { label: 'Buy the mystery crate', desc: 'Pay 60 gold. Gain a relic.', apply: (run, rng) => run.gold >= 60 ? (run.gold -= 60, `Inside: ${addRelic(run, rng)}. The crab nods, satisfied.`) : 'The crab taps the price chalk. You cannot afford it.' },
      { label: 'Buy provisions', desc: 'Pay 30 gold. Heal 10 HP and gain a potion.', apply: (run, rng) => run.gold >= 30 ? (run.gold -= 30, heal(run, 10), `You eat, heal 10 HP, and pocket a ${gainPotion(run, rng)}.`) : 'The crab shakes a claw. Not enough gold.' },
      { label: 'Haggle hard', desc: '50%: gain 50 gold. 50%: lose 5 HP to a claw.', apply: (run, rng) => rng.chance(0.5) ? (run.gold += 50, 'The crab respects the hustle: +50 gold.') : (hurt(run, 5), 'The crab does not respect the hustle. -5 HP.') },
    ],
  },
  {
    id: 'bell_tower', title: 'The Cracked Bell', icon: '🔔',
    body: 'A bell the size of a house, cracked down one side. Striking it would wake everything in the tower — and shake loose what is trapped inside.',
    choices: [
      { label: 'Strike the bell', desc: 'Lose 8 HP. Gain 90 gold and a card.', apply: (run, rng) => { hurt(run, 8); run.gold += 90; return `The toll throws you back (-8 HP). Gold rains down (+90) with ${addRandomCard(run, rng)}.`; } },
      { label: 'Muffle it and rest', desc: 'Heal 14 HP.', apply: (run) => `Silence, for once. You heal ${heal(run, 14)} HP.` },
      { label: 'Study the inscription', desc: 'Upgrade 2 random cards.', apply: (run, rng) => `The old keeper\'s notes improve ${upgradeRandomCard(run, rng)} and ${upgradeRandomCard(run, rng)}.` },
    ],
  },
  {
    id: 'drowned_library', title: 'Drowned Library', icon: '📚',
    body: 'Shelves of spellbooks swell in the flood. Most pages are pulp. Some still smoulder with readable fire.',
    choices: [
      { label: 'Salvage a spellbook', desc: 'Add 2 cards to your deck.', apply: (run, rng) => `You rescue ${addRandomCard(run, rng)} and ${addRandomCard(run, rng)}.` },
      { label: 'Burn the sodden pages', desc: 'Remove a random card. Heal 6 HP.', apply: (run, rng) => { const g = removeRandomCard(run, rng); heal(run, 6); return `You burn ${g} for warmth and heal 6 HP.`; } },
      { label: 'Read the forbidden margin', desc: 'Gain a rare-feeling power: +6 Max HP, gain a curse.', apply: (run, rng) => { run.maxHp += 6; heal(run, 6); return `Knowledge settles in your bones (+6 Max HP) — and a ${addCurse(run, rng)} follows you out.`; } },
    ],
  },
  {
    id: 'ferryman', title: 'The Ferryman\'s Price', icon: '⛵',
    body: 'A boat with no oarsman waits at a flooded stair. A sign reads: "ONE COIN, OR ONE SECRET, OR SWIM."',
    choices: [
      { label: 'Pay the coin', desc: 'Pay 35 gold. Heal 8 HP on the calm crossing.', apply: (run) => run.gold >= 35 ? (run.gold -= 35, heal(run, 8), 'The crossing is calm. You heal 8 HP.') : 'No coin, no crossing. You swim instead (-4 HP).' + (hurt(run, 4), '') },
      { label: 'Tell a secret', desc: 'Remove a random card. Gain 55 gold.', apply: (run, rng) => { const g = removeRandomCard(run, rng); run.gold += 55; return `The boat accepts ${g} as payment and returns 55 gold in change.`; } },
      { label: 'Swim', desc: 'Lose 7 HP. Gain a potion from the current.', apply: (run, rng) => { hurt(run, 7); return `The current batters you (-7 HP) but carries a ${gainPotion(run, rng)} to your hand.`; } },
    ],
  },
  {
    id: 'ember_nest', title: 'Ember Nest', icon: '🪺',
    body: 'A nest of woven wire and ash, warm as a held hand. Something small and bright sleeps in it, guarding a hoard of bottle-caps and gold.',
    choices: [
      { label: 'Take the hoard quietly', desc: 'Gain 65 gold. 40% chance: lose 6 HP.', apply: (run, rng) => { run.gold += 65; return rng.chance(0.4) ? (hurt(run, 6), 'It wakes, bites (-6 HP), but you keep the 65 gold.') : 'You slip away with 65 gold. It never wakes.'; } },
      { label: 'Feed it kindling', desc: 'Remove a random card. Gain a relic.', apply: (run, rng) => `It eats ${removeRandomCard(run, rng)} and gifts you ${addRelic(run, rng)}.` },
      { label: 'Warm your hands', desc: 'Heal 10 HP. Upgrade a random card.', apply: (run, rng) => { heal(run, 10); return `You heal 10 HP while ${upgradeRandomCard(run, rng)} catches the light.`; } },
    ],
  },
  {
    id: 'mirror_pool', title: 'The Mirror Pool', icon: '🪞',
    body: 'The water here is perfectly still and perfectly honest. Your reflection is holding cards you do not own yet.',
    choices: [
      { label: 'Reach for its cards', desc: 'Add an upgraded card. Lose 5 HP.', apply: (run, rng) => { hurt(run, 5); return `The cold bites (-5 HP). You pull out ${addRandomCard(run, rng, true)}.`; } },
      { label: 'Ask who you are', desc: '+5 Max HP. Heal 5 HP.', apply: (run) => { run.maxHp += 5; heal(run, 5); return 'The reflection stands a little taller. So do you. (+5 Max HP)'; } },
      { label: 'Break the surface', desc: 'Gain a potion and 30 gold.', apply: (run, rng) => { run.gold += 30; return `Ripples scatter coins (+30 gold) and a ${gainPotion(run, rng)} bobs up.`; } },
    ],
  },
];
