// EMBERFALL DECK — title, reward, shop, rest, event, treasure, card picker,
// victory/defeat, and the deck / help / pause overlays.

import { W, H, rr, panel, text, wrapText, button, drawBackdrop, drawTopBar, drawCard, drawElementGlyph, ELEMENT_COLORS } from './render_common.js';
import { CARDS, COLLECTIBLE, makeCard, cardName } from './cards.js';
import { RELICS, RELIC_LIST, POTIONS } from './relics.js';
import { ENEMIES, ELITES } from './enemies.js';
import { EVENTS } from './events.js';
import { ASCENSIONS, scoreRun } from './state.js';
import { restHealAmount, shopPrice } from './run_flow.js';

export function drawTitle(ctx, ui, meta, time) {
  drawBackdrop(ctx, 3, time);
  // left: title + run setup
  text(ctx, 'EMBERFALL', 330, 80, 62, '#ffd166', 'center', '900', 'Georgia, serif');
  text(ctx, 'D E C K', 330, 128, 38, '#f1e9d2', 'center', '900', 'Georgia, serif');
  drawElementGlyph(ctx, 'ember', 330, 176, 24, '#ff7b33');
  wrapText(ctx, 'A lantern keeper climbs a drowned tower of 18 rooms. Build a deck of ember, tide, shade and bell — read every enemy intent, or the water takes you.',
    330, 212, 520, 15, '#cfd8ff', 21);
  text(ctx, `${COLLECTIBLE.length} cards · ${Object.keys(ENEMIES).length} enemies + ${Object.keys(ELITES).length} elites + 3 bosses · ${RELIC_LIST.length} relics · ${EVENTS.length} events · 3 acts · 18 floors`,
    330, 278, 13.5, '#ffb703', 'center', '800');
  button(ctx, ui, 150, 294, 360, 50, '▶  NEW RUN', 'newRun', null, { size: 21 });
  button(ctx, ui, 150, 352, 172, 40, 'Daily Seed', 'dailyRun', null, { size: 15, fill: '#1d2a4a', stroke: '#6ecbff' });
  button(ctx, ui, 338, 352, 172, 40, 'How to Play', 'openHelp', null, { size: 15, fill: '#1d2a4a', stroke: '#6ecbff' });
  // ascension selector
  text(ctx, 'Ascension:', 150, 422, 14, '#9aa5bd', 'left', '700');
  ASCENSIONS.forEach((a, i) => {
    const locked = i > meta.unlockedAscension;
    button(ctx, ui, 238 + i * 62, 408, 54, 30, locked ? '🔒' : String(i), 'setAscension', i, {
      size: 14, disabled: locked,
      fill: ui.ascension === i ? '#8a4b1f' : '#232c47', stroke: ui.ascension === i ? '#ffd166' : '#55638a',
    });
  });
  text(ctx, ASCENSIONS[ui.ascension].name + ' — ' + ASCENSIONS[ui.ascension].desc, 150, 456, 12.5, '#cfd8ff', 'left', '600');

  // right: starter deck + relic collection + meta record
  panel(ctx, 660, 40, 580, 400);
  text(ctx, 'YOUR STARTER DECK (10 cards)', 950, 64, 16, '#ffe9bd', 'center', '900');
  const starter = ['ember_jab', 'tide_ward', 'lantern_flare', 'kindling'];
  starter.forEach((id, i) => {
    drawCard(ctx, makeCard(id), 692 + i * 140, 80, 128, 176, {});
  });
  text(ctx, '×4 Ember Jab · ×4 Tide Ward · Lantern Flare · Kindling — then draft 1 of 3 after every fight',
    950, 272, 12.5, '#9aa5bd', 'center', '600');
  text(ctx, `RELIC COLLECTION (${RELIC_LIST.length} to find)`, 950, 300, 14, '#ffe9bd', 'center', '900');
  RELIC_LIST.forEach((r, i) => {
    const x = 700 + (i % 7) * 76;
    const y = 330 + Math.floor(i / 7) * 44;
    ctx.save();
    ctx.translate(x + 13, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#2b2118';
    ctx.strokeStyle = '#e8b34b';
    ctx.fillRect(-11, -11, 22, 22);
    ctx.strokeRect(-11, -11, 22, 22);
    ctx.restore();
    text(ctx, r.name[0], x + 13, y, 13, '#ffd166', 'center', '900');
    text(ctx, r.name.split(' ')[0], x + 13, y + 22, 9.5, '#8b93a7', 'center', '600');
  });
  text(ctx, meta.runs
    ? `Record: ${meta.runs} runs · ${meta.wins} victories · best score ${meta.bestScore} · best floor ${meta.bestFloor}/18`
    : 'No runs yet. The tower is patient. The water is not.',
    950, 424, 13, '#a8dadc', 'center', '700');
}

export function drawReward(ctx, ui, run, time) {
  drawBackdrop(ctx, run.act, time);
  drawTopBar(ctx, ui, run, { showButtons: false });
  const r = run.reward;
  text(ctx, r.kind === 'boss' ? '👑 BOSS FELLED!' : r.kind === 'elite' ? '☠ ELITE SLAIN!' : '⚔ VICTORY', W / 2, 84, 36, '#ffd166', 'center', '900', 'Georgia, serif');
  const extras = [`+${r.gold} gold`];
  if (r.relic) extras.push(`relic: ${RELICS[r.relic].name}`);
  if (r.potion) extras.push(`potion: ${POTIONS[r.potion].name}`);
  text(ctx, extras.join('   ·   '), W / 2, 118, 16, '#a8dadc', 'center', '800');
  text(ctx, 'Choose 1 card to add to your deck — or skip to keep it lean:', W / 2, 146, 16, '#f1e9d2', 'center', '700');
  const n = r.choices.length;
  const cardW = 150;
  const cardH = 206;
  const step = cardW + 34;
  const startX = W / 2 - (step * (n - 1) + cardW) / 2;
  r.choices.forEach((id, i) => {
    const x = startX + i * step;
    drawCard(ctx, makeCard(id), x, 166, cardW, cardH, { hotkey: String(i + 1) });
    ui.regions.push({ x, y: 166, w: cardW, h: cardH, action: 'claimReward', data: i });
  });
  button(ctx, ui, W / 2 - 110, 392, 220, 44, 'Skip reward →', 'claimReward', -1, { size: 16, fill: '#232c47', stroke: '#8b93a7' });
  text(ctx, `deck will hold ${run.deck.length + 1} cards`, W / 2, 452, 12.5, '#7d8699', 'center', '600');
}

export function drawShop(ctx, ui, run, time) {
  drawBackdrop(ctx, run.act, time);
  drawTopBar(ctx, ui, run, { showButtons: false });
  const shop = run.shop;
  text(ctx, '🛒 THE DROWNED MERCHANT', 330, 78, 28, '#ffd166', 'center', '900', 'Georgia, serif');
  text(ctx, `"Cards, relics, potions. I also remove cards — ${shop.removePrice} gold. No refunds, no drowning."`,
    330, 106, 13.5, '#cfd8ff', 'center', '600');
  // cards for sale
  shop.cards.forEach((item, i) => {
    const x = 36 + i * 140;
    if (item.sold) {
      panel(ctx, x, 128, 128, 176, 'rgba(20,24,40,0.7)', 'rgba(255,255,255,0.15)');
      text(ctx, 'SOLD', x + 64, 216, 20, '#7d8699', 'center', '900');
    } else {
      drawCard(ctx, makeCard(item.id), x, 128, 128, 176, { price: item.price, dim: run.gold < item.price });
      ui.regions.push({ x, y: 128, w: 128, h: 190, action: 'buyCard', data: i });
    }
  });
  // right column: relics, potions, removal, leave
  panel(ctx, 760, 56, 484, 384);
  text(ctx, 'RELICS', 1002, 80, 16, '#ffe9bd', 'center', '900');
  shop.relics.forEach((item, i) => {
    const y = 98 + i * 74;
    const r = RELICS[item.id];
    panel(ctx, 784, y, 436, 64, 'rgba(30,24,16,0.9)', item.sold ? '#454e66' : '#e8b34b');
    text(ctx, item.sold ? 'SOLD' : r.name, 800, y + 20, 16, item.sold ? '#7d8699' : '#ffd166', 'left', '900');
    if (!item.sold) {
      wrapText(ctx, r.desc, 800, y + 42, 320, 12, '#cfd8ff', 15, 'left');
      text(ctx, `◆ ${item.price}`, 1204, y + 32, 17, run.gold >= item.price ? '#ffd166' : '#8b93a7', 'right', '900');
      ui.regions.push({ x: 784, y, w: 436, h: 64, action: 'buyRelic', data: i });
    }
  });
  text(ctx, 'POTIONS', 1002, 262, 16, '#ffe9bd', 'center', '900');
  shop.potions.forEach((item, i) => {
    const x = 784 + i * 224;
    const p = POTIONS[item.id];
    panel(ctx, x, 278, 212, 64, 'rgba(16,36,28,0.9)', item.sold ? '#454e66' : '#52b788');
    text(ctx, item.sold ? 'SOLD' : p.name, x + 14, 298, 15, item.sold ? '#7d8699' : '#95d5b2', 'left', '900');
    if (!item.sold) {
      wrapText(ctx, p.desc, x + 14, 320, 140, 11.5, '#cfd8ff', 14, 'left');
      text(ctx, `◆ ${item.price}`, x + 198, 310, 16, run.gold >= item.price ? '#ffd166' : '#8b93a7', 'right', '900');
      ui.regions.push({ x, y: 278, w: 212, h: 64, action: 'buyPotion', data: i });
    }
  });
  button(ctx, ui, 784, 358, 268, 40,
    shop.removed ? 'Card removed ✓' : `Remove a card — ◆ ${shop.removePrice}`,
    'removeCard', null, { size: 15, disabled: shop.removed || run.gold < shop.removePrice, fill: '#3a1d4a', stroke: '#c77dff' });
  button(ctx, ui, 1064, 358, 156, 40, 'Leave →', 'leaveNode', null, { size: 16 });
  text(ctx, `You carry ◆ ${run.gold} gold · deck ${run.deck.length} cards · potions ${run.potions.length}/${run.potionSlots}`,
    380, 352, 15, '#ffd166', 'center', '800');
  wrapText(ctx, 'Tip: a lean deck draws its best cards more often. Removing a starter card is often stronger than buying a new one.',
    380, 392, 640, 13, '#9aa5bd', 18);
}

export function drawRest(ctx, ui, run, time) {
  drawBackdrop(ctx, run.act, time);
  drawTopBar(ctx, ui, run, { showButtons: false });
  text(ctx, '🔥 LANTERN REST', W / 2, 86, 34, '#ffd166', 'center', '900', 'Georgia, serif');
  // campfire
  const fx = W / 2;
  const fy = 252;
  const glow = ctx.createRadialGradient(fx, fy - 30, 8, fx, fy - 30, 170);
  glow.addColorStop(0, 'rgba(255,170,60,0.55)');
  glow.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(fx - 180, fy - 210, 360, 360);
  drawElementGlyph(ctx, 'ember', fx, fy - 44 + Math.sin(time / 300) * 3, 52, '#ff7b33');
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(fx - 62, fy + 18);
  ctx.lineTo(fx + 58, fy - 2);
  ctx.moveTo(fx + 62, fy + 18);
  ctx.lineTo(fx - 58, fy - 2);
  ctx.stroke();
  text(ctx, `HP ${run.hp} / ${run.maxHp} · deck ${run.deck.length} cards · gold ◆ ${run.gold}`, W / 2, 292, 16, '#f1e9d2', 'center', '800');
  if (run.restUsed) {
    text(ctx, 'The lantern is trimmed. The tower waits.', W / 2, 330, 16, '#a8dadc', 'center', '700');
    button(ctx, ui, W / 2 - 120, 356, 240, 50, 'Climb on →', 'leaveNode', null, { size: 18 });
  } else {
    button(ctx, ui, W / 2 - 330, 330, 310, 62, `Rest — heal ${restHealAmount(run)} HP`, 'restHeal', null, { size: 18, fill: '#1d4a2e', stroke: '#7bd88f' });
    button(ctx, ui, W / 2 + 20, 330, 310, 62, 'Forge — upgrade a card', 'restUpgrade', null, { size: 18, fill: '#4a2c10', stroke: '#ffb703' });
    button(ctx, ui, W / 2 - 90, 408, 180, 38, 'Leave →', 'leaveNode', null, { size: 14, fill: '#232c47', stroke: '#8b93a7' });
  }
}

export function drawEvent(ctx, ui, run, time) {
  drawBackdrop(ctx, run.act, time);
  drawTopBar(ctx, ui, run, { showButtons: false });
  const ev = run.event;
  panel(ctx, 240, 64, 800, 356);
  text(ctx, ev.title.toUpperCase(), W / 2, 104, 30, '#c77dff', 'center', '900', 'Georgia, serif');
  wrapText(ctx, ev.body, W / 2, 146, 700, 16, '#f1e9d2', 23);
  if (run.eventResult) {
    panel(ctx, 320, 216, 640, 92, 'rgba(30,24,16,0.92)', '#ffb703');
    wrapText(ctx, run.eventResult, W / 2, 248, 580, 16, '#ffe9bd', 23);
    button(ctx, ui, W / 2 - 120, 330, 240, 50, 'Climb on →', 'leaveNode', null, { size: 18 });
  } else {
    ev.choices.forEach((choice, i) => {
      const y = 206 + i * 68;
      const hover = ui.hover && ui.hover.x >= 320 && ui.hover.x <= 960 && ui.hover.y >= y && ui.hover.y <= y + 58;
      panel(ctx, 320, y, 640, 58, hover ? 'rgba(74,44,16,0.95)' : 'rgba(22,28,48,0.92)', hover ? '#ffb703' : '#55638a');
      text(ctx, `${i + 1}. ${choice.label}`, 344, y + 20, 17, '#ffe9bd', 'left', '900');
      text(ctx, choice.desc, 344, y + 42, 13.5, '#a8dadc', 'left', '600');
      ui.regions.push({ x: 320, y, w: 640, h: 58, action: 'eventChoice', data: i });
    });
  }
}

export function drawTreasure(ctx, ui, run, time) {
  drawBackdrop(ctx, run.act, time);
  drawTopBar(ctx, ui, run, { showButtons: false });
  const t = run.treasure;
  text(ctx, '💎 TREASURE ROOM', W / 2, 88, 34, '#4cc9f0', 'center', '900', 'Georgia, serif');
  // chest
  const cx = W / 2;
  const cy = 238;
  const glow = ctx.createRadialGradient(cx, cy - 30, 10, cx, cy - 30, 190);
  glow.addColorStop(0, 'rgba(255,209,102,0.5)');
  glow.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 200, cy - 230, 400, 400);
  rr(ctx, cx - 110, cy - 46, 220, 96, 12);
  ctx.fillStyle = '#5c3a17';
  ctx.fill();
  ctx.strokeStyle = '#e8b34b';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy - 46, 110, Math.PI, 0);
  ctx.fillStyle = t.claimed ? '#4a2e12' : '#7a4a1a';
  ctx.fill();
  ctx.stroke();
  rr(ctx, cx - 20, cy - 62, 40, 48, 8);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  text(ctx, t.claimed ? '✓' : '◆', cx, cy - 37, 24, '#5c3a17', 'center', '900');
  if (!t.claimed) {
    const parts = [`◆ ${t.gold} gold`];
    if (t.relic) parts.push(`relic: ${RELICS[t.relic].name} — ${RELICS[t.relic].desc}`);
    parts.push(`potion: ${POTIONS[t.potion].name}`);
    parts.forEach((p, i) => text(ctx, p, W / 2, 322 + i * 26, 16, '#ffe9bd', 'center', '800'));
    button(ctx, ui, W / 2 - 130, 322 + parts.length * 26 + 8, 260, 50, 'Take it all', 'claimTreasure', null, { size: 19 });
  } else {
    text(ctx, 'The chest is empty. The tower approves of thoroughness.', W / 2, 330, 16, '#a8dadc', 'center', '700');
    button(ctx, ui, W / 2 - 120, 362, 240, 50, 'Climb on →', 'leaveNode', null, { size: 18 });
  }
}

