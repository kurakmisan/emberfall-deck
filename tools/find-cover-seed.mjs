// EMBERFALL DECK — development helper: searches seeds for a cover pose.
// It runs the same coverRun() the ?shot=cover pose uses (real engine play)
// and prints seeds whose turn-2 board is readable: three different living
// enemies with mixed intents, 5 cards in hand, energy left.
// Usage: node tools/find-cover-seed.mjs [count=400]
import { coverRun } from '../game/src/shots.js';
import { aliveEnemies } from '../game/src/combat.js';
import { intentLabel } from '../game/src/enemies.js';
import { cardName } from '../game/src/cards.js';

const count = Number(process.argv[2] || 400);
for (let s = 0; s < count; s++) {
  const seed = 'emberfall-cover-' + s;
  const run = coverRun(seed);
  const c = run.combat;
  if (!c || c.over || c.turn !== 2) continue;
  const alive = aliveEnemies(c);
  const kinds = new Set(alive.map((e) => e.intent.kind));
  const ok = c.enemies.length === 3 && alive.length === 3
    && new Set(alive.map((e) => e.id)).size === 3
    && kinds.has('attack') && kinds.size >= 2
    && c.hand.length === 5 && c.energy >= 1 && c.playerBlock > 0
    && new Set(c.hand.map((x) => x.id)).size >= 4
    && run.hp >= 35 && run.hp <= 70
    && alive.filter((e) => Object.keys(e.statuses).length).length >= 2;
  if (!ok) continue;
  console.log(seed, `hp ${run.hp}/${run.maxHp} block ${c.playerBlock} energy ${c.energy}/${c.maxEnergy}`,
    `piles ${c.drawPile.length}/${c.hand.length}/${c.discard.length}/${c.exhaustPile.length}`,
    '|', alive.map((e) => `${e.name} ${e.hp}/${e.maxHp} [${intentLabel(e, 0, c.playerStatuses)}] ${JSON.stringify(e.statuses)}`).join(' ; '),
    '|', c.hand.map(cardName).join(', '), '| player', JSON.stringify(c.playerStatuses));
}
