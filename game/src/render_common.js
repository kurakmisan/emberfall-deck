// EMBERFALL DECK — shared drawing: palette, panels, buttons, the top HUD bar,
// cards (the heart of the game), status chips and the drowned-tower backdrop.

import { CARDS, cardName, cardText, cardCost, STATUS_INFO } from './cards.js';
import { RELICS, POTIONS } from './relics.js';
import { ACT_NAMES } from './map_gen.js';

export const W = 1280;
export const H = 480;
export const ELEMENT_COLORS = { ember: '#e4572e', tide: '#2a9d8f', shade: '#8b6cc9', bell: '#e8b34b' };
export const RARITY_COLORS = { starter: '#a8dadc', common: '#9a8c7a', uncommon: '#4cc9f0', rare: '#ffd166', curse: '#6c757d' };
export const STATUS_COLORS = {
  burn: '#ff7b33', venom: '#8ac926', chill: '#6ecbff', frail: '#c77dff',
  exposed: '#ff4d6d', fury: '#ffb703', mending: '#52b788', briars: '#95d5b2',
};

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export function panel(ctx, x, y, w, h, fill = 'rgba(13,18,32,0.88)', stroke = 'rgba(232,179,75,0.35)') {
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}
export function text(ctx, str, x, y, size = 14, color = '#f1e9d2', align = 'left', weight = '600', font = 'system-ui, sans-serif') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
export function wrapText(ctx, str, x, y, maxWidth, size, color, lineHeight = size + 3, align = 'center') {
  ctx.font = `500 ${size}px system-ui, sans-serif`;
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = word; }
    else line = test;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => text(ctx, l, x, y + i * lineHeight, size, color, align, '500'));
  return lines.length;
}

/** A clickable button; registers its region for input.js. */
export function button(ctx, ui, x, y, w, h, label, action, data = null, opts = {}) {
  const hover = ui.hover && ui.hover.x >= x && ui.hover.x <= x + w && ui.hover.y >= y && ui.hover.y <= y + h;
  const disabled = !!opts.disabled;
  rr(ctx, x, y, w, h, 9);
  ctx.fillStyle = disabled ? 'rgba(60,64,80,0.7)' : hover ? (opts.hoverFill || '#8a4b1f') : (opts.fill || '#5c3317');
  ctx.fill();
  ctx.strokeStyle = disabled ? '#555c6e' : (opts.stroke || '#e8b34b');
  ctx.lineWidth = hover && !disabled ? 2.5 : 1.5;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 15, disabled ? '#8b93a7' : '#ffe9bd', 'center', '700');
  if (!disabled) ui.regions.push({ x, y, w, h, action, data });
  return hover;
}

