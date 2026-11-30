// Embervale — screenshot staging for the maker only.
// ?shot=cover|night|craft|dawn arranges a real, playable state of the game
// (a stocked inventory, a lit campfire, wolves in frame, a chosen hour)
// so the screenshots show the full survival checklist in one frame. The
// game itself is unchanged: staging only sets state the player could reach
// by playing, then the normal loop runs it.

import { WORLD } from './config.js';
import { startPosition } from './world.js';

const SHOTS = {
  // Cover: dusk at the Hollow's edge. Campfire built, torch lit, a wolf
  // closing in, inventory stocked, health and hunger full.
  cover(state) {
    state.time = 0.5; // dusk: the sky is orange, night is coming
    const p = startPosition();
    state.player.x = p.x + 120;
    state.player.y = p.y + 60;
    state.player.hp = 86;
    state.player.hunger = 74;
    state.inv = { wood: 9, stone: 6, fiber: 5, berry: 4, ember: 2, torch: 1, spear: 1, bandage: 0 };
    state.player.hasSpear = true;
    state.player.torchLit = true;
    state.campfires.push({ x: p.x + 190, y: p.y + 90, fuel: 0.9, flame: 0 });
    state.wolves.push({
      x: p.x - 280, y: p.y + 60, hp: 60, mode: 'stalk', lungeT: 0, lungeAngle: 0,
      facing: 0, anim: 0, gone: false, biteTimer: 0, hold: true,
    });
    state.wolves.push({
      x: p.x + 40, y: p.y - 280, hp: 42, mode: 'stalk', lungeT: 0, lungeAngle: 0,
      facing: Math.PI / 2, anim: 0, gone: false, biteTimer: 0, hold: true,
    });
    state.stumps.push({ kind: 'tree', x: p.x - 60, y: p.y + 140 });
    state.messages.push('Dusk in the Pinewood. The campfire is lit — the wolves are coming.');
  },
  // Night: deep dark, torch the only warm light, three wolves circling.
  night(state) {
    state.time = 0.72;
    const p = startPosition();
    state.player.x = p.x + 40;
    state.player.y = p.y + 40;
    state.player.hp = 71;
    state.player.hunger = 58;
    state.inv = { wood: 4, stone: 3, fiber: 2, berry: 2, ember: 3, torch: 1, spear: 1, bandage: 0 };
    state.player.hasSpear = true;
    state.player.torchLit = true;
    state.campfires.push({ x: p.x - 130, y: p.y + 120, fuel: 0.8, flame: 0 });
    const spots = [[-260, -120], [300, 60], [80, -300]];
    for (const [dx, dy] of spots) {
      state.wolves.push({
        x: p.x + dx, y: p.y + dy, hp: 60, mode: 'stalk', lungeT: 0, lungeAngle: 0,
        facing: 0, anim: 0, gone: false, biteTimer: 0, hold: true,
      });
    }
    state.messages.push('Night. Three cinder wolves circle the torchlight.');
  },
  // Craft: bright morning, craft panel open, campfire fresh-built, wood
  // piled beside a felled pine.
  craft(state) {
    state.time = 0.2;
    const p = startPosition();
    state.player.x = p.x + 60;
    state.player.y = p.y + 80;
    state.player.hp = 94;
    state.player.hunger = 81;
    state.inv = { wood: 12, stone: 7, fiber: 6, berry: 5, ember: 1, torch: 1, spear: 0, bandage: 0 };
    state.player.torchLit = false;
    state.craftOpen = true;
    state.campfires.push({ x: p.x + 150, y: p.y + 60, fuel: 1, flame: 0 });
    state.stumps.push({ kind: 'tree', x: p.x - 90, y: p.y + 160 });
    state.stumps.push({ kind: 'tree', x: p.x - 140, y: p.y + 120 });
    state.messages.push('Morning in the Pinewood. Craft before dusk — the wolves will come.');
  },
  // Dawn: the hunt breaks at first light in the Berry Thicket.
  dawn(state) {
    state.time = 0.96;
    state.day = 2;
    state.stats.daysSurvived = 1;
    state.player.x = 2350;
    state.player.y = 620;
    state.player.hp = 64;
    state.player.hunger = 49;
    state.inv = { wood: 6, stone: 4, fiber: 3, berry: 7, ember: 4, torch: 1, spear: 1, bandage: 1 };
    state.player.hasSpear = true;
    state.player.torchLit = false;
    state.wolves.push({
      x: 2350 + 300, y: 620 - 90, hp: 26, mode: 'stalk', lungeT: 0, lungeAngle: 0,
      facing: Math.PI, anim: 0, gone: false, biteTimer: 0, hold: true,
    });
    state.messages.push('Dawn of day 2. The wolf flees the light — berries are ripe in the Thicket.');
  },
};

export function applyShot(state, name) {
  const shot = SHOTS[name];
  if (!shot) return false;
  shot(state);
  state.started = true;
  state.shot = name;
  return true;
}

export function shotNames() {
  return Object.keys(SHOTS);
}
