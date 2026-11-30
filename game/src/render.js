// Embervale — canvas rendering: terrain, zones, nodes, campfires, wolves,
// the player, drifting ash, and the day-night lighting pass. The camera
// follows the player and keeps the nearest danger in view; off-screen
// wolves get a red edge marker so the threat is readable before it arrives.

import { WORLD, NODE_TYPES, WOLF, zoneAt } from './config.js';
import { darkness, skyTint } from './daynight.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const light = document.createElement('canvas');
  const lightCtx = light.getContext('2d');
  function resize(w, h) {
    canvas.width = w;
    canvas.height = h;
    light.width = w;
    light.height = h;
  }
  return { ctx, light, lightCtx, resize };
}

export function render(state, view) {
  const { ctx, light, lightCtx } = view;
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const cam = state.camera;
  const t = state.time;
  const dark = darkness(t);
  const tint = skyTint(t);

  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  drawGround(state, ctx, cam, W, H);
  drawMarkers(state, ctx);
  drawStumps(state, ctx);
  drawNodes(state, ctx);
  drawCampfires(state, ctx);
  drawWolves(state, ctx);
  drawPlayer(state, ctx);
  drawFloats(state, ctx);
  drawParticles(state, ctx, cam);
  ctx.restore();

  // Night lighting: a dark wash with warm holes cut around every light.
  if (dark > 0.02) {
    lightCtx.clearRect(0, 0, W, H);
    lightCtx.fillStyle = `rgba(${tint[0]}, ${tint[1]}, ${tint[2]}, ${0.88 * dark})`;
    lightCtx.fillRect(0, 0, W, H);
    lightCtx.globalCompositeOperation = 'destination-out';
    const holes = lightSources(state);
    for (const hole of holes) {
      const g = lightCtx.createRadialGradient(hole.x - cam.x, hole.y - cam.y, 10, hole.x - cam.x, hole.y - cam.y, hole.r);
      g.addColorStop(0, 'rgba(0,0,0,0.96)');
      g.addColorStop(0.55, 'rgba(0,0,0,0.72)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = g;
      lightCtx.beginPath();
      lightCtx.arc(hole.x - cam.x, hole.y - cam.y, hole.r, 0, Math.PI * 2);
      lightCtx.fill();
    }
    lightCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(light, 0, 0);
    // Warm glow pools under the light, drawn back on top of the dark.
    for (const hole of holes) {
      if (!hole.warm) continue;
      const g = ctx.createRadialGradient(hole.x - cam.x, hole.y - cam.y, 8, hole.x - cam.x, hole.y - cam.y, hole.r * 0.55);
      g.addColorStop(0, 'rgba(255, 166, 66, 0.20)');
      g.addColorStop(1, 'rgba(255, 166, 66, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(hole.x - cam.x, hole.y - cam.y, hole.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawEdgeMarkers(state, ctx, W, H);
  if (state.player.hurtFlash > 0) {
    ctx.fillStyle = `rgba(200, 30, 30, ${state.player.hurtFlash * 0.35})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (state.dawnFlash > 0) {
    ctx.fillStyle = `rgba(255, 220, 150, ${state.dawnFlash * 0.25})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function lightSources(state) {
  const out = [];
  const p = state.player;
  if (p.torchLit) out.push({ x: p.x, y: p.y, r: 250, warm: true });
  for (const f of state.campfires) {
    if (f.fuel > 0) out.push({ x: f.x, y: f.y, r: 300, warm: true });
  }
  for (const n of state.world.nodes) {
    if (n.kind === 'ember') out.push({ x: n.x, y: n.y, r: 70, warm: true });
  }
  return out;
}

function drawGround(state, ctx, cam, W, H) {
  // Zone floors: big soft rectangles per quadrant, the Hollow a dark disc.
  const hw = WORLD.width / 2;
  const hh = WORLD.height / 2;
  ctx.fillStyle = '#3d5c33'; ctx.fillRect(0, 0, hw, hh);
  ctx.fillStyle = '#54402e'; ctx.fillRect(hw, 0, hw, hh);
  ctx.fillStyle = '#5a5a60'; ctx.fillRect(0, hh, hw, hh);
  ctx.fillStyle = '#4a4433'; ctx.fillRect(hw, hh, hw, hh);
  ctx.fillStyle = '#33291f';
  ctx.beginPath(); ctx.arc(WORLD.hollowX, WORLD.hollowY, WORLD.hollowR, 0, Math.PI * 2); ctx.fill();
  // Ground speckle.
  const x0 = cam.x - 40, y0 = cam.y - 40, x1 = cam.x + W + 40, y1 = cam.y + H + 40;
  for (const s of state.world.speckle) {
    if (s.x < x0 || s.x > x1 || s.y < y0 || s.y > y1) continue;
    ctx.fillStyle = s.tone > 0.5 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.07)';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
  }
  // Zone labels, painted on the ground.
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,244,214,0.28)';
  ctx.fillText('P I N E W O O D', 800, 300);
  ctx.fillText('B E R R Y   T H I C K E T', 2400, 300);
  ctx.fillText('S T O N E   Q U A R R Y', 800, 2100);
  ctx.fillText('E M B E R   M I R E', 2400, 2100);
  ctx.fillText('A S H E N   H O L L O W', WORLD.hollowX, WORLD.hollowY - WORLD.hollowR - 24);
  // World edge: a dark treeline frame.
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 26;
  ctx.strokeRect(13, 13, WORLD.width - 26, WORLD.height - 26);
}

function drawMarkers(state, ctx) {
  ctx.fillStyle = '#6a655e';
  for (const m of state.world.markers) {
    ctx.beginPath();
    ctx.moveTo(m.x - 12, m.y + 16); ctx.lineTo(m.x - 7, m.y - 20);
    ctx.lineTo(m.x + 7, m.y - 20); ctx.lineTo(m.x + 12, m.y + 16);
    ctx.closePath(); ctx.fill();
  }
}

function drawStumps(state, ctx) {
  for (const s of state.stumps) {
    if (s.kind === 'tree') {
      ctx.fillStyle = '#6b4a26';
      ctx.beginPath(); ctx.arc(s.x, s.y, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#a97e4a';
      ctx.beginPath(); ctx.arc(s.x, s.y, 8, 0, Math.PI * 2); ctx.fill();
    } else if (s.kind === 'rock') {
      ctx.fillStyle = '#7a7a82';
      ctx.beginPath(); ctx.arc(s.x, s.y, 9, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawNodes(state, ctx) {
  for (const n of state.world.nodes) {
    const sway = Math.sin(state.elapsed * 1.2 + n.sway) * 2;
    if (n.kind === 'tree') {
      ctx.fillStyle = '#5d3a1e';
      ctx.fillRect(n.x - 5, n.y - 6, 10, 26);
      ctx.fillStyle = '#2c5c2e';
      ctx.beginPath(); ctx.moveTo(n.x + sway - 26, n.y - 4); ctx.lineTo(n.x + sway, n.y - 66); ctx.lineTo(n.x + sway + 26, n.y - 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3a7a38';
      ctx.beginPath(); ctx.moveTo(n.x + sway - 19, n.y - 30); ctx.lineTo(n.x + sway, n.y - 82); ctx.lineTo(n.x + sway + 19, n.y - 30); ctx.closePath(); ctx.fill();
    } else if (n.kind === 'rock') {
      ctx.fillStyle = '#8a8a92';
      ctx.beginPath(); ctx.moveTo(n.x - 22, n.y + 10); ctx.lineTo(n.x - 12, n.y - 18); ctx.lineTo(n.x + 10, n.y - 20); ctx.lineTo(n.x + 22, n.y + 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#b5b5bd';
      ctx.beginPath(); ctx.moveTo(n.x - 12, n.y - 18); ctx.lineTo(n.x + 2, n.y - 24); ctx.lineTo(n.x + 10, n.y - 20); ctx.closePath(); ctx.fill();
    } else if (n.kind === 'bush') {
      ctx.fillStyle = '#2f4d2a';
      ctx.beginPath(); ctx.arc(n.x - 12, n.y, 16, 0, Math.PI * 2); ctx.arc(n.x + 12, n.y, 16, 0, Math.PI * 2); ctx.arc(n.x, n.y - 10, 17, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d84a6a';
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2 + n.sway;
        ctx.beginPath(); ctx.arc(n.x + Math.cos(a) * 13, n.y - 4 + Math.sin(a) * 9, 3.4, 0, Math.PI * 2); ctx.fill();
      }
    } else if (n.kind === 'ember') {
      const pulse = 0.6 + 0.4 * Math.sin(state.elapsed * 3 + n.sway);
      ctx.fillStyle = `rgba(255, 122, 42, ${0.25 * pulse})`;
      ctx.beginPath(); ctx.arc(n.x, n.y - 8, 26 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff7a2a';
      ctx.beginPath(); ctx.moveTo(n.x, n.y - 26); ctx.lineTo(n.x + 9, n.y - 4); ctx.lineTo(n.x, n.y + 6); ctx.lineTo(n.x - 9, n.y - 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd27a';
      ctx.beginPath(); ctx.arc(n.x, n.y - 10, 3.5, 0, Math.PI * 2); ctx.fill();
    } else if (n.kind === 'tuft') {
      ctx.strokeStyle = '#c9b458';
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath(); ctx.moveTo(n.x + i * 6, n.y + 8); ctx.lineTo(n.x + i * 8 + sway, n.y - 12); ctx.stroke();
      }
    }
    // Hit pips: how much of the node is left.
    if (n.hp < n.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(n.x - 16, n.y - (n.kind === 'tree' ? 96 : 40), 32, 5);
      ctx.fillStyle = '#ffd27a';
      ctx.fillRect(n.x - 16, n.y - (n.kind === 'tree' ? 96 : 40), 32 * (n.hp / n.maxHp), 5);
    }
  }
}

function drawCampfires(state, ctx) {
  for (const f of state.campfires) {
    if (f.fuel <= 0) continue;
    ctx.strokeStyle = '#4a3220';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(f.x - 16, f.y + 10); ctx.lineTo(f.x + 16, f.y - 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(f.x + 16, f.y + 10); ctx.lineTo(f.x - 16, f.y - 6); ctx.stroke();
    const fl = 1 + 0.18 * Math.sin(f.flame);
    ctx.fillStyle = '#ff7a2a';
    ctx.beginPath(); ctx.moveTo(f.x, f.y - 34 * fl); ctx.quadraticCurveTo(f.x + 14, f.y - 8, f.x, f.y + 4); ctx.quadraticCurveTo(f.x - 14, f.y - 8, f.x, f.y - 34 * fl); ctx.fill();
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath(); ctx.moveTo(f.x, f.y - 20 * fl); ctx.quadraticCurveTo(f.x + 8, f.y - 4, f.x, f.y + 4); ctx.quadraticCurveTo(f.x - 8, f.y - 4, f.x, f.y - 20 * fl); ctx.fill();
    // Stone ring and safe-circle hint.
    ctx.strokeStyle = 'rgba(255, 210, 122, 0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath(); ctx.arc(f.x, f.y, 230, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawWolves(state, ctx) {
  for (const w of state.wolves) {
    const bob = Math.sin(w.anim) * 2;
    const telegraph = w.mode === 'telegraph';
    ctx.save();
    ctx.translate(w.x, w.y + bob);
    ctx.rotate(w.facing);
    ctx.fillStyle = telegraph ? '#5a2a2a' : '#2a2320';
    ctx.beginPath(); ctx.ellipse(0, 0, 26, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(22, -6); ctx.lineTo(34, -12); ctx.lineTo(34, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1c1714';
    ctx.beginPath(); ctx.moveTo(18, -10); ctx.lineTo(24, -22); ctx.lineTo(28, -10); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(18, 10); ctx.lineTo(24, 22); ctx.lineTo(28, 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff7a2a';
    ctx.beginPath(); ctx.arc(26, -5, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(26, 5, 2.6, 0, Math.PI * 2); ctx.fill();
    // Ashen mane: the ember stripe down the back.
    ctx.strokeStyle = 'rgba(255, 122, 42, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(14, 0); ctx.stroke();
    ctx.restore();
    if (telegraph) {
      ctx.fillStyle = '#ff5a5a';
      ctx.font = 'bold 22px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', w.x, w.y - 30);
    }
    if (w.hp < WOLF.hp) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(w.x - 18, w.y - 34, 36, 5);
      ctx.fillStyle = '#ff5a5a';
      ctx.fillRect(w.x - 18, w.y - 34, 36 * (w.hp / WOLF.hp), 5);
    }
  }
}

function drawPlayer(state, ctx) {
  const p = state.player;
  const swing = p.swing > 0 ? Math.sin((p.swing / 0.28) * Math.PI) * 0.9 : 0;
  ctx.save();
  ctx.translate(p.x, p.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 14, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak.
  ctx.fillStyle = '#7a5a34';
  ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(14, 14); ctx.lineTo(-14, 14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a97e4a';
  ctx.fillRect(-14, 8, 28, 6);
  // Hood and face.
  ctx.fillStyle = '#5d3a1e';
  ctx.beginPath(); ctx.arc(0, -16, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2d8a8';
  ctx.beginPath(); ctx.arc(Math.cos(p.facing) * 3, -15 + Math.sin(p.facing) * 2, 6, 0, Math.PI * 2); ctx.fill();
  // Spear in hand, or a gather swing.
  if (p.hasSpear || p.swingKind === 'attack') {
    ctx.save();
    ctx.rotate(p.facing + (p.swingKind === 'attack' ? -swing : 0.5));
    ctx.strokeStyle = '#8a6a3a';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(6, 6); ctx.lineTo(34, -14); ctx.stroke();
    ctx.fillStyle = '#d8d8e0';
    ctx.beginPath(); ctx.moveTo(34, -14); ctx.lineTo(44, -20); ctx.lineTo(40, -8); ctx.closePath(); ctx.fill();
    ctx.restore();
  } else if (p.swing > 0) {
    ctx.save();
    ctx.rotate(p.facing - swing);
    ctx.strokeStyle = '#8a6a3a';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(4, 4); ctx.lineTo(28, -10); ctx.stroke();
    ctx.restore();
  }
  // Torch glow in hand.
  if (p.torchLit) {
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(-12, 2, 5 + Math.sin(state.elapsed * 9) * 1.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // Name tag.
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,244,214,0.9)';
  ctx.fillText('Wren, the Ember-Keeper', p.x, p.y - 34);
}

function drawFloats(state, ctx) {
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  for (const f of state.floats) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y - (1.2 - f.life) * 30);
  }
  ctx.globalAlpha = 1;
}

function drawParticles(state, ctx, cam) {
  // Drifting ash: grey motes everywhere, orange embers near the Hollow.
  for (const pt of state.particles) {
    const inView = pt.x > cam.x - 20 && pt.x < cam.x + ctx.canvas.width + 20
      && pt.y > cam.y - 20 && pt.y < cam.y + ctx.canvas.height + 20;
    if (!inView) continue;
    ctx.fillStyle = pt.kind === 'ember' ? 'rgba(255, 150, 60, 0.8)' : 'rgba(210, 205, 195, 0.5)';
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawEdgeMarkers(state, ctx, W, H) {
  const cam = state.camera;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  for (const w of state.wolves) {
    const sx = w.x - cam.x;
    const sy = w.y - cam.y;
    if (sx > -20 && sx < W + 20 && sy > -20 && sy < H + 20) continue;
    const cx = Math.max(24, Math.min(W - 24, sx));
    const cy = Math.max(24, Math.min(H - 24, sy));
    ctx.fillStyle = '#ff5a5a';
    ctx.beginPath(); ctx.moveTo(cx, cy - 12); ctx.lineTo(cx + 10, cy + 8); ctx.lineTo(cx - 10, cy + 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText('!', cx, cy + 4);
  }
}