export function drawPicker(ctx, ui, run, time) {
  drawBackdrop(ctx, run.act, time);
  drawTopBar(ctx, ui, run, { showButtons: false });
  const mode = run.picker?.mode;
  text(ctx, mode === 'remove' ? 'Choose a card to REMOVE from your deck' : 'Choose a card to UPGRADE (+)',
    W / 2, 74, 26, mode === 'remove' ? '#c77dff' : '#ffb703', 'center', '900', 'Georgia, serif');
  drawDeckGrid(ctx, ui, run, mode === 'upgrade' ? (c) => !c.up && CARDS[c.id].rarity !== 'curse' : () => true, 'pickerChoose');
  button(ctx, ui, W / 2 - 90, 432, 180, 38, 'Cancel', 'pickerCancel', null, { size: 15, fill: '#232c47', stroke: '#8b93a7' });
}

export function drawDeckGrid(ctx, ui, run, selectable, action) {
  const deck = run.deck;
  const { cols, cardW, cardH, startX, startY } = deckGridLayout(deck.length);
  deck.forEach((inst, i) => {
    const x = startX + (i % cols) * (cardW + 8);
    const y = startY + Math.floor(i / cols) * (cardH + 8);
    const ok = selectable(inst);
    drawCard(ctx, inst, x, y, cardW, cardH, { dim: !ok });
    if (ok && action) ui.regions.push({ x, y, w: cardW, h: cardH, action, data: i });
  });
}

