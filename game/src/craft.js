// Embervale — crafting and building.
// Recipes turn gathered stock into answers for the night: a torch buys
// light and wolf distance, a campfire buys a healing safe circle, a spear
// buys the reach to end a wolf, a bandage buys health now, a roast buys
// hunger from rare embers. Building a campfire is the game's "something
// built": it stays on the map, burns, and changes where it is safe to be.

import { RECIPES, PLAYER } from './config.js';
import { addFloat } from './gather.js';

export function canAfford(state, recipe) {
  return Object.entries(recipe.cost).every(([item, n]) => (state.inv[item] ?? 0) >= n);
}

export function missingFor(state, recipe) {
  return Object.entries(recipe.cost)
    .filter(([item, n]) => (state.inv[item] ?? 0) < n)
    .map(([item, n]) => `${n - (state.inv[item] ?? 0)} more ${item}`);
}

export function craft(state, recipeId) {
  if (state.over || !state.started) return false;
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return false;
  if (!canAfford(state, recipe)) {
    state.messages.push(`${recipe.name} needs ${missingFor(state, recipe).join(', ')}.`);
    return false;
  }
  for (const [item, n] of Object.entries(recipe.cost)) state.inv[item] -= n;

  if (recipe.id === 'campfire') {
    const p = state.player;
    const x = p.x + Math.cos(p.facing) * 64;
    const y = p.y + Math.sin(p.facing) * 64;
    state.campfires.push({ x, y, fuel: 1, flame: 0 });
    addFloat(state, x, y - 40, 'Campfire built!', '#ffb347');
    state.messages.push('Campfire built. Stand near it to heal; wolves will not cross its light.');
    state.stats.built += 1;
  } else if (recipe.id === 'torch') {
    state.inv.torch = (state.inv.torch ?? 0) + 1;
    state.player.torchLit = true;
    addFloat(state, state.player.x, state.player.y - 40, 'Torch lit', '#ffb347');
    state.messages.push('Torch lit. Its light holds the cinder wolves back.');
  } else if (recipe.id === 'spear') {
    state.inv.spear = (state.inv.spear ?? 0) + 1;
    state.player.hasSpear = true;
    addFloat(state, state.player.x, state.player.y - 40, 'Ash Spear crafted', '#d8d8e0');
    state.messages.push('Ash Spear ready. Click a wolf to strike; two hits end it.');
  } else if (recipe.id === 'bandage') {
    state.player.hp = Math.min(100, state.player.hp + 30);
    addFloat(state, state.player.x, state.player.y - 40, '+30 Health', '#9fe8a8');
  } else if (recipe.id === 'roast') {
    state.player.hunger = Math.min(100, state.player.hunger + 60);
    addFloat(state, state.player.x, state.player.y - 40, '+60 Hunger', '#ff8fa8');
  }
  state.stats.crafted += 1;
  state.sfx('craft');
  return true;
}

export function toggleTorch(state) {
  if ((state.inv.torch ?? 0) <= 0) {
    state.messages.push('No torch. Craft one with [1]: 2 wood, 1 fiber.');
    return;
  }
  state.player.torchLit = !state.player.torchLit;
  state.messages.push(state.player.torchLit ? 'Torch lit.' : 'Torch doused. The dark feels closer.');
}

// Campfires burn down slowly and warm anyone standing in their circle.
export function updateCampfires(state, dt) {
  for (const fire of state.campfires) {
    fire.flame += dt * 6;
    fire.fuel = Math.max(0, fire.fuel - dt / 240);
    const d = Math.hypot(fire.x - state.player.x, fire.y - state.player.y);
    if (d < PLAYER.fireHealRange && fire.fuel > 0 && state.player.hp < 100) {
      state.player.hp = Math.min(100, state.player.hp + PLAYER.fireHeal * dt);
    }
  }
  state.campfires = state.campfires.filter((f) => f.fuel > 0);
}
