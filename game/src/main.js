// EMBERFALL DECK — entry point: game state, action dispatch, render loop.
// A roguelike deckbuilder: 44 cards, 12 enemies + 3 elites + 3 bosses,
// 14 relics, 7 potions, 8 events, 3 acts / 18 floors, seeded runs.

import { W, H } from './render_common.js';
import { drawCombat, enemySlots, GROUND_Y } from './render_combat.js';
import { drawMap } from './render_map.js';
import {
  drawTitle, drawReward, drawShop, drawRest, drawEvent, drawTreasure,
  drawPicker, drawEndScreen, drawDeckOverlay, drawHelpOverlay, drawPauseOverlay,
} from './render_screens.js';
import { attachInput } from './input.js';
import { createRun, loadMeta, recordRun, logLine } from './state.js';
import { dailySeed, randomSeed } from './rng.js';
import { playCard, endTurn, usePotion, aliveEnemies } from './combat.js';
import { needsTarget, cardName, cardFx, cardCost, STATUS_INFO } from './cards.js';
import { RELICS, POTIONS } from './relics.js';
import { findNode } from './map_gen.js';
import {
  enterNode, completeCurrentNode, finishCombatVictory, claimReward,
  buyShopCard, buyShopRelic, buyShopPotion, payCardRemoval,
  restHeal, restUpgradeStart, pickerChoose, pickerCancel, chooseEvent, claimTreasure,
} from './run_flow.js';
import { sfx, toggleMute, isMuted, startMusic } from './audio.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const G = {
  screen: 'title', // title | game
  run: null,
  meta: loadMeta(),
  recorded: false,
  ui: {
    regions: [], hover: null, selectedCard: null, targeting: null,
    floaters: [], banner: null, overlay: null, ascension: 0, muted: false,
  },
};

function resize() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.width = W;
  canvas.height = H;
  canvas.style.width = Math.floor(W * scale) + 'px';
  canvas.style.height = Math.floor(H * scale) + 'px';
}
window.addEventListener('resize', resize);
resize();

// Screenshot poses for the bounty dossier (reachable states, see shots.js).
const shotName = new URLSearchParams(location.search).get('shot');
if (shotName) {
  const pose = setupShot(shotName);
  G.screen = pose.screen;
  G.run = pose.run;
  G.meta = pose.meta;
  G.ui.ascension = pose.ascension;
  G.recorded = true;
}

function announce(msg) {
  if (statusEl) statusEl.textContent = msg;
}
function banner(text) {
  G.ui.banner = { text, t: 1600 };
}
function floater(x, y, text, color, size = 24) {
  G.ui.floaters.push({ x, y, text, color, size, t: 0 });
}

/** Turn combat logic events into floating numbers and sounds. */
function presentEvents(events) {
  const run = G.run;
  if (!run?.combat) return;
  const slots = enemySlots(run.combat.enemies.length);
  const posOf = (who) => who === 'player'
    ? { x: 330, y: GROUND_Y - 150 }
    : { x: slots[run.combat.enemies.indexOf(who)] ?? 900, y: GROUND_Y - 150 };
  for (const ev of events) {
    if (ev.kind === 'dmg') {
      const p = posOf(ev.who);
      floater(p.x, p.y, ev.amount > 0 ? `-${ev.amount}` : 'BLOCKED', ev.who === 'player' ? '#ff5d73' : '#ffd166', ev.amount >= 12 ? 32 : 24);
      if (ev.blocked) floater(p.x, p.y + 30, `🛡 ${ev.blocked}`, '#6ecbff', 17);
      sfx('hit');
    } else if (ev.kind === 'block') {
      const p = posOf(ev.who);
      floater(p.x, p.y + 34, `+${ev.amount} BLOCK`, '#6ecbff', 18);
      sfx('block');
    } else if (ev.kind === 'heal' && ev.amount > 0) {
      const p = posOf(ev.who);
      floater(p.x, p.y, `+${ev.amount} HP`, '#7bd88f', 22);
      sfx('heal');
    } else if (ev.kind === 'status') {
      const p = posOf(ev.who);
      floater(p.x, p.y - 34, `${STATUS_INFO[ev.status].name} +${ev.amount}`, '#e0aaff', 17);
    } else if (ev.kind === 'statusDmg') {
      const p = posOf(ev.who);
      floater(p.x, p.y - 20, `${STATUS_INFO[ev.status].name} -${ev.amount}`, '#ff7b33', 19);
    } else if (ev.kind === 'death') {
      const p = posOf(ev.who);
      floater(p.x, p.y - 10, 'EXTINGUISHED', '#ffb703', 22);
      sfx('death');
    } else if (ev.kind === 'card') {
      sfx('card');
    } else if (ev.kind === 'potion') {
      sfx('potion');
    } else if (ev.kind === 'reshuffle') {
      floater(187, 330, 'RESHUFFLE', '#a8dadc', 16);
    }
  }
  // Combat just ended?
  const c = run.combat;
  if (c.over && run.screen === 'combat') {
    G.ui.selectedCard = null;
    G.ui.targeting = null;
    if (c.won) {
      banner(c.kind === 'boss' ? 'BOSS FELLED!' : 'VICTORY!');
      sfx('win');
      setTimeout(() => { if (G.run === run && run.screen === 'combat') finishCombatVictory(run); }, 650);
    } else {
      banner('THE WATER TAKES YOU');
      sfx('lose');
      setTimeout(() => { if (G.run === run) finishRun(false); }, 800);
    }
  }
}

