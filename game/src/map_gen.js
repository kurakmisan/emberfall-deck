// EMBERFALL DECK — branching tower map: 3 acts, 6 floors each (18 floors),
// every act ending in a boss room that ends the act — the last boss ends the run.

export const NODE_TYPES = {
  combat:   { name: 'Combat',   icon: '⚔', color: '#e8b34b' },
  elite:    { name: 'Elite',    icon: '☠', color: '#e4572e' },
  event:    { name: 'Event',    icon: '?', color: '#9b7ede' },
  shop:     { name: 'Shop',     icon: '🛒', color: '#ffd166' },
  rest:     { name: 'Rest',     icon: '🔥', color: '#7bd88f' },
  treasure: { name: 'Treasure', icon: '💎', color: '#4cc9f0' },
  boss:     { name: 'BOSS',     icon: '👑', color: '#ef476f' },
};

export const FLOORS_PER_ACT = 6; // 5 branching floors + boss floor
export const ACT_NAMES = ['The Flooded Stair', 'The Drowned Abbey', 'The Ninth Flame'];

/** Generate one act's branching map. Returns {floors: [[node...]...], boss}. */
export function genActMap(rng, act) {
  const floors = [];
  let id = 0;
  for (let f = 0; f < FLOORS_PER_ACT - 1; f++) {
    const cols = f === 0 ? 3 : rng.int(3, 4);
    const row = [];
    for (let c = 0; c < cols; c++) {
      row.push({
        id: `a${act}f${f}n${id++}`, act, floor: f, col: c, cols,
        type: rollNodeType(rng, f), next: [], prev: [], done: false,
      });
    }
    floors.push(row);
  }
  const boss = {
    id: `a${act}boss`, act, floor: FLOORS_PER_ACT - 1, col: 0, cols: 1,
    type: 'boss', next: [], prev: [], done: false,
  };
  floors.push([boss]);

  // Guarantee each act offers a shop, a rest and an event somewhere mid-tower.
  guarantee(floors, rng, 'shop', [2, 3]);
  guarantee(floors, rng, 'rest', [3, 4]);
  guarantee(floors, rng, 'event', [1, 2, 3]);
  guarantee(floors, rng, 'treasure', [2, 4]);

  // Edges: each node links to 1-2 nearest nodes on the next floor,
  // then repair so every next-floor node has at least one incoming path.
  for (let f = 0; f < floors.length - 1; f++) {
    const cur = floors[f];
    const nxt = floors[f + 1];
    for (const node of cur) {
      const sorted = [...nxt].sort((a, b) =>
        Math.abs(xOf(a) - xOf(node)) - Math.abs(xOf(b) - xOf(node)));
      link(node, sorted[0]);
      if (nxt.length > 1 && rng.chance(0.45)) link(node, sorted[1]);
    }
    for (const node of nxt) {
      if (!node.prev.length) {
        const nearest = [...cur].sort((a, b) =>
          Math.abs(xOf(a) - xOf(node)) - Math.abs(xOf(b) - xOf(node)))[0];
        link(nearest, node);
      }
    }
  }
  return { act, floors, boss };
}

function xOf(node) { return node.cols === 1 ? 0.5 : node.col / (node.cols - 1); }
function link(a, b) {
  if (!a.next.includes(b.id)) a.next.push(b.id);
  if (!b.prev.includes(a.id)) b.prev.push(a.id);
}
function guarantee(floors, rng, type, floorChoices) {
  const all = floors.flat();
  if (all.some((n) => n.type === type)) return;
  // Only ever convert a plain combat room, so one guarantee can never
  // overwrite the room another guarantee just placed.
  const spare = (f) => floors[f].filter((n) => n.type === 'combat');
  const preferred = floorChoices.filter((f) => spare(f).length);
  const fallback = [1, 2, 3, 4].filter((f) => spare(f).length);
  const pool = preferred.length ? preferred : fallback;
  if (pool.length) { rng.pick(spare(rng.pick(pool))).type = type; return; }
  // No plain combat room on floors 2-5: convert an elite, or a room whose
  // type appears more than once, so nothing unique is lost.
  const mid = floors.slice(1, FLOORS_PER_ACT - 1).flat();
  const count = (t) => mid.filter((n) => n.type === t).length;
  const extra = mid.filter((n) => n.type === 'elite' || count(n.type) > 1);
  if (extra.length) rng.pick(extra).type = type;
}
function rollNodeType(rng, floor) {
  if (floor === 0) return 'combat';
  if (floor === FLOORS_PER_ACT - 2) return rng.weighted([['rest', 55], ['shop', 25], ['combat', 20]]);
  return rng.weighted([
    ['combat', 42], ['event', 18], ['elite', floor >= 2 ? 13 : 4],
    ['shop', 10], ['rest', 10], ['treasure', 7],
  ]);
}

/** The full run map: three acts generated from independent RNG forks. */
export function genRunMap(rng) {
  return [1, 2, 3].map((act) => genActMap(rng.fork('map-act-' + act), act));
}

export function findNode(map, id) {
  for (const actMap of map) for (const row of actMap.floors)
    for (const n of row) if (n.id === id) return n;
  return null;
}

/** Nodes the player may enter next, given where they stand (null = run start). */
export function availableNodes(map, act, currentNodeId) {
  const actMap = map[act - 1];
  if (!currentNodeId) return actMap.floors[0];
  const cur = findNode(map, currentNodeId);
  if (!cur) return actMap.floors[0];
  return cur.next.map((id) => findNode(map, id)).filter(Boolean);
}

/** Proof helper for tests: every node reachable from floor 0, boss included. */
export function allReachable(actMap) {
  const seen = new Set();
  const queue = [...actMap.floors[0]];
  while (queue.length) {
    const n = queue.pop();
    if (seen.has(n.id)) continue;
    seen.add(n.id);
    for (const id of n.next) {
      const m = actMap.floors.flat().find((x) => x.id === id);
      if (m) queue.push(m);
    }
  }
  return actMap.floors.flat().every((n) => seen.has(n.id));
}
