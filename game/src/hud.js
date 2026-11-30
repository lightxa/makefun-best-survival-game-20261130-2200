// Embervale — the HUD: health and hunger bars, day clock, zone name,
// inventory chips, the crafting panel, the message line, and the title
// and game-over overlays. All DOM, in the same parchment-and-ember art as
// the world, so it stays readable when the screenshot is shrunk.

import { ITEM_LABELS, ITEM_COLORS, RECIPES } from './config.js';
import { clockLabel, phaseName } from './daynight.js';
import { canAfford, missingFor } from './craft.js';
import { zoneAt } from './config.js';

const ORDER = ['wood', 'stone', 'fiber', 'berry', 'ember', 'torch', 'spear'];

export function buildHud(state) {
  const root = document.getElementById('hud');
  root.innerHTML = `
    <div class="panel" id="vitals">
      <div class="bar-row"><span class="bar-label">HEALTH</span><div class="bar"><div id="hp-fill" class="fill hp"></div></div><span id="hp-num" class="bar-num"></span></div>
      <div class="bar-row"><span class="bar-label">HUNGER</span><div class="bar"><div id="hunger-fill" class="fill hunger"></div></div><span id="hunger-num" class="bar-num"></span></div>
      <div id="clock-line" class="clock-line"></div>
      <div id="zone-line" class="zone-line"></div>
    </div>
    <div class="panel" id="craft-panel">
      <div class="panel-title">CRAFT &amp; BUILD <span class="dim">[C]</span></div>
      <div id="recipes"></div>
      <div class="hint">Q eat berry · T torch · E gather · Click gather / strike</div>
    </div>
    <div id="inventory" class="panel"></div>
    <div id="message-line"></div>
    <div id="title-screen" class="overlay">
      <div class="card">
        <h1>EMBERVALE</h1>
        <h2>Ashen Hollow Survival</h2>
        <p>You are Wren, the last ember-keeper of a valley the fire forgot.
        Gather by day, craft by dusk, and keep the cinder wolves at bay
        until dawn. Each night they come hungrier.</p>
        <p class="controls">WASD / arrows — walk &nbsp;·&nbsp; Click — gather or strike<br>
        E — gather &nbsp;·&nbsp; Q — eat berry &nbsp;·&nbsp; T — torch &nbsp;·&nbsp; 1–5 — craft<br>
        C — craft panel &nbsp;·&nbsp; Space — attack &nbsp;·&nbsp; M — mute</p>
        <button id="start-btn">Begin — survive the first night</button>
        <p class="dim">Five lands: Pinewood · Berry Thicket · Stone Quarry · Ember Mire · Ashen Hollow</p>
      </div>
    </div>
    <div id="over-screen" class="overlay hidden">
      <div class="card">
        <h1 id="over-title">THE EMBERS FADE</h1>
        <p id="over-stats"></p>
        <button id="restart-btn">Try again — [R]</button>
      </div>
    </div>`;
  document.getElementById('start-btn').addEventListener('click', () => state.start());
  document.getElementById('restart-btn').addEventListener('click', () => state.restart());
}

export function updateHud(state) {
  const p = state.player;
  const hpFill = document.getElementById('hp-fill');
  const hungerFill = document.getElementById('hunger-fill');
  if (!hpFill) return;
  hpFill.style.width = `${p.hp}%`;
  hungerFill.style.width = `${p.hunger}%`;
  document.getElementById('hp-num').textContent = `${Math.ceil(p.hp)}`;
  document.getElementById('hunger-num').textContent = `${Math.ceil(p.hunger)}`;
  document.getElementById('clock-line').textContent = clockLabel(state);
  const zone = zoneAt(p.x, p.y);
  document.getElementById('zone-line').textContent = `${zone.name} — ${zone.blurb}`;

  const inv = document.getElementById('inventory');
  inv.innerHTML = ORDER.map((item) => {
    const n = state.inv[item] ?? 0;
    const color = ITEM_COLORS[item];
    return `<span class="chip" style="--chip:${color}"><i></i>${ITEM_LABELS[item]} <b>${n}</b></span>`;
  }).join('') + `<span class="chip score">Days survived <b>${state.stats.daysSurvived}</b> · Wolves driven off <b>${state.stats.wolvesDriven}</b></span>`;

  const recipesEl = document.getElementById('recipes');
  recipesEl.innerHTML = RECIPES.map((r) => {
    const ok = canAfford(state, r);
    const cost = Object.entries(r.cost).map(([item, n]) => `${n} ${ITEM_LABELS[item]}`).join(' + ');
    return `<div class="recipe ${ok ? 'ok' : 'poor'}">
      <span class="recipe-key">[${r.key}]</span>
      <span class="recipe-name">${r.name}</span>
      <span class="recipe-cost">${cost}</span>
      <span class="recipe-text">${ok ? r.text : 'Needs ' + missingFor(state, r).join(', ')}</span>
    </div>`;
  }).join('');

  const panel = document.getElementById('craft-panel');
  panel.classList.toggle('closed', !state.craftOpen);
  document.getElementById('craft-panel').style.display = state.started ? '' : 'none';
  document.getElementById('inventory').style.display = state.started ? '' : 'none';
  document.getElementById('vitals').style.display = state.started ? '' : 'none';

  const msg = state.messages[state.messages.length - 1] ?? '';
  const msgEl = document.getElementById('message-line');
  if (msgEl.textContent !== msg) {
    msgEl.textContent = msg;
    msgEl.classList.remove('flash');
    void msgEl.offsetWidth;
    msgEl.classList.add('flash');
  }
  document.getElementById('title-screen').classList.toggle('hidden', state.started);
  const over = document.getElementById('over-screen');
  over.classList.toggle('hidden', !state.over);
  if (state.over) {
    document.getElementById('over-title').textContent = 'THE EMBERS FADE';
    document.getElementById('over-stats').textContent =
      `Wren survived ${state.day - 1} night${state.day - 1 === 1 ? '' : 's'}, gathered ${state.stats.gathered} things, ` +
      `crafted ${state.stats.crafted} times, built ${state.stats.built} campfire${state.stats.built === 1 ? '' : 's'} ` +
      `and drove off ${state.stats.wolvesDriven} cinder ${state.stats.wolvesDriven === 1 ? 'wolf' : 'wolves'}.`;
  }
  document.body.classList.toggle('night', phaseName(state.time) === 'Night');
}
