// Embervale — the day and night clock.
// One full day is DAY_LENGTH seconds. Daylight is safe and good for
// gathering; dusk warns you; night belongs to the cinder wolves. The
// light level this module returns drives the renderer's darkness overlay,
// the sky tint and the wolves' courage.

import { DAY_LENGTH } from './config.js';
import { clamp } from './random.js';

// t runs 0..1 across a day: 0 dawn, 0.25 noon, 0.5 dusk, 0.62 deep night.
export function phaseName(t) {
  if (t < 0.08) return 'Dawn';
  if (t < 0.42) return 'Day';
  if (t < 0.55) return 'Dusk';
  if (t < 0.92) return 'Night';
  return 'Dawn';
}

export function isNight(t) {
  return t >= 0.55 && t < 0.92;
}

// 0 at noon, 1 in the dead of night, with soft shoulders at dawn and dusk.
export function darkness(t) {
  if (t < 0.42) return 0;
  if (t < 0.55) return clamp((t - 0.42) / 0.13, 0, 1) * 0.85;
  if (t < 0.92) return 0.85 + 0.15 * Math.sin(((t - 0.55) / 0.37) * Math.PI);
  return clamp(1 - (t - 0.92) / 0.08, 0, 1) * 0.85;
}

// Warm dusk / cold night sky tints, as [r, g, b] of the overlay wash.
export function skyTint(t) {
  if (t < 0.42) return [122, 168, 220];
  if (t < 0.55) return [232, 122, 62];
  if (t < 0.92) return [16, 22, 52];
  return [214, 138, 90];
}

export function advanceClock(state, dt) {
  state.time += dt / DAY_LENGTH;
  if (state.time >= 1) {
    state.time -= 1;
    state.day += 1;
    state.stats.daysSurvived = state.day - 1;
    state.messages.push(`Dawn of day ${state.day}. You survived the night.`);
    state.dawnFlash = 1;
  }
}

export function clockLabel(state) {
  const hour = Math.floor(state.time * 24);
  const minute = Math.floor((state.time * 24 - hour) * 60);
  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  return `Day ${state.day} · ${phaseName(state.time)} ${hh}:${mm}`;
}
