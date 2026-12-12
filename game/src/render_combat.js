// EMBERFALL DECK — combat scene: lantern keeper vs intent-announcing enemies,
// fanned hand of cards, big energy counter, draw/discard/exhaust piles.

import { W, H, rr, panel, text, button, drawBackdrop, drawTopBar, drawCard, drawStatusChips } from './render_common.js';
import { cardCost, cardFx } from './cards.js';
import { intentLabel } from './enemies.js';

export function enemySlots(count) {
  if (count === 1) return [880];
  if (count === 2) return [760, 1000];
  return [660, 860, 1060];
}
export const GROUND_Y = 262;

export function drawCombat(ctx, ui, run, time) {
  const c = run.combat;
  drawBackdrop(ctx, run.act, time);
  drawTopBar(ctx, ui, run);
  // turn + kind banner
  const kindLabel = c.kind === 'boss' ? '👑 BOSS FIGHT' : c.kind === 'elite' ? '☠ ELITE FIGHT' : '⚔ COMBAT';
  panel(ctx, 24, 52, 300, 30, 'rgba(9,12,24,0.8)');
  text(ctx, `${kindLabel} · Turn ${c.turn}`, 38, 67, 15, '#ffe9bd', 'left', '800');
  // combat log (latest line; full log lives in the deck overlay title)
  panel(ctx, 24, 88, 308, 30, 'rgba(9,12,24,0.62)', 'rgba(255,255,255,0.14)');
  const lastLog = run.log[run.log.length - 1] || '';
  text(ctx, lastLog.length > 46 ? lastLog.slice(0, 45) + '…' : lastLog, 36, 103, 12, '#f1e9d2', 'left', '500');

  drawPlayer(ctx, run, time);
  const slots = enemySlots(c.enemies.length);
  c.enemies.forEach((e, i) => drawEnemy(ctx, ui, run, e, slots[i], i, time));

  if (ui.targeting != null) {
    panel(ctx, W / 2 - 170, 52, 340, 34, 'rgba(90,30,10,0.92)', '#ffb703');
    text(ctx, 'Choose a target — click an enemy (Esc cancels)', W / 2, 69, 14, '#ffe9bd', 'center', '800');
  }

  drawHand(ctx, ui, run);
  drawEnergyAndPiles(ctx, ui, run);
  button(ctx, ui, 1150, 172, 118, 52, 'END TURN', 'endTurn', null, { size: 17, fill: '#7a2d12', hoverFill: '#a03d18', stroke: '#ffb703' });
  text(ctx, 'E / Space', 1209, 238, 11, '#9aa5bd', 'center', '600');
  drawFloaters(ctx, ui);
  if (ui.banner) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, ui.banner.t / 400);
    panel(ctx, W / 2 - 260, 108, 520, 54, 'rgba(20,10,4,0.9)', '#ffb703');
    text(ctx, ui.banner.text, W / 2, 135, 26, '#ffe9bd', 'center', '900', 'Georgia, serif');
    ctx.restore();
  }
}

