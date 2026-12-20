// HUD and the lit instrument panel: big ALT / SPD / HDG numbers, compass
// strip, target arrow, water tank, fuel, fires, timer, score and phase lamps.

import { M_TO_FT, compassPoint, PHASE_LABEL } from './config.js';
import { firesOut, targetInfo, dropZone } from './flight.js';
import { headingError } from './world.js';
import { PANEL_H } from './render.js';

function panelBox(ctx, x, y, w, h, label) {
  ctx.fillStyle = 'rgba(16,20,32,0.88)';
  ctx.strokeStyle = 'rgba(120,200,255,0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 9); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#8fd8ff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 10, y + 18);
}

function bigValue(ctx, x, y, text, colour = '#ffffff', size = 34) {
  ctx.fillStyle = colour;
  ctx.font = `bold ${size}px ui-monospace, monospace`;
  ctx.textAlign = 'left';
  ctx.fillText(text, x, y);
}

function gauge(ctx, cx, cy, r, label, value, frac, colour) {
  ctx.fillStyle = '#0d1220';
  ctx.strokeStyle = '#3d5a78';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Lit tick ring.
  ctx.strokeStyle = colour;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 5, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * Math.max(0, Math.min(1, frac)));
  ctx.stroke();
  ctx.fillStyle = '#8fd8ff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy - 8);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 21px ui-monospace, monospace';
  ctx.fillText(value, cx, cy + 16);
}

function bar(ctx, x, y, w, h, frac, colour, label, valueText) {
  ctx.fillStyle = '#8fd8ff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 5);
  ctx.fillStyle = '#0d1220';
  ctx.strokeStyle = '#3d5a78';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = colour;
  const fw = Math.max(0, Math.min(1, frac)) * (w - 4);
  if (fw > 2) { ctx.beginPath(); ctx.roundRect(x + 2, y + 2, fw, h - 4, 4); ctx.fill(); }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px ui-monospace, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w, y - 5);
}

function lamp(ctx, x, y, text, on, colour) {
  ctx.fillStyle = on ? colour : '#232c40';
  ctx.strokeStyle = on ? '#ffffff' : '#3d5a78';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, 92, 30, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = on ? '#10141f' : '#7d93ad';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, x + 46, y + 21);
}

export function drawHud(ctx, state, w, h, time) {
  const altFt = Math.round(state.alt * M_TO_FT / 10) * 10;
  const spd = Math.round(state.speed);
  const hdg = Math.round(state.heading) % 360;
  const target = targetInfo(state);
  const zone = dropZone(state);

  // --- Top-left: primary flight numbers -----------------------------------
  panelBox(ctx, 14, 12, 330, 104, 'FLIGHT');
  bigValue(ctx, 26, 58, `ALT ${altFt.toLocaleString('en-US')} ft`, '#ffffff', 31);
  bigValue(ctx, 26, 98, `SPD ${spd} kt  HDG ${String(hdg).padStart(3, '0')}° ${compassPoint(hdg)}`, '#ffe9b0', 22);

  // --- Top-right: mission numbers ------------------------------------------
  const mins = Math.floor(state.timer / 60), secs = Math.floor(state.timer % 60);
  panelBox(ctx, w - 344, 12, 330, 104, `${state.sortie.name.toUpperCase()}  ·  PHASE: ${PHASE_LABEL[state.phase]}`);
  bigValue(ctx, w - 332, 58, `FIRES OUT ${firesOut(state)}/${state.fires.length}  TIME ${mins}:${String(secs).padStart(2, '0')}`,
    state.timer < 45 ? '#ff7a6b' : '#ffffff', 21);
  bigValue(ctx, w - 332, 98, `SCORE ${state.score}   WIND ${state.windKt} kt`, '#aef7ff', 23);

  // --- Compass strip, top centre -------------------------------------------
  const cw = 380, cx0 = w / 2 - cw / 2;
  panelBox(ctx, cx0, 12, cw, 52, '');
  ctx.save();
  ctx.beginPath(); ctx.roundRect(cx0 + 4, 16, cw - 8, 44, 8); ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const heading = ((Math.round(hdg / 15) * 15 + d) % 360 + 360) % 360;
    const x = w / 2 + d * 3;
    const major = heading % 45 === 0;
    ctx.fillStyle = major ? '#ffffff' : '#7d93ad';
    ctx.font = major ? 'bold 19px system-ui, sans-serif' : '13px system-ui, sans-serif';
    ctx.fillText(major ? compassPoint(heading) : String(Math.round(heading / 10)), x, 48);
    ctx.fillRect(x - 1, 52, 2, 8);
  }
  ctx.restore();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(w / 2 - 8, 14); ctx.lineTo(w / 2 + 8, 14); ctx.lineTo(w / 2, 26);
  ctx.closePath(); ctx.fill();

  // --- Target arrow + distance ---------------------------------------------
  const err = headingError(state.heading, target.bearing);
  const ay = 104;
  ctx.save();
  ctx.translate(w / 2, ay);
  ctx.rotate(err * Math.PI / 180);
  ctx.fillStyle = state.phase === 'land' ? '#7dffb0' : '#37ecff';
  ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(0, -24); ctx.lineTo(13, 12); ctx.lineTo(0, 4); ctx.lineTo(-13, 12);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const distText = target.distance >= 1000
    ? `${(target.distance / 1000).toFixed(1)} km` : `${Math.round(target.distance)} m`;
  ctx.fillText(`${target.label} ${distText}`, w / 2, ay + 44);

  // --- Centre message --------------------------------------------------------
  if (state.messageTime > 0 && state.message) {
    ctx.font = 'bold 30px system-ui, sans-serif';
    const tw = ctx.measureText(state.message).width;
    ctx.fillStyle = 'rgba(16,20,32,0.82)';
    ctx.beginPath(); ctx.roundRect(w / 2 - tw / 2 - 20, h * 0.24, tw + 40, 48, 12); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.textAlign = 'center';
    ctx.fillText(state.message, w / 2, h * 0.24 + 34);
  }

  drawPanel(ctx, state, w, h, altFt, spd, hdg, zone, time);
}

