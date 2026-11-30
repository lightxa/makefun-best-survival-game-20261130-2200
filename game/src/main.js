// Embervale: Ashen Hollow Survival — game state and the main loop.
// Owns the player, the clock, the camera and the update order: move,
// gather, craft, wolves, campfires, hunger, particles. Everything else
// lives in its own file with one clear job.

import { WORLD, PLAYER, PLAYER_SPEED, RECIPES, GATHER_COOLDOWN } from './config.js';
import { buildWorld, startPosition } from './world.js';
import { advanceClock, darkness, isNight } from './daynight.js';
import { createInput, moveVector, consumePress, endFrame } from './input.js';
import { createRenderer, render } from './render.js';
import { buildHud, updateHud } from './hud.js';
import { createAudio } from './audio.js';
import { tryGather, eatBerry } from './gather.js';
import { craft, toggleTorch, updateCampfires } from './craft.js';
import { updateWolves, attack, tickWolfTimers } from './threat.js';
import { applyShot } from './shots.js';
import { clamp } from './random.js';

const canvas = document.getElementById('game');
const view = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();

function freshState(seed) {
  const pos = startPosition();
  return {
    seed,
    world: buildWorld(seed),
    day: 1,
    time: 0.12, // a little after dawn
    elapsed: 0,
    started: false,
    over: false,
    shot: null,
    craftOpen: true,
    spawnTimer: 4,
    gatherTimer: 0,
    attackTimer: 0,
    dawnFlash: 0,
    player: {
      x: pos.x, y: pos.y, hp: PLAYER.maxHp, hunger: PLAYER.maxHunger,
      facing: 0, torchLit: false, hasSpear: false,
      swing: 0, swingKind: 'gather', hurtFlash: 0,
    },
    camera: { x: 0, y: 0 },
    inv: { wood: 0, stone: 0, fiber: 0, berry: 0, ember: 0, torch: 0, spear: 0, bandage: 0 },
    campfires: [],
    wolves: [],
    stumps: [],
    floats: [],
    particles: [],
    messages: ['Dawn in the Pinewood. Gather wood and fiber before dusk.'],
    stats: { gathered: 0, crafted: 0, built: 0, wolvesDriven: 0, daysSurvived: 0 },
    sfx(name) { audio.play(name); },
    start() {
      this.started = true;
      audio.unlock();
      this.messages.push('Wren walks the valley. Gather, craft, survive the night.');
    },
    restart() {
      const next = freshState(this.seed);
      Object.keys(next).forEach((k) => { this[k] = next[k]; });
      this.started = true;
    },
  };
}

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? 7) || 7;
const state = freshState(seed);
const shot = params.get('shot');
if (shot) applyShot(state, shot);

buildHud(state);
resize();
window.addEventListener('resize', resize);

function resize() {
  view.resize(window.innerWidth, window.innerHeight);
}

