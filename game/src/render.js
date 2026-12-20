// Canvas 2D pseudo-3D renderer: dusk sky, projected terrain mesh, lake,
// runway, fire line with smoke, cyan drop ring, and the red-and-white bomber
// in chase view. Everything is drawn in code — no images, no libraries.

import { LAKE, RUNWAY, terrainHeight, overLake, overRunway } from './world.js';
import { activeFire } from './flight.js';

const PANEL_H = 118;

export function makeProjector(state, w, h) {
  const rad = state.heading * Math.PI / 180;
  const fx = Math.sin(rad), fy = Math.cos(rad);       // forward
  const rx = Math.cos(rad), ry = -Math.sin(rad);      // right
  const camAlt = state.alt + 42;
  const horizon = h * 0.40 + state.vs * 1.6;
  const focal = h * 1.05;
  return function project(wx, wy, walt) {
    const dx = wx - state.x, dy = wy - state.y;
    const fwd = dx * fx + dy * fy;
    const right = dx * rx + dy * ry;
    if (fwd < 24) return null;
    return {
      x: w / 2 + (right / fwd) * focal,
      y: horizon + ((camAlt - walt) / fwd) * focal * 0.62,
      fwd, scale: focal / fwd,
    };
  };
}

function poly(ctx, pts, fill) {
  if (pts.some(p => !p)) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawSky(ctx, w, h, state, time) {
  const g = ctx.createLinearGradient(0, 0, 0, h * 0.55);
  g.addColorStop(0, '#2b2340');
  g.addColorStop(0.45, '#57406b');
  g.addColorStop(0.78, '#a35d63');
  g.addColorStop(1, '#e08a52');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Low sun disc, fixed in the west so turning the aircraft moves it.
  const sunBearing = 262;
  let rel = ((sunBearing - state.heading + 540) % 360) - 180;
  if (Math.abs(rel) < 95) {
    const sx = w / 2 + rel / 70 * w * 0.5, sy = h * 0.335;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 150);
    glow.addColorStop(0, 'rgba(255,196,110,0.95)');
    glow.addColorStop(0.25, 'rgba(255,140,80,0.55)');
    glow.addColorStop(1, 'rgba(255,120,70,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 160, sy - 160, 320, 320);
    ctx.fillStyle = '#ffd9a0';
    ctx.beginPath(); ctx.arc(sx, sy, 26, 0, Math.PI * 2); ctx.fill();
  }
  // Smoke haze bands drifting across the dusk.
  ctx.fillStyle = 'rgba(70,58,84,0.35)';
  for (let i = 0; i < 5; i++) {
    const y = h * (0.10 + i * 0.055);
    const off = Math.sin(time * 0.05 + i * 1.7) * 40 - state.heading * 1.2;
    ctx.beginPath();
    ctx.ellipse(w / 2 + off, y, w * 0.62, 13 + i * 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTerrain(ctx, state, w, h, project) {
  const rad = state.heading * Math.PI / 180;
  const fx = Math.sin(rad), fy = Math.cos(rad), rx = Math.cos(rad), ry = -Math.sin(rad);
  const rows = [70, 130, 220, 360, 560, 850, 1250, 1800, 2600, 3800, 5600];
  const cols = [];
  for (let i = -8; i <= 8; i++) cols.push(i / 8);
  const grid = rows.map(fwd => cols.map(c => {
    const right = c * fwd * 1.35;
    const wx = state.x + fx * fwd + rx * right;
    const wy = state.y + fy * fwd + ry * right;
    const alt = terrainHeight(wx, wy);
    return { p: project(wx, wy, alt), alt, wx, wy };
  }));
  for (let r = grid.length - 2; r >= 0; r--) {
    for (let c = 0; c < cols.length - 1; c++) {
      const a = grid[r][c], b = grid[r][c + 1], d = grid[r + 1][c + 1], e = grid[r + 1][c];
      const alt = (a.alt + b.alt + d.alt + e.alt) / 4;
      const shade = Math.max(0, Math.min(1, (alt - 430) / 620));
      const fog = Math.min(0.62, rows[r] / 8000);
      const vary = ((r + c) % 2) * 9;
      const base = [
        Math.round(30 + shade * 58 + vary),
        Math.round(72 + shade * 30 + vary),
        Math.round(40 + shade * 48),
      ];
      const fogged = base.map((v, i) => Math.round(v + ([122, 88, 104][i] - v) * fog));
      poly(ctx, [a.p, b.p, d.p, e.p], `rgb(${fogged[0]},${fogged[1]},${fogged[2]})`);
    }
  }
}

function ellipsePoints(cx, cy, rx, ry, n = 28) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

function drawLake(ctx, project, time) {
  const pts = ellipsePoints(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry).map(([x, y]) => project(x, y, LAKE.surfaceAlt));
  const visible = pts.filter(Boolean);
  if (visible.length < 8) return;
  const c = project(LAKE.x, LAKE.y, LAKE.surfaceAlt);
  const g = ctx.createLinearGradient(0, c ? c.y - 60 : 0, 0, c ? c.y + 120 : 400);
  g.addColorStop(0, '#7fa8c9');
  g.addColorStop(0.5, '#4d7ba6');
  g.addColorStop(1, '#33587e');
  poly(ctx, visible, g);
  // Sunset glitter path on the water.
  ctx.save();
  ctx.beginPath();
  visible.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath(); ctx.clip();
  ctx.strokeStyle = 'rgba(255,190,120,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const p = project(LAKE.x - 260 + (i % 5) * 120, LAKE.y - 300 + i * 46, LAKE.surfaceAlt);
    if (!p) continue;
    const len = Math.max(6, 90 * p.scale);
    ctx.beginPath();
    ctx.moveTo(p.x - len / 2 + Math.sin(time * 2 + i) * 4, p.y);
    ctx.lineTo(p.x + len / 2, p.y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRunway(ctx, project, state, time) {
  const hw = RUNWAY.width / 2, hl = RUNWAY.length / 2;
  const corners = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]]
    .map(([a, l]) => project(RUNWAY.x + a, RUNWAY.y + l, RUNWAY.alt));
  if (corners.some(p => !p)) return;
  poly(ctx, corners, '#5d5248');
  // Edge lights, amber, blinking in sequence toward the threshold.
  for (let i = 0; i <= 10; i++) {
    const l = -hl + i * (RUNWAY.length / 10);
    for (const a of [-hw - 6, hw + 6]) {
      const p = project(RUNWAY.x + a, RUNWAY.y + l, RUNWAY.alt + 3);
      if (!p) continue;
      const on = Math.floor(time * 2 + i) % 3 !== 0;
      ctx.fillStyle = on ? '#ffcf7a' : '#8a6a3a';
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, 3.2 * p.scale), 0, Math.PI * 2); ctx.fill();
    }
  }
  // Centreline dashes and threshold bars.
  ctx.fillStyle = '#e8e2d4';
  for (let i = 0; i < 9; i++) {
    const l = -hl + 70 + i * 105;
    const p1 = project(RUNWAY.x - 3, RUNWAY.y + l, RUNWAY.alt);
    const p2 = project(RUNWAY.x + 3, RUNWAY.y + l, RUNWAY.alt);
    const p3 = project(RUNWAY.x + 3, RUNWAY.y + l + 46, RUNWAY.alt);
    const p4 = project(RUNWAY.x - 3, RUNWAY.y + l + 46, RUNWAY.alt);
    poly(ctx, [p1, p2, p3, p4], '#e8e2d4');
  }
  if (state.phase === 'land') {
    const c = project(RUNWAY.x, RUNWAY.y, RUNWAY.alt + 60);
    if (c) {
      ctx.fillStyle = '#7dffb0';
      ctx.font = `bold ${Math.min(30, Math.max(13, 30 * c.scale))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('▼ LAND HERE ▼', c.x, c.y - 26 * c.scale);
    }
  }
}

function drawFire(ctx, project, fire, state, time, isActive) {
  const ground = terrainHeight(fire.x, fire.y);
  const base = project(fire.x, fire.y, ground);
  if (!base) return;
  const s = Math.min(base.scale, 1.5);
  // Scorched patch.
  const patch = ellipsePoints(fire.x, fire.y, 190, 150, 18).map(([x, y]) => project(x, y, terrainHeight(x, y) + 2));
  if (patch.every(Boolean)) poly(ctx, patch, fire.out ? 'rgba(40,36,34,0.85)' : 'rgba(52,30,24,0.9)');
  if (!fire.out) {
    // Flame tongues along a fire line, flickering.
    for (let i = -4; i <= 4; i++) {
      const fx = fire.x + i * 42, fy = fire.y + Math.sin(i * 2.1) * 55;
      const p = project(fx, fy, terrainHeight(fx, fy));
      if (!p) continue;
      const flick = 0.75 + 0.35 * Math.sin(time * 9 + i * 1.9);
      const fh = Math.max(8, 95 * s * flick), fw = Math.max(4, 30 * s);
      const g = ctx.createLinearGradient(p.x, p.y, p.x, p.y - fh);
      g.addColorStop(0, '#ff5a1f');
      g.addColorStop(0.55, '#ff9420');
      g.addColorStop(1, 'rgba(255,214,90,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(p.x - fw, p.y);
      ctx.quadraticCurveTo(p.x - fw * 0.3, p.y - fh * 0.6, p.x + Math.sin(time * 6 + i) * fw * 0.4, p.y - fh);
      ctx.quadraticCurveTo(p.x + fw * 0.3, p.y - fh * 0.6, p.x + fw, p.y);
      ctx.closePath(); ctx.fill();
    }
    // Smoke column leaning with the wind.
    const smokeAlpha = 0.16 + state.sortie.smoke * 0.3;
    for (let i = 0; i < 9; i++) {
      const rise = i * 68 + ((time * 26 + i * 37) % 68);
      const drift = (state.windFrom > 180 ? 1 : -1) * rise * 0.35;
      const p = project(fire.x + drift, fire.y, ground + 60 + rise);
      if (!p) continue;
      ctx.fillStyle = `rgba(58,50,66,${smokeAlpha * (1 - i / 12)})`;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, Math.min(120, Math.max(8, (46 + i * 17) * s)), Math.min(72, Math.max(6, (30 + i * 11) * s)), 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (fire.steam > 0) {
    for (let i = 0; i < 10; i++) {
      const rise = i * 42 + ((time * 40 + i * 23) % 42);
      const p = project(fire.x + Math.sin(i * 2.4) * 90, fire.y + Math.cos(i * 1.7) * 60, ground + 30 + rise);
      if (!p) continue;
      ctx.fillStyle = `rgba(235,245,250,${0.22 * Math.min(1, fire.steam / 3)})`;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, Math.min(54, Math.max(7, (26 + i * 6) * s)), Math.min(32, Math.max(5, (15 + i * 4) * s)), 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (isActive && !fire.out) drawDropRing(ctx, project, fire, ground, state, time);
}

function drawDropRing(ctx, project, fire, ground, state, time) {
  const ringAlt = ground + 150;
  const pts = ellipsePoints(fire.x, fire.y, 300, 300, 36).map(([x, y]) => project(x, y, ringAlt));
  if (pts.some(p => !p)) return;
  ctx.save();
  ctx.shadowColor = '#22e6ff';
  ctx.shadowBlur = 16;
  ctx.strokeStyle = '#37ecff';
  ctx.lineWidth = Math.max(3, 7 * pts[0].scale + 2);
  ctx.setLineDash([26, 14]);
  ctx.lineDashOffset = -time * 60;
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath(); ctx.stroke();
  ctx.setLineDash([]);
  // Vertical guide beams at the ring's cardinal points.
  ctx.strokeStyle = 'rgba(55,236,255,0.4)';
  ctx.lineWidth = 2;
  for (const [x, y] of [[fire.x - 300, fire.y], [fire.x + 300, fire.y], [fire.x, fire.y - 300], [fire.x, fire.y + 300]]) {
    const top = project(x, y, ringAlt), bot = project(x, y, terrainHeight(x, y));
    if (top && bot) { ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.lineTo(bot.x, bot.y); ctx.stroke(); }
  }
  const c = project(fire.x, fire.y, ringAlt + 90);
  if (c) {
    ctx.fillStyle = '#aef7ff';
    ctx.font = `bold ${Math.min(32, Math.max(14, 34 * c.scale))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('▼ DROP RING ▼', c.x, c.y);
  }
  ctx.restore();
}

function drawTrees(ctx, state, project) {
  // Deterministic pine cones on a jittered grid around the aircraft.
  const cell = 210;
  const gx = Math.floor(state.x / cell), gy = Math.floor(state.y / cell);
  const trees = [];
  for (let i = -9; i <= 9; i++) for (let j = -2; j <= 13; j++) {
    const cx = gx + i, cy = gy + j;
    const hash = Math.sin(cx * 127.1 + cy * 311.7) * 43758.5453;
    const frac = hash - Math.floor(hash);
    if (frac < 0.42) continue;
    const x = cx * cell + frac * 160, y = cy * cell + (frac * 977 % 1) * 160;
    if (overLake(x, y) || overRunway(x, y)) continue;
    const p = project(x, y, terrainHeight(x, y));
    if (p && p.fwd < 2400 && p.y > 210) trees.push({ p, frac });
  }
  trees.sort((a, b) => b.p.fwd - a.p.fwd);
  for (const { p, frac } of trees) {
    const th = Math.max(3, 34 * p.scale), tw = th * 0.36;
    ctx.fillStyle = frac > 0.8 ? '#274d33' : '#1d3d2a';
    ctx.beginPath();
    ctx.moveTo(p.x - tw, p.y);
    ctx.lineTo(p.x, p.y - th);
    ctx.lineTo(p.x + tw, p.y);
    ctx.closePath(); ctx.fill();
  }
}

function drawDropCurtain(ctx, state, w, h, time) {
  if (state.dropFx <= 0) return;
  const cx = w / 2, topY = h * 0.66;
  const groundY = h - PANEL_H - 6;
  const spread = 90 + (1.6 - state.dropFx) * 190;
  const alpha = Math.min(0.85, state.dropFx);
  const g = ctx.createLinearGradient(0, topY, 0, groundY);
  g.addColorStop(0, `rgba(120,225,255,${alpha})`);
  g.addColorStop(1, `rgba(60,170,240,${alpha * 0.35})`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - 52, topY);
  ctx.lineTo(cx + 52, topY);
  ctx.lineTo(cx + spread, groundY);
  ctx.lineTo(cx - spread, groundY);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = `rgba(210,248,255,${alpha})`;
  ctx.lineWidth = 2.4;
  for (let i = -4; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * 8, topY);
    ctx.lineTo(cx + i * spread / 4 + Math.sin(time * 14 + i) * 5, groundY);
    ctx.stroke();
  }
  // Mist burst where the water lands.
  ctx.fillStyle = `rgba(225,246,255,${alpha * 0.55})`;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.ellipse(cx + (i - 3) * spread / 3.4, groundY - 8 - (i % 3) * 9, spread / 3.2, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawScoopSpray(ctx, state, w, h, time) {
  if (state.scoopFx <= 0 && !state.scooping) return;
  const cx = w / 2, cy = h * 0.72;
  ctx.strokeStyle = 'rgba(200,240,255,0.9)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 22; i++) {
    const side = i % 2 ? 1 : -1;
    const t = (i * 0.37 + time * 2.6) % 1;
    const x = cx + side * (40 + t * 230);
    const y = cy + 26 - Math.sin(t * Math.PI) * 64 + (i % 5) * 5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + side * 26, y + 10);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(190,235,255,0.5)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 44, 250, 26, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** The bomber, rear chase view: white fuselage, red wing/tail accents, twin props. */
export function drawAircraft(ctx, state, w, h, time) {
  const cx = w / 2 + Math.sin(time * 7.3) * state.shake * 5;
  const cy = h * 0.665 + Math.sin(time * 7.3 + 1) * state.shake * 4;
  const s = Math.min(w, 1280) / 1280;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(state.bank * Math.PI / 180 * 0.82);
  ctx.scale(s, s);
  // Propeller discs first, behind the wing.
  for (const side of [-1, 1]) {
    const px = side * 168, py = 6;
    ctx.fillStyle = 'rgba(30,28,38,0.30)';
    ctx.beginPath(); ctx.ellipse(px, py, 13, 74, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(240,240,245,0.5)';
    ctx.lineWidth = 3;
    const a = time * 46 + side;
    ctx.beginPath();
    ctx.moveTo(px, py - 72 * Math.cos(a)); ctx.lineTo(px, py + 72 * Math.cos(a));
    ctx.stroke();
  }
  // Main wing: white with red tips, slight dihedral.
  const wing = (side) => {
    ctx.beginPath();
    ctx.moveTo(side * 26, -6);
    ctx.lineTo(side * 330, 30);
    ctx.lineTo(side * 338, 48);
    ctx.lineTo(side * 30, 30);
    ctx.closePath();
  };
  ctx.fillStyle = '#e9edf2';
  wing(-1); ctx.fill(); wing(1); ctx.fill();
  ctx.fillStyle = '#d7263d';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 272, 22); ctx.lineTo(side * 330, 30); ctx.lineTo(side * 338, 48); ctx.lineTo(side * 276, 40);
    ctx.closePath(); ctx.fill();
  }
  // Engine nacelles.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#c8cfd9';
    ctx.beginPath(); ctx.ellipse(side * 168, 14, 27, 21, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d7263d';
    ctx.beginPath(); ctx.ellipse(side * 168, 4, 27, 9, 0, 0, Math.PI); ctx.fill();
  }
  // Fuselage: white body, red cheatline, dark cockpit hump seen from behind-above.
  const body = ctx.createLinearGradient(-58, 0, 58, 0);
  body.addColorStop(0, '#b9c2cf'); body.addColorStop(0.5, '#f4f7fa'); body.addColorStop(1, '#aeb9c8');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, 6, 57, 76, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d7263d';
  ctx.beginPath(); ctx.ellipse(0, 34, 57, 20, 0, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#22304a';
  ctx.beginPath(); ctx.ellipse(0, -44, 34, 30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(150,220,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-11, -54, 13, 10, -0.4, 0, Math.PI * 2); ctx.fill();
  // Tail: red fin + white stabilisers.
  ctx.fillStyle = '#e9edf2';
  ctx.beginPath();
  ctx.moveTo(-118, 66); ctx.lineTo(118, 66); ctx.lineTo(104, 84); ctx.lineTo(-104, 84);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d7263d';
  ctx.beginPath();
  ctx.moveTo(-13, 78); ctx.lineTo(-7, -2); ctx.quadraticCurveTo(0, -16, 9, -2); ctx.lineTo(15, 78);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('07', 0, 52);
  // Belly tank doors glow cyan when loaded.
  if (state.tank > 0) {
    ctx.fillStyle = 'rgba(55,236,255,0.9)';
    ctx.fillRect(-26, 66, 52 * state.tank / 100, 6);
  }
  // Nav lights.
  ctx.fillStyle = '#ff4455';
  ctx.beginPath(); ctx.arc(-334, 40, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3dff7a';
  ctx.beginPath(); ctx.arc(334, 40, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawScene(ctx, state, w, h, time) {
  drawSky(ctx, w, h, state, time);
  const project = makeProjector(state, w, h);
  drawTerrain(ctx, state, w, h, project);
  drawLake(ctx, project, time);
  drawRunway(ctx, project, state, time);
  drawTrees(ctx, state, project);
  const fire = activeFire(state);
  // Far fires first so nearer smoke overlaps correctly.
  const sorted = [...state.fires].sort((a, b) =>
    Math.hypot(b.x - state.x, b.y - state.y) - Math.hypot(a.x - state.x, a.y - state.y));
  for (const f of sorted) drawFire(ctx, project, f, state, time, f === fire);
  // Scoop guide over the lake when that is the phase.
  if (state.phase === 'scoop') {
    const c = project(LAKE.x, LAKE.y, LAKE.surfaceAlt + 130);
    if (c) {
      ctx.fillStyle = '#aef7ff';
      ctx.font = `bold ${Math.min(32, Math.max(14, 34 * c.scale))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('▼ SCOOP LAKE ▼', c.x, c.y);
    }
  }
  drawDropCurtain(ctx, state, w, h, time);
  drawScoopSpray(ctx, state, w, h, time);
  drawAircraft(ctx, state, w, h, time);
}

export { PANEL_H };