/**
 * Lay the whole deck out between the header (y 86) and the bottom button
 * (y 424): pick the column count that gives the largest card that still
 * fits every row, so no card is ever clipped or hidden, at any deck size.
 */
export function deckGridLayout(count) {
  const top = 86, bottom = 424, availW = W - 80, availH = bottom - top;
  let best = null;
  for (let cols = 5; cols <= 20; cols++) {
    const rows = Math.max(1, Math.ceil(count / cols));
    const cardW = Math.min(112, availW / cols - 8, ((availH + 8) / rows - 8) / 1.38);
    if (!best || cardW > best.cardW + 0.01) best = { cols, rows, cardW };
  }
  const cardH = best.cardW * 1.38;
  const usedH = best.rows * (cardH + 8) - 8;
  return {
    ...best, cardH,
    startX: W / 2 - (best.cols * (best.cardW + 8) - 8) / 2,
    startY: top + (availH - usedH) / 2,
  };
}

export function drawEndScreen(ctx, ui, run, meta, won, time) {
  drawBackdrop(ctx, won ? 3 : run.act, time);
  text(ctx, won ? '🌅 DAWN OVER THE HARBOUR' : '🌊 THE WATER TAKES YOU', W / 2, 72, 40,
    won ? '#ffd166' : '#6ecbff', 'center', '900', 'Georgia, serif');
  text(ctx, won
    ? `You slew the Keeper of the Ninth Flame and relit the tower. Seed ${run.seed} · Ascension ${run.ascension}`
    : `Your lantern gutters out on floor ${run.stats.floorsClimbed + 1} of 18 (Act ${run.act}). Seed ${run.seed} · Ascension ${run.ascension}`,
    W / 2, 112, 16, '#f1e9d2', 'center', '700');
  const s = run.stats;
  const score = scoreRun(run, won);
  panel(ctx, 300, 136, 680, 218);
  const rows = [
    [`Floors climbed: ${s.floorsClimbed}/18`, score.floors],
    [`Combats won: ${s.combatsWon} (elites ${s.elitesSlain}, bosses ${s.bossesSlain})`, score.combats + score.elites + score.bosses],
    [`Deck: ${run.deck.length} cards (${s.cardsPlayed} played, ${s.damageDealt} damage dealt)`, score.deck],
    [`Relics: ${run.relics.length} · gold ◆ ${run.gold}`, score.relics + score.gold],
    [`HP remaining: ${Math.max(0, run.hp)}/${run.maxHp}${won ? ' · victory bonus' : ''}`, score.hp + score.victory],
    [`Ascension ${run.ascension} bonus`, score.ascension],
  ];
  rows.forEach(([label, pts], i) => {
    text(ctx, label, 340, 160 + i * 28, 15, '#cfd8ff', 'left', '600');
    text(ctx, String(pts), 940, 160 + i * 28, 15, '#ffd166', 'right', '900');
  });
  ctx.strokeStyle = 'rgba(255,209,102,0.5)';
  ctx.beginPath();
  ctx.moveTo(340, 316);
  ctx.lineTo(940, 316);
  ctx.stroke();
  text(ctx, 'RUN SCORE', 340, 338, 19, '#ffe9bd', 'left', '900');
  text(ctx, String(score.total), 940, 338, 26, '#ffd166', 'right', '900');
  text(ctx, `Best score ${meta.bestScore} · ${meta.runs} runs · ${meta.wins} victories · ascension unlocked: ${meta.unlockedAscension}`,
    W / 2, 376, 14, '#a8dadc', 'center', '700');
  button(ctx, ui, W / 2 - 300, 398, 280, 52, '▶  NEW RUN', 'newRun', null, { size: 19 });
  button(ctx, ui, W / 2 + 20, 398, 280, 52, 'Title Screen', 'toTitle', null, { size: 17, fill: '#1d2a4a', stroke: '#6ecbff' });
}

