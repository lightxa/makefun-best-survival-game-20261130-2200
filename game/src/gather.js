// Embervale — gathering: chop, mine, pick and ember-collect.
// A gather swing hits the nearest node in reach. Clearing a node pays its
// yields into the inventory, leaves a stump or rubble behind, and drops a
// floating label so the pickup reads instantly.

import { GATHER_RANGE, NODE_TYPES } from './config.js';
import { nearestNode } from './world.js';

export function tryGather(state) {
  if (state.over || !state.started) return false;
  if (state.gatherTimer > 0) return false;
  const node = nearestNode(state.world, state.player.x, state.player.y, GATHER_RANGE);
  if (!node) {
    state.messages.push('Nothing to gather in reach. Walk closer to a tree, rock or bush.');
    return false;
  }
  state.gatherTimer = 0.34;
  state.player.swing = 0.28;
  state.player.swingKind = 'gather';
  node.hp -= 1;
  state.sfx('chop');
  if (node.hp > 0) {
    addFloat(state, node.x, node.y - 30, `${NODE_TYPES[node.kind].verb}… ${node.hp}/${node.maxHp}`, '#e8e0c8');
    return true;
  }
  // Node cleared: pay yields, leave a mark on the ground.
  const def = NODE_TYPES[node.kind];
  for (const y of def.yields) {
    state.inv[y.item] = (state.inv[y.item] ?? 0) + y.n;
    addFloat(state, node.x, node.y - 34, `+${y.n} ${label(y.item)}`, '#ffd27a');
  }
  state.stats.gathered += def.yields.reduce((s, y) => s + y.n, 0);
  state.stumps.push({ kind: node.kind, x: node.x, y: node.y });
  state.world.nodes.splice(state.world.nodes.indexOf(node), 1);
  state.sfx('pickup');
  return true;
}

export function label(item) {
  return { wood: 'Wood', stone: 'Stone', fiber: 'Fiber', berry: 'Berry', ember: 'Ember' }[item] ?? item;
}

export function addFloat(state, x, y, text, color) {
  state.floats.push({ x, y, text, color, life: 1.2 });
}

export function eatBerry(state) {
  if (state.inv.berry <= 0) {
    state.messages.push('No berries. Pick a bush in the Berry Thicket.');
    return false;
  }
  state.inv.berry -= 1;
  state.player.hunger = Math.min(100, state.player.hunger + 25);
  state.player.hp = Math.min(100, state.player.hp + 2);
  addFloat(state, state.player.x, state.player.y - 40, '+25 Hunger', '#ff8fa8');
  state.sfx('eat');
  return true;
}
