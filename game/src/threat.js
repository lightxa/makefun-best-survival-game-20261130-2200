// Embervale — the threat: cinder wolves.
// Wolves only hunt after dark. They stalk, circle, telegraph a lunge and
// bite; they keep their distance from torchlight and campfires, and they
// flee at dawn. Killing one leaves an ember behind: the night's danger is
// also the source of the rarest crafting stock.

import { WOLF, WORLD } from './config.js';
import { isNight } from './daynight.js';
import { addFloat } from './gather.js';
import { clamp, distance, angleTo } from './random.js';

export function wolfCap(state) {
  return Math.min(5, 1 + state.day);
}

export function updateWolves(state, dt) {
  const night = isNight(state.time);
  if (night && state.wolves.length < wolfCap(state)) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      state.spawnTimer = 7;
      spawnWolf(state);
    }
  }
  if (!night) {
    // Dawn breaks the hunt: every wolf still out there turns and runs.
    // Staged (held) wolves keep their pose for the maker's screenshots.
    for (const w of state.wolves) if (!w.hold) w.mode = 'flee';
  }

  for (const w of state.wolves) {
    w.anim += dt * 8;
    if (w.hold) continue;
    const p = state.player;
    const d = distance(w.x, w.y, p.x, p.y);
    const torchNear = p.torchLit && d < WOLF.torchKeepAway;
    const fireNear = state.campfires.some(
      (f) => f.fuel > 0 && distance(w.x, w.y, f.x, f.y) < WOLF.fireKeepAway,
    );
    if (w.mode === 'flee') {
      moveWolf(w, angleTo(p.x, p.y, w.x, w.y), WOLF.speed * 1.1, dt);
      if (distance(w.x, w.y, p.x, p.y) > 900) w.gone = true;
      continue;
    }
    if (torchNear || fireNear) {
      // Light pushes them back to a wary ring instead of a bite.
      moveWolf(w, angleTo(p.x, p.y, w.x, w.y), WOLF.speed * 0.7, dt);
      w.mode = 'stalk';
      w.lungeT = 0;
      continue;
    }
    if (w.mode === 'lunge') {
      w.lungeT -= dt;
      moveWolf(w, w.lungeAngle, WOLF.lungeSpeed, dt);
      if (w.lungeT <= 0) w.mode = 'stalk';
      if (d < WOLF.attackRange + 6) bite(state, w);
      continue;
    }
    if (d < 150) {
      // Close in: telegraph, then lunge.
      w.mode = 'telegraph';
      w.lungeT = 0.55;
      w.lungeAngle = angleTo(w.x, w.y, p.x, p.y);
    } else if (w.mode === 'telegraph') {
      w.lungeT -= dt;
      if (w.lungeT <= 0) { w.mode = 'lunge'; w.lungeT = 0.5; }
    } else {
      w.mode = 'stalk';
      moveWolf(w, angleTo(w.x, w.y, p.x, p.y), WOLF.speed, dt);
    }
  }
  state.wolves = state.wolves.filter((w) => !w.gone && w.hp > 0);
}

function moveWolf(w, angle, speed, dt) {
  w.x += Math.cos(angle) * speed * dt;
  w.y += Math.sin(angle) * speed * dt;
  w.x = clamp(w.x, 40, WORLD.width - 40);
  w.y = clamp(w.y, 40, WORLD.height - 40);
  w.facing = angle;
}

function spawnWolf(state) {
  const p = state.player;
  const a = Math.random() * Math.PI * 2;
  const r = 560 + Math.random() * 220;
  state.wolves.push({
    x: clamp(p.x + Math.cos(a) * r, 60, WORLD.width - 60),
    y: clamp(p.y + Math.sin(a) * r, 60, WORLD.height - 60),
    hp: WOLF.hp, mode: 'stalk', lungeT: 0, lungeAngle: 0, facing: 0, anim: 0, gone: false,
  });
  state.messages.push('A cinder wolf howls somewhere in the dark.');
  state.sfx('howl');
}

function bite(state, w) {
  if (w.biteTimer > 0) return;
  w.biteTimer = 1.1;
  w.mode = 'stalk';
  state.player.hp -= WOLF.biteDamage;
  state.player.hurtFlash = 0.5;
  addFloat(state, state.player.x, state.player.y - 44, `-${WOLF.biteDamage} HP`, '#ff5a5a');
  state.messages.push('A cinder wolf bites you! Light or a spear keeps them off.');
  state.sfx('hurt');
  // Knock the player away from the bite.
  const a = angleTo(w.x, w.y, state.player.x, state.player.y);
  state.player.x += Math.cos(a) * 26;
  state.player.y += Math.sin(a) * 26;
}

// A click (or Space) swings at the nearest wolf in reach. With a spear it
// is a killing tool; without one it is a shove that buys a few seconds.
export function attack(state) {
  if (state.over || !state.started) return false;
  if (state.attackTimer > 0) return false;
  state.attackTimer = 0.42;
  state.player.swing = 0.26;
  state.player.swingKind = 'attack';
  const p = state.player;
  const dmg = p.hasSpear ? WOLF.spearDamage : WOLF.shoveDamage;
  let hit = null;
  let bestD = WOLF.attackRange + 40;
  for (const w of state.wolves) {
    const d = distance(w.x, w.y, p.x, p.y);
    if (d < bestD) { hit = w; bestD = d; }
  }
  if (!hit) { state.sfx('swing'); return false; }
  hit.hp -= dmg;
  const a = angleTo(p.x, p.y, hit.x, hit.y);
  hit.x += Math.cos(a) * (p.hasSpear ? 30 : 70);
  hit.y += Math.sin(a) * (p.hasSpear ? 30 : 70);
  hit.mode = 'stalk';
  addFloat(state, hit.x, hit.y - 30, p.hasSpear ? `-${dmg}` : 'Shoved!', '#ffd27a');
  state.sfx('hit');
  if (hit.hp <= 0) {
    state.inv.ember = (state.inv.ember ?? 0) + 1;
    addFloat(state, hit.x, hit.y - 52, '+1 Ember', '#ff7a2a');
    state.messages.push('Cinder wolf down. Its ember is yours now.');
    state.stats.wolvesDriven += 1;
  }
  return true;
}

export function tickWolfTimers(state, dt) {
  for (const w of state.wolves) {
    if (w.biteTimer > 0) w.biteTimer -= dt;
  }
}
