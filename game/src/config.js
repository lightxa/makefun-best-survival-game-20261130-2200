// Embervale: Ashen Hollow Survival — shared tuning and rules.
// One place holds every number the rest of the game reads, so a balance
// change never needs a hunt through the render or AI code.

export const WORLD = { width: 3200, height: 2400, hollowX: 1600, hollowY: 1200, hollowR: 430 };

export const DAY_LENGTH = 180; // seconds per full day-night cycle
export const PLAYER_SPEED = 235; // px per second on foot
export const GATHER_RANGE = 120; // px reach for chop / mine / pick
export const ATTACK_RANGE = 118; // px reach of a spear swing
export const GATHER_COOLDOWN = 0.34; // seconds between gather swings

// Five named zones. The Hollow is a burned circle in the middle; the rest
// of the map splits into four quadrants, each with its own resources.
export const ZONES = [
  { id: 'pinewood', name: 'Pinewood', color: '#2e4a2b', floor: '#3d5c33', blurb: 'Tall pines. Wood and fiber.' },
  { id: 'thicket', name: 'Berry Thicket', color: '#4a2b3d', floor: '#54402e', blurb: 'Berry bushes crowd the brush.' },
  { id: 'quarry', name: 'Stone Quarry', color: '#4a4a52', floor: '#5a5a60', blurb: 'Loose stone, good for building.' },
  { id: 'mire', name: 'Ember Mire', color: '#3d3a2a', floor: '#4a4433', blurb: 'Warm mud. Embers drift here.' },
  { id: 'hollow', name: 'Ashen Hollow', color: '#241f1c', floor: '#33291f', blurb: 'Burned ground. Ember shards glow.' },
];

export function zoneAt(x, y) {
  const dx = x - WORLD.hollowX;
  const dy = y - WORLD.hollowY;
  if (dx * dx + dy * dy < WORLD.hollowR * WORLD.hollowR) return ZONES[4];
  if (x < WORLD.width / 2) return y < WORLD.height / 2 ? ZONES[0] : ZONES[2];
  return y < WORLD.height / 2 ? ZONES[1] : ZONES[3];
}

// What a node gives up, and how many hits it takes to clear it.
export const NODE_TYPES = {
  tree: { label: 'Pine', hits: 3, yields: [{ item: 'wood', n: 2 }, { item: 'fiber', n: 1 }], verb: 'Chop' },
  rock: { label: 'Stone', hits: 3, yields: [{ item: 'stone', n: 2 }], verb: 'Mine' },
  bush: { label: 'Berry Bush', hits: 2, yields: [{ item: 'berry', n: 3 }], verb: 'Pick' },
  ember: { label: 'Ember Shard', hits: 1, yields: [{ item: 'ember', n: 2 }], verb: 'Gather' },
  tuft: { label: 'Dry Grass', hits: 1, yields: [{ item: 'fiber', n: 2 }], verb: 'Gather' },
};

// Crafting recipes. Every recipe spends one resource to save another:
// torches spend wood to keep wolves off, roast spends embers to fill hunger.
export const RECIPES = [
  {
    key: '1', id: 'torch', name: 'Torch', cost: { wood: 2, fiber: 1 },
    text: 'Light that holds wolves back at night. Burns as long as you carry it.',
  },
  {
    key: '2', id: 'campfire', name: 'Campfire', cost: { wood: 5, stone: 3 },
    text: 'Built where you stand. Heals you nearby and wolves will not cross its light.',
  },
  {
    key: '3', id: 'spear', name: 'Ash Spear', cost: { wood: 2, stone: 1 },
    text: 'Two hits end a cinder wolf. Without it you can only shove them off.',
  },
  {
    key: '4', id: 'bandage', name: 'Moss Bandage', cost: { fiber: 1, berry: 1 },
    text: 'Binds a wound. Restores 30 health at once.',
  },
  {
    key: '5', id: 'roast', name: 'Ember Roast', cost: { berry: 2, ember: 1 },
    text: 'Berries seared over an ember. Restores 60 hunger.',
  },
];

export const ITEM_LABELS = {
  wood: 'Wood', stone: 'Stone', fiber: 'Fiber', berry: 'Berry',
  ember: 'Ember', torch: 'Torch', spear: 'Spear', bandage: 'Bandage',
};

export const ITEM_COLORS = {
  wood: '#b07a3e', stone: '#9a9aa2', fiber: '#c9b458', berry: '#d84a6a',
  ember: '#ff7a2a', torch: '#ffb347', spear: '#d8d8e0', bandage: '#e8e0c8',
};

// The threat: cinder wolves. They only hunt after dark, and they hate light.
export const WOLF = {
  hp: 60, speed: 165, lungeSpeed: 330, biteDamage: 10,
  torchKeepAway: 150, fireKeepAway: 260, attackRange: 46,
  spearDamage: 34, shoveDamage: 8,
};

export const PLAYER = {
  maxHp: 100, maxHunger: 100,
  hungerDrainDay: 0.34, hungerDrainNight: 0.62,
  starveDamage: 2.2, fireHeal: 1.6, fireHealRange: 230,
};
