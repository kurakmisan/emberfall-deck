// EMBERFALL DECK — the tower map: 3 acts side by side, branching rooms,
// the road taken, the rooms you may enter next, and the boss ending each act.

import { W, H, rr, panel, text, drawBackdrop, drawTopBar } from './render_common.js';
import { NODE_TYPES, ACT_NAMES, availableNodes, findNode } from './map_gen.js';
import { BOSSES } from './enemies.js';

const PANEL_W = 396;
const PANEL_Y = 88;
const PANEL_H = 322;

export function nodePos(actMap, node, panelX) {
  const floorY = PANEL_Y + PANEL_H - 36 - node.floor * ((PANEL_H - 112) / 5);
  const frac = node.cols === 1 ? 0.5 : 0.12 + (node.col / (node.cols - 1)) * 0.64; // room for labels on the right
  return { x: panelX + frac * PANEL_W, y: floorY };
}

export function drawMap(ctx, ui, run, time, viewOnly = false) {
  drawBackdrop(ctx, run.act, time);
  drawTopBar(ctx, ui, run, { showButtons: !viewOnly });
  text(ctx, 'MAP OF ROOMS — choose your next room', W / 2, 64, 21, '#ffe9bd', 'center', '900', 'Georgia, serif');
  const available = viewOnly ? [] : availableNodes(run.map, run.act, run.currentNodeId);
  const availableIds = new Set(available.map((n) => n.id));

  run.map.forEach((actMap, ai) => {
    const act = ai + 1;
    const px = 24 + ai * (PANEL_W + 22);
    const isCurrent = act === run.act;
    panel(ctx, px, PANEL_Y, PANEL_W, PANEL_H,
      isCurrent ? 'rgba(16,20,38,0.92)' : 'rgba(10,12,24,0.78)',
      isCurrent ? '#ffb703' : 'rgba(255,255,255,0.18)');
    text(ctx, `ACT ${act} · ${ACT_NAMES[ai].toUpperCase()}`, px + PANEL_W / 2, PANEL_Y + 20, 15,
      isCurrent ? '#ffd166' : act < run.act ? '#7bd88f' : '#7d8699', 'center', '900');
    text(ctx, act < run.act ? 'boss defeated ✓' : act === run.act ? `boss: ${BOSSES[act].name}` : 'sealed above',
      px + PANEL_W / 2, PANEL_Y + 40, 12, '#9aa5bd', 'center', '600');
    // edges
    for (const row of actMap.floors) for (const node of row) {
      const a = nodePos(actMap, node, px);
      for (const nextId of node.next) {
        const next = findNode(run.map, nextId);
        const b = nodePos(actMap, next, px);
        const travelled = node.done && (next.done || next.id === run.currentNodeId || run.pathTaken.includes(next.id));
        const open = availableIds.has(nextId) && (node.id === run.currentNodeId || !run.currentNodeId);
        ctx.strokeStyle = travelled ? '#ffd166' : open ? 'rgba(255,183,3,0.85)' : 'rgba(160,175,210,0.35)';
        ctx.lineWidth = travelled || open ? 3.6 : 1.8;
        ctx.setLineDash(travelled || open ? [] : [5, 6]);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    // nodes
    for (const row of actMap.floors) for (const node of row) {
      const p = nodePos(actMap, node, px);
      const info = NODE_TYPES[node.type];
      const isAvailable = availableIds.has(node.id);
      const isCurrentNode = node.id === run.currentNodeId;
      const r = node.type === 'boss' ? 20 : 16;
      if (isAvailable) {
        const pulse = 1 + Math.sin(time / 260) * 0.12;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * pulse + 6, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffb703';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = node.done ? '#2e4a34' : isAvailable ? '#4a2c10' : '#1a2138';
      ctx.fill();
      ctx.strokeStyle = isCurrentNode ? '#fff' : info.color;
      ctx.lineWidth = isCurrentNode || node.type === 'boss' ? 3.2 : 2.2;
      ctx.stroke();
      text(ctx, node.done ? '✓' : info.icon, p.x, p.y + 1, node.type === 'boss' ? 20 : 16,
        node.done ? '#7bd88f' : info.color, 'center', '900');
      // Room-type label sits to the RIGHT of the node, clear of the row below.
      if (!isCurrentNode) {
        ctx.font = '800 10px system-ui, sans-serif';
        const lw = ctx.measureText(info.name).width;
        rr(ctx, p.x + r + 3, p.y - 7, lw + 8, 15, 6);
        ctx.fillStyle = 'rgba(9,12,24,0.82)';
        ctx.fill();
        text(ctx, info.name, p.x + r + 7, p.y + 1, 10, isAvailable ? '#ffe9bd' : '#aab3c8', 'left', '800');
      }
      if (isCurrentNode) {
        rr(ctx, p.x + r + 3, p.y - 9, 40, 18, 8);
        ctx.fillStyle = '#fff';
        ctx.fill();
        text(ctx, 'YOU', p.x + r + 23, p.y, 11, '#14101e', 'center', '900');
      }
      if (isAvailable && !viewOnly) {
        ui.regions.push({ x: p.x - r - 4, y: p.y - r - 4, w: (r + 4) * 2, h: (r + 4) * 2 + 14, action: 'mapNode', data: node.id });
      }
    }
    // floor numbers
    for (let f = 0; f < 6; f++) {
      const y = PANEL_Y + PANEL_H - 36 - f * ((PANEL_H - 112) / 5);
      text(ctx, String(ai * 6 + f + 1), px + 14, y, 11, '#5f6b84', 'center', '700');
    }
  });

  // legend
  const legend = Object.values(NODE_TYPES);
  let lx = 70;
  panel(ctx, 40, 424, W - 80, 42, 'rgba(9,12,24,0.88)');
  for (const info of legend) {
    ctx.beginPath();
    ctx.arc(lx + 12, 445, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#1a2138';
    ctx.fill();
    ctx.strokeStyle = info.color;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, info.icon, lx + 12, 446, 12, info.color, 'center', '900');
    text(ctx, info.name, lx + 30, 445, 13, '#f1e9d2', 'left', '700');
    lx += 52 + info.name.length * 8.4;
  }
  text(ctx, viewOnly ? 'Esc / M to return' : 'Gold ring = room you may enter · the boss ends the act',
    W - 60, 445, 12.5, '#9aa5bd', 'right', '600');
}
