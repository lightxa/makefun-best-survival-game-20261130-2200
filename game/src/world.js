// Embervale — world generation and the ground the player walks on.
// Builds the five named zones and scatters every gatherable node from the
// seed, so the map is the same on every load and fair to learn.

import { WORLD, NODE_TYPES, zoneAt } from './config.js';
import { mulberry32, range } from './random.js';

const MARGIN = 70;

function scatter(rng, count, kind, where) {
  const nodes = [];
  let guard = 0;
  while (nodes.length < count && guard < count * 40) {
    guard += 1;
    const x = range(rng, MARGIN, WORLD.width - MARGIN);
    const y = range(rng, MARGIN, WORLD.height - MARGIN);
    if (!where(x, y)) continue;
    if (nodes.some((n) => (n.x - x) ** 2 + (n.y - y) ** 2 < 70 * 70)) continue;
    nodes.push({ kind, x, y, hp: NODE_TYPES[kind].hits, maxHp: NODE_TYPES[kind].hits, sway: rng() * Math.PI * 2 });
  }
  return nodes;
}

export function buildWorld(seed) {
  const rng = mulberry32(seed);
  const inZone = (id) => (x, y) => zoneAt(x, y).id === id;
  const notHollow = (x, y) => zoneAt(x, y).id !== 'hollow';
  const anywhere = () => true;

  const nodes = [
    ...scatter(rng, 96, 'tree', inZone('pinewood')),
    ...scatter(rng, 22, 'tree', notHollow),
    ...scatter(rng, 44, 'rock', inZone('quarry')),
    ...scatter(rng, 12, 'rock', notHollow),
    ...scatter(rng, 34, 'bush', inZone('thicket')),
    ...scatter(rng, 10, 'bush', notHollow),
    ...scatter(rng, 14, 'ember', inZone('hollow')),
    ...scatter(rng, 8, 'ember', inZone('mire')),
    ...scatter(rng, 56, 'tuft', anywhere),
  ];

  // A few decorative standing stones mark the Hollow's edge.
  const markers = [];
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2;
    markers.push({
      x: WORLD.hollowX + Math.cos(a) * (WORLD.hollowR + 26),
      y: WORLD.hollowY + Math.sin(a) * (WORLD.hollowR + 26),
    });
  }

  // Ground speckle, pre-rolled once so the terrain never shimmers.
  const speckle = [];
  for (let i = 0; i < 900; i += 1) {
    speckle.push({
      x: rng() * WORLD.width, y: rng() * WORLD.height,
      r: range(rng, 1.5, 5), tone: rng(),
    });
  }

  return { nodes, markers, speckle, seed };
}

// The player starts on the Pinewood side of the Hollow, facing the fire pit.
export function startPosition() {
  return { x: WORLD.hollowX - 560, y: WORLD.hollowY - 320 };
}

export function nearestNode(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const node of world.nodes) {
    const d = Math.hypot(node.x - x, node.y - y);
    if (d < bestD) { best = node; bestD = d; }
  }
  return best;
}

// Nothing solid blocks walking except the Hollow's standing stones; nodes
// are walked around by their own radius, handled in the main update.
export function solidAt(world, x, y) {
  for (const m of world.markers) {
    if (Math.hypot(m.x - x, m.y - y) < 26) return true;
  }
  return false;
}