function finishRun(won) {
  const run = G.run;
  run.screen = won ? 'victory' : 'defeat';
  if (!G.recorded) {
    G.meta = recordRun(G.meta, run, won);
    G.recorded = true;
  }
  announce(won ? 'Victory! You relit the tower.' : 'Defeat. The water takes you.');
}

function startRun(seed) {
  G.run = createRun(seed, G.ui.ascension);
  G.screen = 'game';
  G.recorded = false;
  G.ui.overlay = null;
  G.ui.selectedCard = null;
  G.ui.targeting = null;
  banner('ACT 1 — THE FLOODED STAIR');
  sfx('bell');
  startMusic();
  announce(`New run, seed ${seed}. Choose your first room.`);
}

function tryPlayCard(handIndex) {
  const run = G.run;
  const c = run.combat;
  const inst = c.hand[handIndex];
  if (!inst) return;
  // Refuse unaffordable/unplayable cards before entering target mode.
  if (cardFx(inst).unplayable) { banner((cardName(inst) + ' is unplayable.').toUpperCase()); return; }
  if (cardCost(inst) > c.energy) { banner('NOT ENOUGH ENERGY.'); return; }
  if (needsTarget(inst) && aliveEnemies(c).length > 1) {
    G.ui.selectedCard = handIndex;
    G.ui.targeting = handIndex;
    sfx('click');
    return;
  }
  const target = aliveEnemies(c).length === 1 ? c.enemies.indexOf(aliveEnemies(c)[0]) : null;
  const result = playCard(run, handIndex, target);
  if (!result.ok) {
    banner(result.reason.toUpperCase());
    return;
  }
  G.ui.selectedCard = null;
  G.ui.targeting = null;
  presentEvents(result.events);
  announce(`Played ${cardName(inst)}. Energy ${c.energy}/${c.maxEnergy}.`);
}