function update(dt) {
  state.elapsed += dt;
  if (state.dawnFlash > 0) state.dawnFlash -= dt * 0.8;
  if (state.player.hurtFlash > 0) state.player.hurtFlash -= dt;
  if (state.gatherTimer > 0) state.gatherTimer -= dt;
  if (state.attackTimer > 0) state.attackTimer -= dt;
  if (state.player.swing > 0) state.player.swing -= dt;

  // Floating labels drift up and fade.
  for (const f of state.floats) f.life -= dt;
  state.floats = state.floats.filter((f) => f.life > 0);

  if (!state.started || state.over) return;

  advanceClock(state, dt);
  updateCampfires(state, dt);
  updateWolves(state, dt);
  tickWolfTimers(state, dt);

  // Hunger: faster at night, and starving eats health.
  const drain = isNight(state.time) ? PLAYER.hungerDrainNight : PLAYER.hungerDrainDay;
  state.player.hunger = Math.max(0, state.player.hunger - drain * dt);
  if (state.player.hunger <= 0) {
    state.player.hp -= PLAYER.starveDamage * dt;
    if (Math.random() < dt * 0.5) state.messages.push('Starving! Eat berries [Q] or roast an ember meal [5].');
  }

  // Movement, with node and marker collision.
  const mv = moveVector(input);
  const p = state.player;
  if (mv.x !== 0 || mv.y !== 0) {
    p.facing = Math.atan2(mv.y, mv.x);
    const nx = clamp(p.x + mv.x * PLAYER_SPEED * dt, 30, WORLD.width - 30);
    const ny = clamp(p.y + mv.y * PLAYER_SPEED * dt, 30, WORLD.height - 30);
    if (!blocked(state, nx, p.y)) p.x = nx;
    if (!blocked(state, p.x, ny)) p.y = ny;
  }

  // Keys.
  if (consumePress(input, 'KeyE')) tryGather(state);
  if (consumePress(input, 'KeyQ')) eatBerry(state);
  if (consumePress(input, 'KeyT')) toggleTorch(state);
  if (consumePress(input, 'KeyC')) state.craftOpen = !state.craftOpen;
  if (consumePress(input, 'KeyM')) {
    const muted = audio.toggleMute();
    state.messages.push(muted ? 'Sound off.' : 'Sound on.');
  }
  if (consumePress(input, 'Space')) attack(state);
  if (consumePress(input, 'KeyR') && state.over) state.restart();
  for (const r of RECIPES) {
    if (consumePress(input, `Digit${r.key}`)) craft(state, r.id);
  }

  // Mouse: click gathers the nearest node, or strikes a wolf in reach.
  if (input.mouse.clicked) {
    const wx = state.camera.x + input.mouse.x;
    const wy = state.camera.y + input.mouse.y;
    p.facing = Math.atan2(wy - p.y, wx - p.x);
    const nearWolf = state.wolves.some((w) => Math.hypot(w.x - p.x, w.y - p.y) < 150);
    if (nearWolf) attack(state);
    else tryGather(state);
  }

  // Camera follows, clamped to the world.
  const W = canvas.width;
  const H = canvas.height;
  state.camera.x = clamp(p.x - W / 2, 0, Math.max(0, WORLD.width - W));
  state.camera.y = clamp(p.y - H / 2, 0, Math.max(0, WORLD.height - H));

  // Ash weather: grey motes everywhere, embers near the Hollow.
  spawnAsh(state, dt);

  if (state.player.hp <= 0) {
    state.player.hp = 0;
    state.over = true;
    state.sfx('hurt');
  }
}

function blocked(state, x, y) {
  for (const n of state.world.nodes) {
    if (n.kind === 'tree' || n.kind === 'rock') {
      if (Math.hypot(n.x - x, n.y - y) < 24) return true;
    }
  }
  for (const f of state.campfires) {
    if (Math.hypot(f.x - x, f.y - y) < 26) return true;
  }
  return false;
}

function spawnAsh(state, dt) {
  const cam = state.camera;
  const want = 26;
  while (state.particles.length < want) {
    const nearHollow = Math.hypot(state.player.x - WORLD.hollowX, state.player.y - WORLD.hollowY) < 700;
    state.particles.push({
      x: cam.x + Math.random() * canvas.width,
      y: cam.y + Math.random() * canvas.height,
      vx: -12 - Math.random() * 18,
      vy: 8 + Math.random() * 14,
      r: 1 + Math.random() * 2.2,
      life: 6 + Math.random() * 4,
      kind: nearHollow && Math.random() < 0.3 ? 'ember' : 'ash',
    });
  }
  for (const pt of state.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0 || pt.x < cam.x - 30 || pt.y > cam.y + canvas.height + 30) {
      pt.x = cam.x + Math.random() * canvas.width;
      pt.y = cam.y - 10;
      pt.life = 6 + Math.random() * 4;
    }
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render(state, view);
  updateHud(state);
  endFrame(input);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for play-testing in the browser console and headless runs.
window.__embervale = { state, input };
