// WATERLINE — Wildfire Bomber. Entry point: game loop, screens
// (title / flying / paused / won / lost) and wiring input to the model.

import { createState, step, dropWater, firesOut } from './flight.js';
import { drawScene } from './render.js';
import { drawHud } from './hud.js';
import { attachInput } from './input.js';
import { ensureAudio, setEngine, sfx, toggleMute } from './audio.js';
import { shotState } from './shots.js';
import { SORTIES } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

let W = 1280, H = 800;
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// Screenshot mode: freeze one deterministic scene and keep redrawing it
// (flames/smoke animate, the flight state does not move).
const shotName = new URLSearchParams(location.search).get('shot');
const frozen = shotName ? shotState(shotName) : null;

let state = frozen || createState(0);
let totalScore = 0;

function announce(text) { if (statusEl) statusEl.textContent = text; }

function startSortie(index) {
  state = createState(index);
  state.mode = 'flying';
  ensureAudio();
  announce(`${state.sortie.name}. ${state.sortie.brief}`);
}

function onAction(action) {
  if (frozen) return;
  ensureAudio();
  if (action === 'mute') { announce(toggleMute() ? 'Sound off' : 'Sound on'); return; }
  if (state.mode === 'title') {
    if (action === 'start' || action === 'drop-or-start') { totalScore = 0; startSortie(0); }
    return;
  }
  if (state.mode === 'won') {
    if (action === 'start' || action === 'drop-or-start') {
      totalScore += state.score;
      if (state.sortieIndex + 1 < SORTIES.length) startSortie(state.sortieIndex + 1);
      else { state = createState(0); announce('Campaign complete. Press Enter to fly again.'); }
    }
    return;
  }
  if (state.mode === 'lost') {
    if (action === 'start' || action === 'drop-or-start' || action === 'restart') startSortie(state.sortieIndex);
    return;
  }
  if (action === 'pause') {
    state.mode = state.mode === 'paused' ? 'flying' : 'paused';
    announce(state.mode === 'paused' ? 'Paused' : 'Flying');
    return;
  }
  if (action === 'restart') { startSortie(state.sortieIndex); return; }
  if (action === 'drop-or-start' && state.mode === 'flying') {
    const result = dropWater(state);
    if (result === 'hit') { sfx.drop(); sfx.hit(); }
    else if (result === 'miss' || result === 'weak') { sfx.drop(); sfx.miss(); }
    announce(state.message);
  }
}

const input = attachInput(canvas, onAction);

function overlayBox(w, h, boxW, boxH) {
  const x = w / 2 - boxW / 2, y = h / 2 - boxH / 2 - 40;
  ctx.fillStyle = 'rgba(13,17,30,0.88)';
  ctx.strokeStyle = '#37ecff';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, boxW, boxH, 18); ctx.fill(); ctx.stroke();
  return { x, y };
}

function centreText(text, y, size, colour, bold = true) {
  ctx.fillStyle = colour;
  ctx.font = `${bold ? 'bold ' : ''}${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(text, W / 2, y);
}

function wrapText(text, y, maxWidth, size, colour, lineHeight) {
  ctx.fillStyle = colour;
  ctx.font = `${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, W / 2, yy); yy += lineHeight; line = word;
    } else line = trial;
  }
  if (line) ctx.fillText(line, W / 2, yy);
  return yy + lineHeight;
}

function drawTitle() {
  const { y } = overlayBox(W, H, 760, 430);
  centreText('WATERLINE', y + 78, 72, '#ffffff');
  centreText('— WILDFIRE BOMBER —', y + 118, 30, '#ffb020');
  wrapText('Pilot a red-and-white water bomber over pine ridges at dusk. Drop on the cyan ring to kill each fire, skim the lake to refill, then land on the valley runway before time and fuel run out.',
    y + 162, 660, 20, '#d7e6f5', 28);
  centreText('←→ / A D  bank      ↑↓  climb / sink      W / S  throttle', y + 268, 20, '#aef7ff');
  centreText('SPACE / click  drop water      P  pause      R  restart      M  mute', y + 300, 20, '#aef7ff');
  centreText('3 sorties · crosswind · smoke · one very patient lake', y + 342, 18, '#8fa8c4', false);
  centreText('Press ENTER or click to fly', y + 392, 27, '#7dffb0');
}

function drawWon() {
  const { y } = overlayBox(W, H, 700, 380);
  const last = state.sortieIndex + 1 >= SORTIES.length;
  centreText(last ? 'RIDGE SAVED!' : 'SORTIE COMPLETE!', y + 72, 52, '#7dffb0');
  centreText('★'.repeat(state.stars) + '☆'.repeat(3 - state.stars), y + 140, 64, '#ffd166');
  centreText(`Fires out ${firesOut(state)}/${state.fires.length} · Drops ${state.drops} · Scoops ${state.scoops}`, y + 192, 22, '#d7e6f5');
  centreText(`Sortie score ${state.score}${totalScore ? ` · Campaign ${totalScore + state.score}` : ''}`, y + 230, 26, '#ffffff');
  wrapText(last
    ? 'Every fire is out and the bomber is home safe. The valley sleeps tonight because of you, pilot.'
    : state.sortie.brief, y + 272, 600, 19, '#8fa8c4', 26);
  centreText(last ? 'Press ENTER to fly the campaign again' : `Press ENTER for ${SORTIES[state.sortieIndex + 1].name}`, y + 348, 24, '#aef7ff');
}

function drawLost() {
  const { y } = overlayBox(W, H, 700, 350);
  centreText('MISSION LOST', y + 72, 52, '#ff7a6b');
  centreText(`${state.sortie.name} · Fires out ${firesOut(state)}/${state.fires.length} · Score ${state.score}`, y + 118, 21, '#d7e6f5');
  wrapText(state.crashReason, y + 168, 600, 21, '#ffffff', 30);
  centreText('Press ENTER or R to retry this sortie', y + 300, 25, '#aef7ff');
}

function drawPaused() {
  const { y } = overlayBox(W, H, 480, 210);
  centreText('PAUSED', y + 80, 48, '#ffffff');
  centreText('P to resume · R to restart sortie', y + 140, 21, '#aef7ff');
}

let last = performance.now();
let wasScooping = false;
let endSoundPlayed = false;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;

  if (!frozen) {
    if (state.mode === 'flying') {
      const before = state.mode;
      step(state, input.readInput(), dt);
      if (state.scooping && !wasScooping) sfx.scoop();
      wasScooping = state.scooping;
      if (before === 'flying' && state.mode === 'won' && !endSoundPlayed) { sfx.win(); endSoundPlayed = true; }
      if (before === 'flying' && state.mode === 'lost' && !endSoundPlayed) { sfx.lose(); endSoundPlayed = true; }
      if (state.mode === 'flying') endSoundPlayed = false;
    }
    setEngine(state.throttle, state.mode === 'flying');
  }

  drawScene(ctx, state, W, H, time);
  drawHud(ctx, state, W, H, time);
  if (!frozen) {
    if (state.mode === 'title') drawTitle();
    else if (state.mode === 'won') drawWon();
    else if (state.mode === 'lost') drawLost();
    else if (state.mode === 'paused') drawPaused();
  }
}
requestAnimationFrame(frame);