function dispatch(action, data) {
  const run = G.run;
  const ui = G.ui;
  if (action === 'key') return handleKey(data);
  if (ui.overlay && !['closeOverlay', 'toggleMute'].includes(action)) return;

  switch (action) {
    case 'newRun': startRun(randomSeed()); break;
    case 'dailyRun': startRun(dailySeed()); break;
    case 'setAscension': ui.ascension = data; sfx('click'); break;
    case 'toTitle': G.screen = 'title'; G.run = null; ui.overlay = null; break;
    case 'openHelp': ui.overlay = 'help'; sfx('click'); break;
    case 'openDeck': if (run) { ui.overlay = 'deck'; sfx('click'); } break;
    case 'openMap': if (run && run.screen !== 'map') { ui.overlay = 'map'; sfx('click'); } break;
    case 'closeOverlay': ui.overlay = null; sfx('click'); break;
    case 'toggleMute': ui.muted = toggleMute(); break;
    case 'relicInfo': {
      const r = RELICS[data];
      banner(`${r.name.toUpperCase()} — ${r.desc}`.slice(0, 64));
      break;
    }
    case 'mapNode': {
      const node = findNode(run.map, data);
      if (!node) break;
      sfx('click');
      const events = enterNode(run, node);
      if (node.type === 'boss') { banner(node.id.includes('a3') ? 'THE KEEPER OF THE NINTH FLAME' : 'BOSS FIGHT'); sfx('bell'); }
      presentEvents(events);
      announce(`Entered ${node.type} room, floor ${run.floor}.`);
      break;
    }
    case 'handCard': tryPlayCard(data); break;
    case 'enemyTarget': {
      if (ui.potionTargeting != null) {
        const result = usePotion(run, ui.potionTargeting, data);
        ui.potionTargeting = null;
        if (result.ok) presentEvents(result.events);
        else banner(result.reason.toUpperCase());
      } else if (ui.targeting != null) {
        const result = playCard(run, ui.targeting, data);
        ui.selectedCard = null;
        ui.targeting = null;
        if (result.ok) presentEvents(result.events);
        else banner(result.reason.toUpperCase());
      }
      break;
    }
    case 'endTurn': {
      if (run.screen !== 'combat' || run.combat.over) break;
      ui.selectedCard = null;
      ui.targeting = null;
      ui.potionTargeting = null;
      sfx('turn');
      const events = endTurn(run);
      presentEvents(events);
      if (!run.combat.over) announce(`Turn ${run.combat.turn}. Energy ${run.combat.energy}/${run.combat.maxEnergy}.`);
      break;
    }
    case 'usePotion': {
      if (!run.combat || run.screen !== 'combat') {
        const id = run.potions[data];
        if (id) banner(`${POTIONS[id].name.toUpperCase()} — ${POTIONS[id].desc}`.slice(0, 64));
        break;
      }
      const def = POTIONS[run.potions[data]];
      const target = def.fx.target && aliveEnemies(run.combat).length > 1 ? null : undefined;
      if (target === null && ui.potionTargeting !== data) {
        ui.potionTargeting = data;
        banner('CLICK AN ENEMY FOR THE POTION');
        break;
      }
      const result = usePotion(run, data, null);
      ui.potionTargeting = null;
      if (result.ok) presentEvents(result.events);
      else banner(result.reason.toUpperCase());
      break;
    }
    case 'claimReward': {
      const outcome = claimReward(run, data);
      sfx('gold');
      if (outcome === 'victory') finishRun(true);
      else if (outcome === 'next-act') banner(`ACT ${run.act} — ${run.act === 2 ? 'THE DROWNED ABBEY' : 'THE NINTH FLAME'}`);
      break;
    }
    case 'buyCard': if (buyShopCard(run, data)) sfx('gold'); else banner('CANNOT AFFORD'); break;
    case 'buyRelic': if (buyShopRelic(run, data)) sfx('gold'); else banner('CANNOT AFFORD'); break;
    case 'buyPotion': if (buyShopPotion(run, data)) sfx('gold'); else banner('CANNOT BUY (GOLD OR BELT FULL)'); break;
    case 'removeCard': if (!payCardRemoval(run)) banner('CANNOT AFFORD REMOVAL'); break;
    case 'restHeal': if (restHeal(run)) sfx('heal'); break;
    case 'restUpgrade': restUpgradeStart(run); break;
    case 'pickerChoose': if (pickerChoose(run, data)) sfx('card'); break;
    case 'pickerCancel': pickerCancel(run); break;
    case 'eventChoice': {
      chooseEvent(run, data);
      sfx('bell');
      if (run.screen === 'defeat') finishRun(false);
      break;
    }
    case 'claimTreasure': if (claimTreasure(run)) sfx('gold'); break;
    case 'leaveNode': {
      const outcome = completeCurrentNode(run);
      if (outcome === 'victory') finishRun(true);
      break;
    }
    case 'clickEmpty':
      if (ui.targeting != null) { ui.targeting = null; ui.selectedCard = null; }
      ui.potionTargeting = null;
      break;
  }
}