/** Drowned tower backdrop: gradient depths, arches, water, drifting embers. */
export function drawBackdrop(ctx, act = 1, time = 0) {
  const hues = [null, [222, 200], [258, 230], [18, 340]];
  const [h1, h2] = hues[act] || hues[1];
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, `hsl(${h1}, 48%, 10%)`);
  g.addColorStop(0.55, `hsl(${h2}, 42%, 16%)`);
  g.addColorStop(1, `hsl(${h1}, 55%, 7%)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // distant arches of the sunken tower
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (let i = 0; i < 7; i++) {
    const x = 40 + i * 185;
    const top = 66 + ((i * 37) % 40);
    ctx.beginPath();
    ctx.moveTo(x, 330);
    ctx.lineTo(x, top + 60);
    ctx.quadraticCurveTo(x + 55, top - 30, x + 110, top + 60);
    ctx.lineTo(x + 110, 330);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,196,86,0.10)';
    ctx.beginPath();
    ctx.ellipse(x + 55, top + 78, 26, 40, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
  }
  // flood water
  const wg = ctx.createLinearGradient(0, 318, 0, H);
  wg.addColorStop(0, 'rgba(38,110,140,0.55)');
  wg.addColorStop(1, 'rgba(10,30,52,0.9)');
  ctx.fillStyle = wg;
  ctx.fillRect(0, 318, W, H - 318);
  ctx.strokeStyle = 'rgba(140,220,255,0.25)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 9; i++) {
    const y = 330 + i * 17;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 32) {
      const yy = y + Math.sin(x / 90 + time / 900 + i) * 2.5;
      x === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // rising embers (deterministic positions, gentle drift)
  for (let i = 0; i < 42; i++) {
    const seed = i * 137.5;
    const x = (seed * 7.3) % W;
    const y = H - ((seed + time / 28) % 430);
    const r = 1 + (i % 3) * 0.7;
    ctx.fillStyle = `rgba(255,${150 + (i % 5) * 18},60,${0.25 + (i % 4) * 0.14})`;
    ctx.beginPath();
    ctx.arc(x + Math.sin(time / 700 + i) * 6, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // vignette
  const v = ctx.createRadialGradient(W / 2, H / 2, 320, W / 2, H / 2, 820);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.5)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

/** Top HUD: HP, gold, act/floor, deck count, relics, potions, seed, buttons. */
export function drawTopBar(ctx, ui, run, opts = {}) {
  panel(ctx, 0, -12, W, 56, 'rgba(9,12,24,0.94)', 'rgba(232,179,75,0.5)');
  // HP bar
  text(ctx, '♥', 26, 17, 19, '#ff5d73', 'center', '800');
  rr(ctx, 42, 8, 150, 18, 6);
  ctx.fillStyle = '#3a1520';
  ctx.fill();
  const hpFrac = Math.max(0, run.hp / run.maxHp);
  rr(ctx, 42, 8, Math.max(10, 150 * hpFrac), 18, 6);
  ctx.fillStyle = hpFrac > 0.35 ? '#e63950' : '#ff7b33';
  ctx.fill();
  text(ctx, `${run.hp} / ${run.maxHp}`, 117, 17, 13, '#fff', 'center', '800');
  text(ctx, `◆ ${run.gold} gold`, 212, 17, 15, '#ffd166', 'left', '800');
  const floorTotal = (run.act - 1) * 6 + Math.max(run.floor, 0);
  text(ctx, `Act ${run.act} · ${ACT_NAMES[run.act - 1]} · Floor ${floorTotal}/18`, 322, 17, 14, '#cfd8ff', 'left', '700');
  text(ctx, `Deck ${run.deck.length}`, 700, 17, 14, '#a8dadc', 'left', '800');
  ui.regions.push({ x: 694, y: 2, w: 86, h: 30, action: 'openDeck', data: null });
  // relics as letter badges with tooltip-ish title in log on click
  let rx = 792;
  for (const id of run.relics.slice(0, 10)) {
    const r = RELICS[id];
    ctx.save();
    ctx.translate(rx + 11, 17);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#2b2118';
    ctx.strokeStyle = '#e8b34b';
    ctx.lineWidth = 1.5;
    ctx.fillRect(-9, -9, 18, 18);
    ctx.strokeRect(-9, -9, 18, 18);
    ctx.restore();
    text(ctx, r.name[0], rx + 11, 17, 12, '#ffd166', 'center', '800');
    ui.regions.push({ x: rx, y: 4, w: 24, h: 28, action: 'relicInfo', data: id });
    rx += 27;
  }
  if (!run.relics.length) text(ctx, 'no relics yet', rx + 4, 17, 12, '#7d8699', 'left', '500');
  // potions (clickable in combat)
  let px = 1072;
  for (let i = 0; i < run.potionSlots; i++) {
    const id = run.potions[i];
    rr(ctx, px, 4, 26, 28, 7);
    ctx.fillStyle = id ? '#173a2e' : 'rgba(40,46,64,0.6)';
    ctx.fill();
    ctx.strokeStyle = id ? '#52b788' : '#454e66';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (id) {
      text(ctx, POTIONS[id].name[0], px + 13, 18, 13, '#95d5b2', 'center', '800');
      ui.regions.push({ x: px, y: 4, w: 26, h: 28, action: 'usePotion', data: i });
    }
    px += 30;
  }
  text(ctx, `seed ${run.seed}`, W - 14, 37, 10.5, '#7d8699', 'right', '500');
  if (opts.showButtons !== false) {
    button(ctx, ui, W - 196, 46, 86, 26, 'Map (M)', 'openMap', null, { size: 12, fill: '#1d2a4a', stroke: '#6ecbff' });
    button(ctx, ui, W - 102, 46, 88, 26, 'Help (H)', 'openHelp', null, { size: 12, fill: '#1d2a4a', stroke: '#6ecbff' });
  }
}

/** Status chips row, e.g. [BURN 3] [FRAIL 1]. Returns width used. */
export function drawStatusChips(ctx, statuses, x, y, align = 'left') {
  const entries = Object.entries(statuses).filter(([, v]) => v > 0);
  const widths = entries.map(([k, v]) => 34 + STATUS_INFO[k].name.length * 7.5 + String(v).length * 8);
  const total = widths.reduce((a, b) => a + b + 5, 0);
  let cx = align === 'center' ? x - total / 2 : x;
  entries.forEach(([k, v], i) => {
    rr(ctx, cx, y, widths[i], 20, 10);
    ctx.fillStyle = 'rgba(10,12,22,0.88)';
    ctx.fill();
    ctx.strokeStyle = STATUS_COLORS[k];
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, `${STATUS_INFO[k].name.toUpperCase()} ${v}`, cx + widths[i] / 2, y + 10, 11, STATUS_COLORS[k], 'center', '800');
    cx += widths[i] + 5;
  });
  return total;
}

/** Element glyph drawn with paths (flame / wave / crescent / bell). */
export function drawElementGlyph(ctx, element, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  if (element === 'ember') {
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.75, -s * 0.25, s * 0.55, s * 0.55, 0, s * 0.85);
    ctx.bezierCurveTo(-s * 0.55, s * 0.55, -s * 0.75, -s * 0.25, 0, -s);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,240,200,0.9)';
    ctx.beginPath();
    ctx.ellipse(0, s * 0.35, s * 0.24, s * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (element === 'tide') {
    ctx.lineWidth = s * 0.22;
    ctx.lineCap = 'round';
    for (const dy of [-s * 0.42, 0, s * 0.42]) {
      ctx.beginPath();
      ctx.moveTo(-s * 0.85, dy);
      ctx.quadraticCurveTo(-s * 0.42, dy - s * 0.42, 0, dy);
      ctx.quadraticCurveTo(s * 0.42, dy + s * 0.42, s * 0.85, dy);
      ctx.stroke();
    }
  } else if (element === 'shade') {
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.78, Math.PI * 0.35, Math.PI * 1.65);
    ctx.quadraticCurveTo(s * 0.15, 0, s * 0.55, -s * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(s * 0.62, -s * 0.55, s * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else { // bell
    ctx.beginPath();
    ctx.moveTo(-s * 0.62, s * 0.55);
    ctx.quadraticCurveTo(-s * 0.55, -s * 0.45, 0, -s * 0.72);
    ctx.quadraticCurveTo(s * 0.55, -s * 0.45, s * 0.62, s * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-s * 0.72, s * 0.55, s * 1.44, s * 0.18);
    ctx.beginPath();
    ctx.arc(0, s * 0.92, s * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** A full game card. opts: {selected, playable, dim, price, hotkey} */
export function drawCard(ctx, inst, x, y, w, h, opts = {}) {
  const def = CARDS[inst.id];
  const el = ELEMENT_COLORS[def.element];
  const lift = opts.selected ? -16 : 0;
  y += lift;
  ctx.save();
  if (opts.dim) ctx.globalAlpha = 0.55;
  // shadow + body
  rr(ctx, x + 3, y + 5, w, h, 11);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fill();
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#2a2135');
  g.addColorStop(0.45, '#1c1626');
  g.addColorStop(1, '#14101e');
  rr(ctx, x, y, w, h, 11);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = opts.selected ? '#ffe9bd' : RARITY_COLORS[def.rarity];
  ctx.lineWidth = opts.selected ? 3.5 : def.rarity === 'rare' ? 2.5 : 1.8;
  ctx.stroke();
  // header band
  rr(ctx, x + 4, y + 4, w - 8, 26, 8);
  ctx.fillStyle = el;
  ctx.globalAlpha *= 0.92;
  ctx.fill();
  ctx.globalAlpha = opts.dim ? 0.55 : 1;
  const nameSize = def.name.length > 14 ? 11 : def.name.length > 11 ? 12.5 : 14.5;
  text(ctx, cardName(inst), x + w / 2 + 8, y + 17, nameSize, '#fff8ea', 'center', '800', 'Georgia, serif');
  // cost gem
  ctx.beginPath();
  ctx.arc(x + 17, y + 17, 14, 0, Math.PI * 2);
  ctx.fillStyle = opts.playable === false ? '#4a4a55' : '#f4a259';
  ctx.fill();
  ctx.strokeStyle = '#ffe9bd';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, String(cardCost(inst)), x + 17, y + 18, 16, '#2b1503', 'center', '900');
  // art window
  const artY = y + 34;
  const artH = h * 0.34;
  const ag = ctx.createLinearGradient(x, artY, x, artY + artH);
  ag.addColorStop(0, el + '55');
  ag.addColorStop(1, 'rgba(8,10,20,0.9)');
  rr(ctx, x + 7, artY, w - 14, artH, 8);
  ctx.fillStyle = ag;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,233,189,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  drawElementGlyph(ctx, def.element, x + w / 2, artY + artH / 2, Math.min(26, artH * 0.36), el);
  // sparkles
  ctx.fillStyle = 'rgba(255,240,210,0.8)';
  for (let i = 0; i < 5; i++) {
    const sx = x + 16 + ((i * 41 + def.name.length * 13) % Math.max(20, w - 32));
    const sy = artY + 8 + ((i * 23) % Math.max(10, artH - 16));
    ctx.fillRect(sx, sy, 2, 2);
  }
  // type line
  const typeLabel = def.type.toUpperCase() + ' · ' + def.rarity.toUpperCase();
  text(ctx, typeLabel, x + w / 2, artY + artH + 12, 10.5, RARITY_COLORS[def.rarity], 'center', '800');
  // rules text
  wrapText(ctx, cardText(inst), x + w / 2, artY + artH + 27, w - 16, 12, '#f1e9d2', 15);
  if (opts.hotkey) {
    rr(ctx, x + w - 24, y + h - 24, 18, 18, 5);
    ctx.fillStyle = 'rgba(10,12,22,0.85)';
    ctx.fill();
    ctx.strokeStyle = '#6ecbff';
    ctx.stroke();
    text(ctx, opts.hotkey, x + w - 15, y + h - 14, 11, '#6ecbff', 'center', '800');
  }
  if (opts.price != null) {
    rr(ctx, x + w / 2 - 34, y + h - 15, 68, 24, 8);
    ctx.fillStyle = '#3a2a08';
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.stroke();
    text(ctx, `◆ ${opts.price}`, x + w / 2, y + h - 3, 14, '#ffd166', 'center', '900');
  }
  ctx.restore();
}