// ---- overlays ----
export function drawDeckOverlay(ctx, ui, run) {
  ctx.fillStyle = 'rgba(4,6,14,0.9)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, `YOUR DECK — ${run.deck.length} cards`, W / 2, 40, 26, '#ffe9bd', 'center', '900', 'Georgia, serif');
  const counts = {};
  for (const c of run.deck) counts[CARDS[c.id].type] = (counts[CARDS[c.id].type] || 0) + 1;
  text(ctx, Object.entries(counts).map(([k, v]) => `${v} ${k}s`).join(' · ') +
    (run.relics.length ? '   ·   relics: ' + run.relics.map((id) => RELICS[id].name).join(', ') : ''),
    W / 2, 68, 13.5, '#a8dadc', 'center', '700');
  drawDeckGrid(ctx, ui, run, () => false, null);
  button(ctx, ui, W / 2 - 90, 432, 180, 38, 'Close (D)', 'closeOverlay', null, { size: 15 });
}

export function drawHelpOverlay(ctx, ui) {
  ctx.fillStyle = 'rgba(4,6,14,0.93)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 190, 36, 900, 408);
  text(ctx, 'HOW TO PLAY — EMBERFALL DECK', W / 2, 72, 27, '#ffd166', 'center', '900', 'Georgia, serif');
  const lines = [
    ['Goal', 'Climb 3 acts / 18 floors of the drowned tower. Each act ends in a boss; slay the Keeper of the Ninth Flame to win. HP 0 ends the run.'],
    ['Map', 'Pick a glowing room: Combat, Elite (relic!), Event, Shop, Rest, Treasure, Boss. Your path is permanent — plan for rests before bosses.'],
    ['Combat', 'You have 3 Energy and draw 5 cards each turn. Click a card (or press 1-9); targeted cards then ask for an enemy. End Turn (E) lets enemies act.'],
    ['Intents', 'Every enemy announces its next move: ATK damage, BLOCK, BUFF or HEX. Block absorbs damage and expires next turn — time yours to the intent.'],
    ['Statuses', 'Burn/Venom tick damage · Chill weakens attacks · Frail = -25% attack · Exposed = +50% damage taken · Fury = +attack · Mending heals · Briars punish attackers.'],
    ['Deckbuilding', 'After each fight draft 1 of 3 cards (or skip). Shops sell cards/relics/potions and remove cards. Rest heals 30% or upgrades a card (+). Curses clog your deck.'],
    ['Keys', '1-9 play card · E/Space end turn · D deck · M map · H help · Esc pause/cancel · click potions in the top bar to drink them.'],
  ];
  lines.forEach(([head, body], i) => {
    const y = 112 + i * 44;
    text(ctx, head, 240, y, 15, '#ffb703', 'left', '900');
    wrapText(ctx, body, 360, y - 8, 680, 13.5, '#f1e9d2', 18, 'left');
  });
  button(ctx, ui, W / 2 - 90, 404, 180, 36, 'Close (H)', 'closeOverlay', null, { size: 15 });
}

export function drawPauseOverlay(ctx, ui, run) {
  ctx.fillStyle = 'rgba(4,6,14,0.88)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 230, 96, 460, 288);
  text(ctx, 'PAUSED', W / 2, 140, 34, '#ffe9bd', 'center', '900', 'Georgia, serif');
  text(ctx, `Act ${run.act} · floor ${run.stats.floorsClimbed + 1}/18 · HP ${run.hp}/${run.maxHp} · deck ${run.deck.length} · seed ${run.seed}`,
    W / 2, 176, 14, '#a8dadc', 'center', '700');
  button(ctx, ui, W / 2 - 150, 200, 300, 48, 'Resume (Esc)', 'closeOverlay', null, { size: 17 });
  button(ctx, ui, W / 2 - 150, 258, 300, 48, ui.muted ? 'Sound: OFF' : 'Sound: ON', 'toggleMute', null, { size: 16, fill: '#1d2a4a', stroke: '#6ecbff' });
  button(ctx, ui, W / 2 - 150, 316, 300, 48, 'Abandon Run → Title', 'toTitle', null, { size: 16, fill: '#4a1620', stroke: '#ff5d73' });
}
