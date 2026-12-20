// Deterministic screenshot scenes (?shot=cover|drop|scoop|runway).
// Each freezes a real game state; the normal renderer and HUD draw it, so
// screenshots/ are genuine renders of the game, not mock-ups.

import { createState } from './flight.js';
import { LAKE, RUNWAY, terrainHeight } from './world.js';

export function shotState(name) {
  const state = createState(0);
  state.mode = 'flying';
  const fire = state.fires[0];

  if (name === 'cover') {
    // On the drop run: bomber centre-frame, fire line + cyan ring ahead.
    state.x = fire.x - 120; state.y = fire.y - 1150;
    state.alt = terrainHeight(fire.x, fire.y) + 330;
    state.heading = 6; state.speed = 118; state.bank = -7; state.vs = -2;
    state.tank = 100; state.phase = 'drop';
    state.score = 0; state.timer = 272; state.fuel = 91;
    state.message = ''; state.messageTime = 0;
  } else if (name === 'drop') {
    // Water curtain falling onto the fire, steam already rising.
    state.x = fire.x; state.y = fire.y - 430;
    state.alt = terrainHeight(fire.x, fire.y) + 300;
    state.heading = 0; state.speed = 112; state.bank = 3; state.vs = -1;
    state.tank = 0; state.phase = 'scoop';
    state.dropFx = 1.25; state.dropHit = true;
    fire.out = true; fire.steam = 5;
    state.score = 650; state.drops = 1; state.hits = 1;
    state.timer = 238; state.fuel = 84;
    state.message = 'DIRECT HIT — FIRE OUT!'; state.messageTime = 3;
  } else if (name === 'scoop') {
    // Low on the step over the lake, spray flying, tank bar rising.
    state.x = LAKE.x + 60; state.y = LAKE.y - 330;
    state.alt = LAKE.surfaceAlt + 10;
    state.heading = 2; state.speed = 96; state.bank = 2; state.vs = 0;
    state.tank = 58; state.phase = 'scoop';
    state.scooping = true; state.scoopFx = 0.4;
    state.fires[0].out = true;
    state.score = 650; state.timer = 205; state.fuel = 76;
    state.message = 'SCOOPING… TANK FILLING'; state.messageTime = 3;
  } else if (name === 'runway') {
    // Final approach to the valley runway, fires out, LAND lamp lit.
    state.x = RUNWAY.x - 40; state.y = RUNWAY.y - 1250;
    state.alt = RUNWAY.alt + 210;
    state.heading = 1; state.speed = 88; state.bank = -3; state.vs = -4;
    state.tank = 0; state.phase = 'land';
    for (const f of state.fires) { f.out = true; f.steam = 0; }
    state.score = 1420; state.drops = 2; state.hits = 2; state.scoops = 1;
    state.timer = 148; state.fuel = 63;
    state.message = 'FIRES OUT — BRING HER HOME'; state.messageTime = 3;
  } else {
    return null;
  }
  return state;
}