function handleKey(key) {
  const run = G.run;
  const ui = G.ui;
  const k = key.toLowerCase();
  if (k === 'escape') {
    if (ui.overlay) { ui.overlay = null; return; }
    if (ui.targeting != null) { ui.targeting = null; ui.selectedCard = null; return; }
    if (ui.potionTargeting != null) { ui.potionTargeting = null; return; }
    if (G.screen === 'game' && run && !['victory', 'defeat'].includes(run.screen)) ui.overlay = 'pause';
    return;
  }
  if (ui.overlay) {
    if (k === 'd' && ui.overlay === 'deck') ui.overlay = null;
    if (k === 'm' && ui.overlay === 'map') ui.overlay = null;
    if (k === 'h' && ui.overlay === 'help') ui.overlay = null;
    return;
  }
  if (G.screen === 'title') {
    if (k === 'enter' || k === ' ') startRun(randomSeed());
    if (k === 'h') ui.overlay = 'help';
    return;
  }
  if (!run) return;
  if (k === 'd') { ui.overlay = 'deck'; return; }
  if (k === 'h') { ui.overlay = 'help'; return; }
  if (k === 'm' && run.screen !== 'map') { ui.overlay = 'map'; return; }
  if (run.screen === 'combat' && !run.combat.over) {
    if (/^[1-9]$/.test(k)) {
      const idx = Number(k) - 1;
      if (ui.targeting != null) {
        const alive = aliveEnemies(run.combat);
        if (alive[idx]) dispatch('enemyTarget', run.combat.enemies.indexOf(alive[idx]));
      } else tryPlayCard(idx);
    }
    if (k === 'e' || k === ' ') dispatch('endTurn');
  }
  if (run.screen === 'reward' && /^[1-9]$/.test(k)) {
    const idx = Number(k) - 1;
    if (idx < run.reward.choices.length) dispatch('claimReward', idx);
  }
  if (run.screen === 'event' && !run.eventResult && /^[1-3]$/.test(k)) {
    dispatch('eventChoice', Number(k) - 1);
  }
}

attachInput(canvas, G.ui, dispatch);

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(100, now - lastTime);
  lastTime = now;
  const ui = G.ui;
  ui.regions = [];
  ui.floaters = ui.floaters.filter((f) => (f.t += dt) < 1150);
  if (ui.banner && (ui.banner.t -= dt) <= 0) ui.banner = null;
  if (G.run?.combat) {
    for (const e of G.run.combat.enemies) {
      if (e.flash > 0) e.flash = Math.max(0, e.flash - dt / 260);
      if (e.lunge > 0) e.lunge = Math.max(0, e.lunge - dt / 420);
    }
  }
  const run = G.run;
  if (G.screen === 'title') {
    drawTitle(ctx, ui, G.meta, now);
  } else if (run) {
    switch (run.screen) {
      case 'map': drawMap(ctx, ui, run, now); break;
      case 'combat': drawCombat(ctx, ui, run, now); break;
      case 'reward': drawReward(ctx, ui, run, now); break;
      case 'shop': drawShop(ctx, ui, run, now); break;
      case 'rest': drawRest(ctx, ui, run, now); break;
      case 'event': drawEvent(ctx, ui, run, now); break;
      case 'treasure': drawTreasure(ctx, ui, run, now); break;
      case 'picker': drawPicker(ctx, ui, run, now); break;
      case 'victory': drawEndScreen(ctx, ui, run, G.meta, true, now); break;
      case 'defeat': drawEndScreen(ctx, ui, run, G.meta, false, now); break;
    }
  }
  if (ui.overlay === 'deck' && run) drawDeckOverlay(ctx, ui, run);
  else if (ui.overlay === 'help') drawHelpOverlay(ctx, ui);
  else if (ui.overlay === 'pause' && run) drawPauseOverlay(ctx, ui, run);
  else if (ui.overlay === 'map' && run) drawMap(ctx, ui, run, now, true);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for the playtest harness (read state, drive real input separately).
window.__emberfall = { G, dispatch, startRun };
announce('Emberfall Deck. Press Enter or click New Run.');