function drawPlayer(ctx, run, time) {
  const c = run.combat;
  const x = 330;
  const bob = Math.sin(time / 620) * 3;
  const y = GROUND_Y + bob;
  // lantern glow
  const glow = ctx.createRadialGradient(x + 52, y - 92, 6, x + 52, y - 92, 130);
  glow.addColorStop(0, 'rgba(255,190,80,0.5)');
  glow.addColorStop(1, 'rgba(255,190,80,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 90, y - 230, 280, 280);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(x, GROUND_Y + 8, 52, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // robe
  const robe = ctx.createLinearGradient(x, y - 150, x, y);
  robe.addColorStop(0, '#31556e');
  robe.addColorStop(1, '#16283a');
  ctx.fillStyle = robe;
  ctx.beginPath();
  ctx.moveTo(x - 44, y);
  ctx.quadraticCurveTo(x - 38, y - 105, x - 16, y - 138);
  ctx.lineTo(x + 16, y - 138);
  ctx.quadraticCurveTo(x + 38, y - 105, x + 44, y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(168,218,220,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // sash + hood + face
  ctx.fillStyle = '#e4572e';
  ctx.fillRect(x - 30, y - 78, 60, 10);
  ctx.fillStyle = '#223d55';
  ctx.beginPath();
  ctx.arc(x, y - 146, 27, Math.PI, 0);
  ctx.quadraticCurveTo(x + 24, y - 112, x + 12, y - 110);
  ctx.lineTo(x - 12, y - 110);
  ctx.quadraticCurveTo(x - 24, y - 112, x - 27, y - 146);
  ctx.fill();
  ctx.fillStyle = '#0b1220';
  ctx.beginPath();
  ctx.ellipse(x, y - 138, 16, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(x - 6, y - 140, 2.6, 0, Math.PI * 2);
  ctx.arc(x + 6, y - 140, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // arm + lantern
  ctx.strokeStyle = '#223d55';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 24, y - 112);
  ctx.lineTo(x + 52, y - 104);
  ctx.stroke();
  const lx = x + 52;
  const ly = y - 92 + Math.sin(time / 480) * 2;
  ctx.strokeStyle = '#e8b34b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(lx, ly - 22);
  ctx.lineTo(lx, ly - 12);
  ctx.stroke();
  rr(ctx, lx - 13, ly - 12, 26, 34, 6);
  ctx.fillStyle = '#ffb703';
  ctx.fill();
  ctx.strokeStyle = '#7a4a12';
  ctx.stroke();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath();
  ctx.ellipse(lx, ly + 5, 6, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // name + HP + block + statuses
  text(ctx, 'LANTERN KEEPER (you)', x, GROUND_Y + 24, 13, '#a8dadc', 'center', '800');
  drawHpBar(ctx, x - 62, GROUND_Y + 34, 124, run.hp, run.maxHp, c.playerBlock);
  drawStatusChips(ctx, c.playerStatuses, 24, 128, 'left');
}

export function drawHpBar(ctx, x, y, w, hp, maxHp, block = 0) {
  rr(ctx, x, y, w, 17, 6);
  ctx.fillStyle = 'rgba(10,10,16,0.85)';
  ctx.fill();
  const frac = Math.max(0, hp / maxHp);
  if (frac > 0) {
    rr(ctx, x + 1, y + 1, Math.max(8, (w - 2) * frac), 15, 5);
    ctx.fillStyle = frac > 0.35 ? '#d90429' : '#ff7b33';
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  rr(ctx, x, y, w, 17, 6);
  ctx.stroke();
  text(ctx, `${hp} / ${maxHp}`, x + w / 2, y + 9, 12, '#fff', 'center', '800');
  if (block > 0) {
    ctx.beginPath();
    ctx.arc(x - 4, y + 8, 14, 0, Math.PI * 2);
    ctx.fillStyle = '#4361ee';
    ctx.fill();
    ctx.strokeStyle = '#b8c6ff';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, String(block), x - 4, y + 9, 13, '#fff', 'center', '900');
  }
}

function drawEnemy(ctx, ui, run, e, x, index, time) {
  const c = run.combat;
  const scale = e.boss ? 1.42 : e.elite ? 1.14 : 0.92;
  const bob = Math.sin(time / 700 + index * 2.1) * 3;
  const lunge = e.lunge > 0 ? -Math.sin(Math.min(1, e.lunge) * Math.PI) * 26 : 0;
  const ex = x + lunge;
  const y = GROUND_Y + bob;
  const dead = e.hp <= 0;
  ctx.save();
  if (dead) ctx.globalAlpha = 0.28;
  // shadow + targeting ring
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(x, GROUND_Y + 8, 54 * scale, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  if (ui.targeting != null && !dead) {
    ctx.strokeStyle = '#ffb703';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.ellipse(x, GROUND_Y + 6, 66 * scale, 17, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  drawEnemyBody(ctx, e, ex, y, scale, time);
  if (e.flash > 0) {
    ctx.globalAlpha = e.flash * 0.55;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(ex, y - 62 * scale, 46 * scale, 66 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = dead ? 0.28 : 1;
  }
  ctx.restore();

  const topY = GROUND_Y - 138 * scale;
  if (!dead) {
    drawIntentPill(ctx, e, x, topY - 36, run.ascension, run.combat.playerStatuses);
    drawStatusChips(ctx, e.statuses, x, topY - 80, 'center');
  }
  text(ctx, e.name.toUpperCase(), x, GROUND_Y + 24, e.boss ? 15 : 13, e.boss ? '#ff8fab' : e.elite ? '#ffb703' : '#f1e9d2', 'center', '800');
  drawHpBar(ctx, x - 62, GROUND_Y + 34, 124, e.hp, e.maxHp, e.block);
  if (!dead) ui.regions.push({ x: x - 70 * scale, y: topY - 10, w: 140 * scale, h: GROUND_Y - topY + 30, action: 'enemyTarget', data: index });
}

/** The announced next move — the planning heart of the game. */
export function drawIntentPill(ctx, e, x, y, ascension = 0, playerStatuses = {}) {
  const move = e.intent;
  const label = intentLabel(e, ascension, playerStatuses)
    .replace('⚔', 'ATK').replace('🛡', 'BLOCK').replace('▲', 'BUFF:').replace('▼', 'HEX:');
  const color = move.kind === 'attack' ? '#ef476f' : move.kind === 'block' ? '#4cc9f0' : move.kind === 'buff' ? '#ffb703' : '#c77dff';
  ctx.font = '800 15px system-ui, sans-serif';
  const w = Math.max(86, ctx.measureText(label).width + 34);
  rr(ctx, x - w / 2, y, w, 30, 15);
  ctx.fillStyle = 'rgba(10,8,18,0.92)';
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // little pointer triangle
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - 7, y + 30);
  ctx.lineTo(x + 7, y + 30);
  ctx.lineTo(x, y + 39);
  ctx.closePath();
  ctx.fill();
  text(ctx, label, x, y + 16, 15, color, 'center', '900');
  text(ctx, 'intent', x, y - 9, 10, '#9aa5bd', 'center', '700');
}

function drawEnemyBody(ctx, e, x, groundY, s, time) {
  const art = e.def.art;
  const hue = art.hue;
  const body = ctx.createLinearGradient(x, groundY - 140 * s, x, groundY);
  body.addColorStop(0, `hsl(${hue}, 55%, ${art.glow ? 42 : 34}%)`);
  body.addColorStop(1, `hsl(${hue}, 60%, 16%)`);
  ctx.fillStyle = body;
  ctx.strokeStyle = `hsla(${hue}, 80%, 70%, 0.65)`;
  ctx.lineWidth = 2;
  const wob = Math.sin(time / 520 + x) * 2;
  if (art.body === 'serpent') {
    ctx.beginPath();
    ctx.moveTo(x - 58 * s, groundY);
    ctx.bezierCurveTo(x - 70 * s, groundY - 70 * s, x + 30 * s, groundY - 60 * s, x + 18 * s, groundY - 118 * s);
    ctx.bezierCurveTo(x + 12 * s, groundY - 142 * s, x - 28 * s, groundY - 146 * s, x - 34 * s, groundY - 120 * s);
    ctx.bezierCurveTo(x - 40 * s, groundY - 88 * s, x + 44 * s, groundY - 84 * s, x + 52 * s, groundY);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (art.body === 'beast') {
    ctx.beginPath();
    ctx.ellipse(x, groundY - 42 * s, 58 * s, 36 * s, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.beginPath(); // head
    ctx.ellipse(x - 52 * s, groundY - 72 * s, 30 * s, 24 * s, -0.3, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = `hsl(${hue}, 55%, 22%)`;
    for (const dx of [-38, -14, 22, 44]) ctx.fillRect(x + dx * s - 6 * s, groundY - 34 * s, 12 * s, 34 * s);
    if (art.ears) {
      ctx.fillStyle = body;
      for (const dx of [-66, -42]) {
        ctx.beginPath();
        ctx.moveTo(x + dx * s, groundY - 92 * s);
        ctx.lineTo(x + (dx + 8) * s, groundY - 122 * s);
        ctx.lineTo(x + (dx + 16) * s, groundY - 90 * s);
        ctx.closePath(); ctx.fill();
      }
    }
    // teeth
    ctx.fillStyle = '#fff8ea';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      const tx = x - (74 - i * 11) * s;
      ctx.moveTo(tx, groundY - 58 * s);
      ctx.lineTo(tx + 5 * s, groundY - 44 * s);
      ctx.lineTo(tx + 10 * s, groundY - 58 * s);
      ctx.closePath(); ctx.fill();
    }
  } else if (art.body === 'wisp' || art.body === 'blob' || art.body === 'imp') {
    const cy = groundY - (art.body === 'wisp' ? 84 : 58) * s + wob;
    ctx.beginPath();
    ctx.ellipse(x, cy, 44 * s, (art.body === 'wisp' ? 52 : 56) * s, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    if (art.body === 'wisp') { // flame tail
      ctx.beginPath();
      ctx.moveTo(x - 30 * s, cy + 40 * s);
      ctx.quadraticCurveTo(x, cy + 96 * s, x + 30 * s, cy + 40 * s);
      ctx.quadraticCurveTo(x, cy + 58 * s, x - 30 * s, cy + 40 * s);
      ctx.fill();
    }
    if (art.body === 'imp') {
      ctx.strokeStyle = `hsl(${hue}, 55%, 30%)`;
      ctx.lineWidth = 9 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - 38 * s, cy + 6 * s);
      ctx.lineTo(x - 62 * s, cy + 34 * s);
      ctx.moveTo(x + 38 * s, cy + 6 * s);
      ctx.lineTo(x + 62 * s, cy - 16 * s);
      ctx.stroke();
    }
    if (art.mouth) {
      ctx.fillStyle = '#160a12';
      ctx.beginPath();
      ctx.ellipse(x, cy + 24 * s, 26 * s, 15 * s, 0, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = '#fff8ea';
      for (let i = 0; i < 5; i++) {
        const tx = x - 22 * s + i * 11 * s;
        ctx.beginPath();
        ctx.moveTo(tx, cy + 24 * s);
        ctx.lineTo(tx + 5 * s, cy + 36 * s);
        ctx.lineTo(tx + 10 * s, cy + 24 * s);
        ctx.closePath(); ctx.fill();
      }
    }
  } else { // robe / brute: tall figure
    const wide = art.body === 'brute' ? 52 : 40;
    ctx.beginPath();
    ctx.moveTo(x - wide * s, groundY);
    ctx.quadraticCurveTo(x - (wide - 4) * s, groundY - 96 * s, x - 18 * s, groundY - 126 * s);
    ctx.lineTo(x + 18 * s, groundY - 126 * s);
    ctx.quadraticCurveTo(x + (wide - 4) * s, groundY - 96 * s, x + wide * s, groundY);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // arms
    ctx.strokeStyle = `hsl(${hue}, 55%, 26%)`;
    ctx.lineWidth = 13 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 30 * s, groundY - 104 * s);
    ctx.lineTo(x - (wide + 14) * s, groundY - 52 * s + wob);
    ctx.moveTo(x + 30 * s, groundY - 104 * s);
    ctx.lineTo(x + (wide + 14) * s, groundY - 58 * s - wob);
    ctx.stroke();
    // sash + collar trim so robes read as characters, not cones
    ctx.fillStyle = `hsl(${hue}, 75%, 55%)`;
    ctx.fillRect(x - (wide - 12) * s, groundY - 72 * s, (wide - 12) * 2 * s, 8 * s);
    ctx.beginPath();
    ctx.moveTo(x - 18 * s, groundY - 126 * s);
    ctx.lineTo(x, groundY - 104 * s);
    ctx.lineTo(x + 18 * s, groundY - 126 * s);
    ctx.lineTo(x + 10 * s, groundY - 126 * s);
    ctx.lineTo(x, groundY - 112 * s);
    ctx.lineTo(x - 10 * s, groundY - 126 * s);
    ctx.closePath();
    ctx.fill();
    if (art.staff) {
      ctx.strokeStyle = '#8a6a3b';
      ctx.lineWidth = 5 * s;
      ctx.beginPath();
      ctx.moveTo(x + (wide + 16) * s, groundY - 150 * s);
      ctx.lineTo(x + (wide + 16) * s, groundY - 4 * s);
      ctx.stroke();
      ctx.fillStyle = `hsl(${hue}, 90%, 68%)`;
      ctx.beginPath();
      ctx.arc(x + (wide + 16) * s, groundY - 156 * s, 9 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    if (art.spikes) {
      ctx.fillStyle = `hsl(${hue}, 70%, 55%)`;
      for (let i = 0; i < 6; i++) {
        const sx = x - 42 * s + i * 17 * s;
        ctx.beginPath();
        ctx.moveTo(sx, groundY - 96 * s);
        ctx.lineTo(sx + 7 * s, groundY - 128 * s);
        ctx.lineTo(sx + 14 * s, groundY - 96 * s);
        ctx.closePath(); ctx.fill();
      }
    }
  }
  // head extras + eyes (all bodies)
  const headY = groundY - (art.body === 'beast' ? 78 : art.body === 'wisp' ? 96 : art.body === 'blob' || art.body === 'imp' ? 74 : 132) * s + (art.body === 'wisp' ? wob : 0);
  const headX = art.body === 'beast' ? x - 56 * s : x;
  if (art.horns) {
    ctx.strokeStyle = '#e8dcc3';
    ctx.lineWidth = 6 * s;
    ctx.lineCap = 'round';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(headX + dir * 16 * s, headY - 12 * s);
      ctx.quadraticCurveTo(headX + dir * 38 * s, headY - 34 * s, headX + dir * 34 * s, headY - 56 * s);
      ctx.stroke();
    }
  }
  if (art.hood) {
    ctx.fillStyle = `hsl(${hue}, 50%, 20%)`;
    ctx.beginPath();
    ctx.arc(headX, headY, 26 * s, Math.PI * 0.95, Math.PI * 2.05);
    ctx.quadraticCurveTo(headX + 22 * s, headY + 22 * s, headX + 10 * s, headY + 24 * s);
    ctx.lineTo(headX - 10 * s, headY + 24 * s);
    ctx.quadraticCurveTo(headX - 22 * s, headY + 22 * s, headX - 26 * s, headY);
    ctx.fill();
    ctx.fillStyle = '#070b14';
    ctx.beginPath();
    ctx.ellipse(headX, headY + 4 * s, 15 * s, 18 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (art.helm) {
    ctx.fillStyle = '#c9a227';
    ctx.beginPath();
    ctx.arc(headX, headY - 2 * s, 24 * s, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(headX - 24 * s, headY - 4 * s, 48 * s, 7 * s);
  }
  if (art.bell) {
    ctx.fillStyle = '#e8b34b';
    ctx.beginPath();
    ctx.moveTo(headX + 34 * s, headY - 44 * s);
    ctx.quadraticCurveTo(headX + 52 * s, headY - 44 * s, headX + 54 * s, headY - 16 * s);
    ctx.lineTo(headX + 30 * s, headY - 16 * s);
    ctx.quadraticCurveTo(headX + 32 * s, headY - 44 * s, headX + 34 * s, headY - 44 * s);
    ctx.fill();
  }
  if (art.wings) {
    ctx.fillStyle = `hsla(${hue}, 70%, 40%, 0.75)`;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + dir * 20 * s, groundY - 110 * s);
      ctx.quadraticCurveTo(x + dir * 105 * s, groundY - 175 * s, x + dir * 92 * s, groundY - 78 * s);
      ctx.quadraticCurveTo(x + dir * 55 * s, groundY - 96 * s, x + dir * 24 * s, groundY - 70 * s);
      ctx.closePath(); ctx.fill();
    }
  }
  // glowing eyes
  const eyeColor = art.glow ? '#ffe66d' : '#ff5964';
  ctx.fillStyle = eyeColor;
  const eyes = art.eyes || 2;
  for (let i = 0; i < eyes; i++) {
    const ex = headX + (i - (eyes - 1) / 2) * 15 * s;
    ctx.beginPath();
    ctx.arc(ex, headY + 2 * s, 3.4 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHand(ctx, ui, run) {
  const c = run.combat;
  const n = c.hand.length;
  if (!n) {
    text(ctx, 'Hand empty — end your turn', W / 2, 400, 16, '#9aa5bd', 'center', '600');
    return;
  }
  const cardW = 116;
  const cardH = 160;
  const step = Math.min(130, 800 / n);
  const totalW = step * (n - 1) + cardW;
  const startX = W / 2 - totalW / 2;
  c.hand.forEach((inst, i) => {
    const x = startX + i * step;
    const y = 312 + Math.abs(i - (n - 1) / 2) * 2;
    const playable = cardCost(inst) <= c.energy && !cardFx(inst).unplayable;
    drawCard(ctx, inst, x, y, cardW, cardH, {
      selected: ui.selectedCard === i,
      playable,
      dim: !playable,
      hotkey: String(i + 1),
    });
    ui.regions.push({ x, y: y - (ui.selectedCard === i ? 16 : 0), w: cardW, h: cardH, action: 'handCard', data: i });
  });
}

function drawPile(ctx, ui, x, y, count, label, action, color) {
  rr(ctx, x, y, 62, 86, 8);
  ctx.fillStyle = '#1c1626';
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
  rr(ctx, x + 6, y + 6, 50, 74, 6);
  ctx.strokeStyle = 'rgba(255,233,189,0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();
  text(ctx, '✦', x + 31, y + 34, 22, color, 'center', '800');
  text(ctx, String(count), x + 31, y + 62, 20, '#fff', 'center', '900');
  text(ctx, label, x + 31, y + 100, 11, '#cfd8ff', 'center', '800');
  if (action) ui.regions.push({ x, y, w: 62, h: 92, action, data: null });
}

function drawEnergyAndPiles(ctx, ui, run) {
  const c = run.combat;
  // BIG energy counter
  const ex = 86;
  const ey = 386;
  const glow = ctx.createRadialGradient(ex, ey, 8, ex, ey, 66);
  glow.addColorStop(0, 'rgba(244,162,89,0.65)');
  glow.addColorStop(1, 'rgba(244,162,89,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(ex - 70, ey - 70, 140, 140);
  ctx.beginPath();
  ctx.arc(ex, ey, 44, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(ex - 12, ey - 14, 6, ex, ey, 46);
  g.addColorStop(0, '#ffd166');
  g.addColorStop(0.6, '#f4842c');
  g.addColorStop(1, '#b34a12');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#ffe9bd';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, `${c.energy}/${c.maxEnergy}`, ex, ey - 4, 30, '#fff8ea', 'center', '900');
  text(ctx, 'ENERGY', ex, ey + 22, 12, '#5c2a05', 'center', '900');
  drawPile(ctx, ui, 156, 340, c.drawPile.length, 'DRAW PILE', 'openDeck', '#a8dadc');
  drawPile(ctx, ui, 1052, 340, c.discard.length, 'DISCARD', null, '#9aa5bd');
  drawPile(ctx, ui, 1132, 340, c.exhaustPile.length, 'EXHAUST', null, '#c77dff');
  text(ctx, `deck ${run.deck.length} cards`, 187, 456, 11, '#7d8699', 'center', '600');
}

function drawFloaters(ctx, ui) {
  for (const f of ui.floaters) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1100);
    text(ctx, f.text, f.x, f.y - f.t / 22, f.size || 24, f.color, 'center', '900');
    ctx.restore();
  }
}
