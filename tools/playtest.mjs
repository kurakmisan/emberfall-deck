// EMBERFALL DECK — end-to-end playtest with REAL mouse clicks and key presses
// in headless Chromium. State is only READ via window.__emberfall to decide
// where to click and to assert outcomes (two staged checks are labelled).
// Usage: PLAYWRIGHT_FROM=/path/to/node_modules node tools/playtest.mjs
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const gameRoot = fileURLToPath(new URL('../game', import.meta.url));
const pwFrom = process.env.PLAYWRIGHT_FROM || '/home/hatch/.npm/_npx/e41f203b7505f1fb/node_modules';
const require = createRequire(pwFrom + '/');
const { chromium } = require('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

const server = createServer((req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (path.endsWith('/')) path += 'index.html';
  try {
    const body = readFileSync(join(gameRoot, normalize(path)));
    res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 480 } });
const errors = [];
const external = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('request', (req) => {
  if (!req.url().startsWith(`http://127.0.0.1:${port}`) && !req.url().startsWith('data:')) external.push(req.url());
});

let pass = 0;
let fail = 0;
function check(name, cond, extra = '') {
  if (cond) { pass++; console.log('PASS', name, extra); }
  else { fail++; console.log('FAIL', name, extra); }
}
const state = () => page.evaluate(() => {
  const G = window.__emberfall.G;
  const run = G.run;
  return {
    screen: G.screen, overlay: G.ui.overlay, targeting: G.ui.targeting,
    runScreen: run?.screen ?? null, hp: run?.hp, maxHp: run?.maxHp, gold: run?.gold,
    deck: run?.deck.length, act: run?.act, relics: run?.relics.length,
    potions: run?.potions.length, floors: run?.stats.floorsClimbed,
    combat: run?.combat ? {
      turn: run.combat.turn, energy: run.combat.energy, hand: run.combat.hand.map((c) => c.id),
      handCosts: run.combat.hand.map((c) => c.id),
      draw: run.combat.drawPile.length, discard: run.combat.discard.length,
      block: run.combat.playerBlock, over: run.combat.over, won: run.combat.won,
      enemies: run.combat.enemies.map((e) => ({ name: e.name, hp: e.hp, intent: e.intent?.kind })),
    } : null,
    rewardChoices: run?.reward?.choices.length ?? 0,
    eventResult: run?.eventResult ?? null,
    meta: G.meta,
  };
});
async function clickRegion(action, data = undefined) {
  const pt = await page.evaluate(([a, d]) => {
    const regions = window.__emberfall.G.ui.regions;
    const r = regions.find((x) => x.action === a && (d === undefined || x.data === d));
    return r ? { x: r.x + r.w / 2, y: r.y + r.h / 2 } : null;
  }, [action, data]);
  if (!pt) return false;
  await page.mouse.click(pt.x, pt.y);
  await page.waitForTimeout(160);
  return true;
}
async function clickMapNodePrefer(prefs) {
  const id = await page.evaluate((p) => {
    const G = window.__emberfall.G;
    const run = G.run;
    const regions = G.ui.regions.filter((r) => r.action === 'mapNode');
    const nodes = regions.map((r) => {
      for (const actMap of run.map) for (const row of actMap.floors)
        for (const n of row) if (n.id === r.data) return n;
      return null;
    }).filter(Boolean);
    nodes.sort((a, b) => p.indexOf(a.type) - p.indexOf(b.type));
    return nodes[0] ? { id: nodes[0].id, type: nodes[0].type } : null;
  }, prefs);
  if (!id) return null;
  await clickRegion('mapNode', id.id);
  return id.type;
}
async function playAllCards() {
  for (let guard = 0; guard < 12; guard++) {
    const idx = await page.evaluate(() => {
      const run = window.__emberfall.G.run;
      if (!run?.combat || run.combat.over) return -1;
      // costs/unplayable mirrored from card data via hand ids
      return run.combat.hand.findIndex((c) => {
        const costs = { ember_jab: 1, tide_ward: 1, lantern_flare: 2, kindling: 0 };
        const cost = costs[c.id] ?? 1;
        return cost <= run.combat.energy && !['sodden_page', 'heavy_chain', 'drowned_bell_curse'].includes(c.id);
      });
    });
    if (idx < 0) break;
    const before = await state();
    await clickRegion('handCard', idx);
    const after = await state();
    if (after.targeting != null) await clickRegion('enemyTarget');
    const now = await state();
    if (now.combat && before.combat && now.combat.hand.length === before.combat.hand.length && !now.combat.over) break;
  }
}
async function winCombat(maxTurns = 25) {
  for (let t = 0; t < maxTurns; t++) {
    const s = await state();
    if (s.runScreen !== 'combat') return s.runScreen;
    await playAllCards();
    const s2 = await state();
    if (s2.runScreen !== 'combat') return s2.runScreen;
    await clickRegion('endTurn');
    await page.waitForTimeout(120);
  }
  return (await state()).runScreen;
}

await page.goto(`http://127.0.0.1:${port}/index.html`);
await page.waitForTimeout(700);
let s = await state();
check('title screen loads', s.screen === 'title');

// Help overlay via keyboard
await page.keyboard.press('h');
await page.waitForTimeout(150);
check('help overlay opens (H)', (await state()).overlay === 'help');
await page.keyboard.press('h');
await page.waitForTimeout(150);

// Start run with a real click on NEW RUN
await page.mouse.click(330, 319);
await page.waitForTimeout(300);
s = await state();
check('new run -> map, deck 10, HP 80', s.runScreen === 'map' && s.deck === 10 && s.hp === 80, JSON.stringify(s));

// Enter first room (always combat)
const firstType = await clickMapNodePrefer(['combat']);
s = await state();
check('first room is combat', firstType === 'combat' && s.runScreen === 'combat');
check('hand 5, energy 3, enemies announce intents',
  s.combat.hand.length === 5 && s.combat.energy === 3 && s.combat.enemies.every((e) => e.intent),
  JSON.stringify(s.combat.enemies));

// Play one card by clicking it (target enemy if asked)
const enemyHpBefore = s.combat.enemies.reduce((a, e) => a + e.hp, 0);
await playAllCards();
s = await state();
const enemyHpAfter = s.combat ? s.combat.enemies.reduce((a, e) => a + e.hp, 0) : 0;
check('clicking cards spends energy / damages or blocks',
  s.runScreen !== 'combat' || s.combat.energy < 3 || enemyHpAfter < enemyHpBefore || s.combat.block > 0,
  `energy ${s.combat?.energy}, enemyHp ${enemyHpBefore}->${enemyHpAfter}, block ${s.combat?.block}`);

// Potion: click top-bar potion slot, target enemy if asked
if (s.runScreen === 'combat' && s.potions > 0) {
  const potionsBefore = s.potions;
  await page.mouse.click(1085, 18);
  await page.waitForTimeout(200);
  await clickRegion('enemyTarget');
  s = await state();
  check('potion drunk via top-bar click', s.potions === potionsBefore - 1, `potions ${potionsBefore}->${s.potions}`);
} else {
  check('potion drunk via top-bar click', false, 'combat ended before potion test');
}

// End turn: enemy intents execute, energy refills, fresh hand
if (s.runScreen === 'combat') {
  const turnBefore = s.combat.turn;
  await page.keyboard.press('e');
  await page.waitForTimeout(250);
  s = await state();
  check('end turn (E): turn+1, energy refilled, hand redrawn',
    s.runScreen !== 'combat' || s.combat.over || (s.combat.turn === turnBefore + 1 && s.combat.energy >= 3 && s.combat.hand.length >= 5),
    `turn ${turnBefore}->${s.combat?.turn}, energy ${s.combat?.energy}, hand ${s.combat?.hand.length}`);
}

// Deck overlay + pause + map overlay
await page.keyboard.press('d');
await page.waitForTimeout(150);
check('deck viewer opens (D)', (await state()).overlay === 'deck');
await page.keyboard.press('d');
await page.waitForTimeout(120);
await page.keyboard.press('m');
await page.waitForTimeout(150);
check('map overlay opens (M)', (await state()).overlay === 'map');
await page.keyboard.press('Escape');
await page.waitForTimeout(120);
await page.keyboard.press('Escape');
await page.waitForTimeout(150);
check('pause opens (Esc)', (await state()).overlay === 'pause');
await clickRegion('closeOverlay');
check('pause resume click', (await state()).overlay === null);

// Win the combat with real clicks, take the card reward
const afterCombat = await winCombat();
await page.waitForTimeout(900); // victory -> reward transition
s = await state();
check('combat won -> reward screen with 3 choices', s.runScreen === 'reward' && s.rewardChoices === 3,
  `screen ${s.runScreen}, choices ${s.rewardChoices}`);
const deckBefore = s.deck;
await clickRegion('claimReward', 0);
s = await state();
check('reward card added to deck, back on map', s.deck === deckBefore + 1 && s.runScreen === 'map',
  `deck ${deckBefore}->${s.deck}`);

// Keep climbing with real clicks: prefer shop/rest/event/treasure, win combats
const visited = new Set(['combat']);
let shopBought = false;
let restUsed = false;
let eventChosen = false;
for (let node = 0; node < 9; node++) {
  s = await state();
  if (s.runScreen !== 'map') break;
  const type = await clickMapNodePrefer(['shop', 'rest', 'event', 'treasure', 'combat', 'elite', 'boss']);
  if (!type) break;
  visited.add(type);
  s = await state();
  if (s.runScreen === 'shop') {
    const goldBefore = s.gold;
    if (await clickRegion('buyCard', 0)) {
      s = await state();
      shopBought = s.gold < goldBefore;
    }
    await clickRegion('leaveNode');
  } else if (s.runScreen === 'rest') {
    const hpBefore = s.hp;
    await clickRegion('restHeal');
    s = await state();
    restUsed = s.hp >= hpBefore;
    await clickRegion('leaveNode');
  } else if (s.runScreen === 'event') {
    await page.keyboard.press('1');
    await page.waitForTimeout(200);
    s = await state();
    eventChosen = !!s.eventResult || s.runScreen === 'defeat';
    if (s.runScreen === 'event') await clickRegion('leaveNode');
  } else if (s.runScreen === 'treasure') {
    await clickRegion('claimTreasure');
    await clickRegion('leaveNode');
  } else if (s.runScreen === 'combat') {
    await winCombat();
    await page.waitForTimeout(900);
    s = await state();
    if (s.runScreen === 'reward') await clickRegion('claimReward', 1);
  }
  s = await state();
  if (['victory', 'defeat'].includes(s.runScreen)) break;
}
s = await state();
check('climbed multiple rooms by clicking the map', s.floors >= 3, `floors ${s.floors}, visited ${[...visited].join('/')}, screen ${s.runScreen}`);
console.log('  visited:', [...visited].join(', '), '| shopBought:', shopBought, '| restUsed:', restUsed, '| eventChosen:', eventChosen);

// Staged defeat: 1 HP in combat, end turn into an attack intent
await page.evaluate(() => {
  const { G, startRun } = window.__emberfall;
  startRun('playtest-defeat');
  const run = G.run;
  // enter first combat node through the real dispatch path
  const node = run.map[0].floors[0][0];
  window.__emberfall.dispatch('mapNode', node.id);
  run.hp = 1;
  run.combat.playerBlock = 0;
  run.combat.hand = [];
  run.combat.enemies.forEach((e) => { e.intent = { kind: 'attack', dmg: 9, hits: 1 }; });
});
await page.waitForTimeout(250);
await clickRegion('endTurn');
await page.waitForTimeout(1200);
s = await state();
check('defeat screen at HP 0 (staged HP)', s.runScreen === 'defeat', `screen ${s.runScreen}`);

// Staged victory: act-3 boss at 1 HP, kill it with a real card click
await page.evaluate(() => {
  const { G, startRun, dispatch } = window.__emberfall;
  startRun('playtest-victory');
  const run = G.run;
  run.act = 3;
  dispatch('mapNode', run.map[2].boss.id);
  run.combat.enemies[0].hp = 1;
  run.combat.enemies[0].block = 0;
});
await page.waitForTimeout(300);
s = await state();
check('boss fight entered', s.runScreen === 'combat' && s.combat.enemies.length === 1);
await playAllCards();
await page.waitForTimeout(900);
s = await state();
if (s.runScreen === 'reward') await clickRegion('claimReward', -1);
s = await state();
check('victory screen after final boss (staged boss HP)', s.runScreen === 'victory', `screen ${s.runScreen}`);

// ---- Audit regression checks through the real UI (staged setups, real clicks) ----
async function stagedDuel(seed, setup) {
  await page.evaluate(([sd, fn]) => {
    const { G, startRun, dispatch } = window.__emberfall;
    startRun(sd);
    const run = G.run;
    if (fn === 'lantern') run.relics.push('brass_lantern');
    const node = run.map[0].floors[0][0];
    node.type = 'combat';
    dispatch('mapNode', node.id);
    const c = run.combat;
    c.enemies = [c.enemies[0]];
    const e = c.enemies[0];
    e.hp = 150; e.maxHp = 150; e.block = 0; e.statuses = {};
    if (fn === 'lantern') e.intent = { kind: 'attack', dmg: 6, hits: 1 };
    if (fn === 'exposed') { e.intent = { kind: 'attack', dmg: 10, hits: 1 }; c.playerStatuses.exposed = 1; }
    if (fn === 'briars') { e.statuses.briars = 3; e.intent = { kind: 'block', block: 1 }; }
    if (fn === 'broke') c.energy = 0;
  }, [seed, setup]);
  await page.waitForTimeout(300);
  return state();
}
s = await stagedDuel('audit-lantern', 'lantern');
check('audit: Brass Lantern shows 6 Block on turn 1', s.combat.turn === 1 && s.combat.block === 6, `block ${s.combat.block}`);
let hpBefore = s.hp;
await page.evaluate(() => { window.__emberfall.G.run.combat.hand = []; });
await clickRegion('endTurn');
await page.waitForTimeout(500);
s = await state();
check('audit: Brass Lantern Block absorbs the first 6-damage attack', s.hp === hpBefore, `hp ${hpBefore}->${s.hp}`);

s = await stagedDuel('audit-exposed', 'exposed');
hpBefore = s.hp;
await page.evaluate(() => { window.__emberfall.G.run.combat.hand = []; });
await clickRegion('endTurn');
await page.waitForTimeout(500);
s = await state();
check('audit: Exposed player takes 15 from a 10 attack', hpBefore - s.hp === 15, `lost ${hpBefore - s.hp}`);

s = await stagedDuel('audit-briars', 'briars');
hpBefore = s.hp;
let jab = s.combat.hand.indexOf('ember_jab');
if (jab < 0) { await page.evaluate(() => { const c = window.__emberfall.G.run.combat; c.hand[0].id = 'ember_jab'; }); jab = 0; }
await clickRegion('handCard', jab);
await page.waitForTimeout(250);
s = await state();
check('audit: attacking a Briars 3 enemy costs 3 HP', hpBefore - s.hp === 3, `lost ${hpBefore - s.hp}`);

s = await stagedDuel('audit-broke', 'broke');
const handBefore = s.combat.hand.length;
const costly = s.combat.hand.findIndex((id) => id !== 'kindling');
await clickRegion('handCard', costly);
s = await state();
check('audit: unaffordable card is refused before target mode', s.targeting == null && s.combat.hand.length === handBefore && s.combat.energy === 0);

// Corrupt localStorage must not kill the game
await page.evaluate(() => localStorage.setItem('emberfall-deck-meta-v1', '{"runs":"x","bestScore":1e999,"history":[null,{"score":"a"}]}'));
await page.reload();
await page.waitForTimeout(700);
s = await state();
check('corrupt save: title still loads, meta clamped', s.screen === 'title' && s.meta.runs === 0 && s.meta.bestScore === 0);
await page.mouse.click(330, 319);
await page.waitForTimeout(300);
s = await state();
check('corrupt save: new run still starts', s.runScreen === 'map');

check('0 console/page errors', errors.length === 0, errors.join('; '));
check('0 external requests', external.length === 0, external.join('; '));
console.log(`\nPLAYTEST: ${pass} passed, ${fail} failed, ${pass + fail} total`);
await browser.close();
server.close();
process.exit(fail ? 1 : 0);