function drawPanel(ctx, state, w, h, altFt, spd, hdg, zone, time) {
  const y = h - PANEL_H;
  const g = ctx.createLinearGradient(0, y, 0, h);
  g.addColorStop(0, '#1c2438');
  g.addColorStop(1, '#0d1220');
  ctx.fillStyle = g;
  ctx.fillRect(0, y, w, PANEL_H);
  ctx.fillStyle = '#d7263d';
  ctx.fillRect(0, y, w, 4);
  // Panel rivets / backlight glow.
  ctx.fillStyle = 'rgba(140,220,255,0.16)';
  ctx.fillRect(0, y + 4, w, 26);

  const cy = y + PANEL_H / 2 + 8;
  gauge(ctx, 84, cy, 46, 'ALT ft', altFt.toLocaleString('en-US'), altFt / 6000, '#37ecff');
  gauge(ctx, 196, cy, 46, 'SPD kt', String(spd), spd / 200, '#ffd166');
  gauge(ctx, 308, cy, 46, 'HDG °', `${String(hdg).padStart(3, '0')} ${compassPoint(hdg)}`, hdg / 360, '#7dffb0');

  // Water tank + fuel bars.
  bar(ctx, 386, y + 44, 250, 22, state.tank / 100, '#22c8f0', '💧 WATER TANK', `${Math.round(state.tank)}%`);
  bar(ctx, 386, y + 94, 250, 18, state.fuel / 100, state.fuel < 22 ? '#ff5a4a' : '#ffb020', '⛽ FUEL', `${Math.round(state.fuel)}%`);

  // Phase lamps.
  lamp(ctx, 668, y + 26, 'DROP', state.phase === 'drop', '#37ecff');
  lamp(ctx, 668, y + 64, 'SCOOP', state.phase === 'scoop', '#ffd166');
  lamp(ctx, 776, y + 26, 'LAND', state.phase === 'land', '#7dffb0');

  // Drop-zone light: green / yellow / red / grey when far from the ring.
  const zoneColour = { green: '#3dff7a', yellow: '#ffd166', red: '#ff5a4a', far: '#39465e' }[zone];
  const blink = zone === 'green' && Math.floor(time * 3) % 2 === 0;
  ctx.fillStyle = blink ? '#d8ffe2' : zoneColour;
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(822, y + 82, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#8fd8ff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ZONE', 822, y + 112);

  // Controls reminder, right side.
  ctx.fillStyle = '#c7d6e8';
  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const tx = Math.min(w - 392, 892);
  ctx.fillText('←→ bank   ↑↓ climb/sink   W/S throttle', tx, y + 42);
  ctx.fillText('SPACE drop water   P pause   R restart', tx, y + 68);
  ctx.fillStyle = state.tank > 0 ? '#aef7ff' : '#ff9a8a';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(state.phase === 'drop' ? 'Fly into the cyan ring, then SPACE'
    : state.phase === 'scoop' ? 'Skim the lake low & flat to refill'
    : 'Land north on the valley runway, 54–116 kt', tx, y + 96);
}
