// Flight model and mission rules. No DOM here: the browser loop and the
// headless logic test both drive createState/step/dropWater the same way.

import { PLANE, DROP, SCOOP, LANDING, SORTIES, KT_TO_MS } from './config.js';
import { LAKE, RUNWAY, terrainHeight, overLake, overRunway, distance, bearing, headingError } from './world.js';

export function createState(sortieIndex = 0) {
  const sortie = SORTIES[sortieIndex];
  return {
    mode: 'title',            // title | flying | paused | won | lost
    sortieIndex, sortie,
    x: PLANE.startX, y: PLANE.startY, alt: PLANE.startAlt,
    heading: PLANE.startHeading, speed: PLANE.startSpeed,
    bank: 0, vs: 0, throttle: 0.62,
    tank: 100, fuel: sortie.fuel, timer: sortie.timeLimit,
    fires: sortie.fires.map(([x, y]) => ({ x, y, out: false, steam: 0 })),
    phase: 'drop',
    score: 0, drops: 0, hits: 0, scoops: 0,
    message: '', messageTime: 0,
    dropFx: 0, dropHit: false, scoopFx: 0, scooping: false,
    crashReason: '', stars: 0, timeUsed: 0, shake: 0,
    windKt: sortie.windKt, windFrom: sortie.windFrom,
  };
}

export function activeFire(state) {
  return state.fires.find(f => !f.out) || null;
}

export function firesOut(state) { return state.fires.filter(f => f.out).length; }

/** Where the pilot should go next, for the HUD arrow and distance readout. */
export function currentTarget(state) {
  if (state.phase === 'scoop') return { x: LAKE.x, y: LAKE.y, label: 'LAKE' };
  if (state.phase === 'land') return { x: RUNWAY.x, y: RUNWAY.y, label: 'RUNWAY' };
  const fire = activeFire(state);
  return fire ? { x: fire.x, y: fire.y, label: 'FIRE' } : { x: RUNWAY.x, y: RUNWAY.y, label: 'RUNWAY' };
}

export function heightAboveGround(state) {
  return state.alt - terrainHeight(state.x, state.y);
}

/** Drop-zone quality right now: 'green' | 'yellow' | 'red' | 'far'. */
export function dropZone(state) {
  const fire = activeFire(state);
  if (!fire) return 'far';
  const d = distance(state.x, state.y, fire.x, fire.y);
  if (d > DROP.ringRadius) return 'far';
  const agl = heightAboveGround(state);
  if (agl >= DROP.greenLow && agl <= DROP.greenHigh) return 'green';
  if (agl > DROP.greenHigh && agl <= DROP.yellowHigh) return 'yellow';
  return 'red';
}

function say(state, text) { state.message = text; state.messageTime = 3.2; }

function lose(state, reason) {
  state.mode = 'lost';
  state.crashReason = reason;
}

function win(state) {
  state.mode = 'won';
  const timeBonus = Math.round(state.timer) * 4;
  const fuelBonus = Math.round(state.fuel) * 6;
  state.score += 500 + timeBonus + fuelBonus;
  const accuracy = state.drops ? state.hits / state.drops : 1;
  state.stars = 1 + (accuracy >= 0.66 ? 1 : 0) + (state.timer > state.sortie.timeLimit * 0.3 && state.fuel > 35 ? 1 : 0);
}

/** Release the tank. Returns 'hit' | 'miss' | 'weak' | 'empty'. */
export function dropWater(state) {
  if (state.mode !== 'flying') return 'empty';
  if (state.tank <= 0) { say(state, 'TANK EMPTY — SCOOP ON THE LAKE'); return 'empty'; }
  const load = state.tank;
  state.tank = 0;
  state.drops += 1;
  state.dropFx = 1.6;
  const fire = activeFire(state);
  const zone = dropZone(state);
  let result = 'miss';
  if (fire && zone !== 'far' && zone !== 'red' && load >= DROP.minTankToWork) {
    const d = distance(state.x, state.y, fire.x, fire.y);
    fire.out = true;
    fire.steam = 6;
    state.hits += 1;
    const perfect = d <= DROP.perfectRadius && zone === 'green';
    state.score += perfect ? 650 : 420;
    state.dropHit = true;
    result = 'hit';
    say(state, perfect ? 'DIRECT HIT — FIRE OUT!' : 'FIRE OUT!');
  } else if (load < DROP.minTankToWork) {
    result = 'weak';
    state.dropHit = false;
    say(state, 'TOO LITTLE WATER — FILL THE TANK FIRST');
  } else {
    state.dropHit = false;
    say(state, zone === 'red' ? 'TOO LOW / TOO HIGH — WATCH THE ZONE LIGHT' : 'MISSED THE RING');
  }
  state.phase = activeFire(state) ? 'scoop' : 'land';
  return result;
}

/**
 * Advance the simulation. input: {bank:-1..1, pitch:-1..1, throttle:-1..1}
 * pitch +1 = climb. dt in seconds.
 */
export function step(state, input, dt) {
  if (state.mode !== 'flying') return state;
  dt = Math.min(dt, 0.05);
  state.timeUsed += dt;
  state.timer -= dt;
  state.messageTime = Math.max(0, state.messageTime - dt);
  state.dropFx = Math.max(0, state.dropFx - dt);
  state.scoopFx = Math.max(0, state.scoopFx - dt);
  for (const f of state.fires) f.steam = Math.max(0, f.steam - dt);

  // Controls: bank rolls the aircraft, pitch sets vertical speed, throttle sets speed.
  const targetBank = input.bank * PLANE.maxBank;
  state.bank += (targetBank - state.bank) * Math.min(1, dt * 3.2);
  state.heading = (state.heading + state.bank * PLANE.turnPerBank * dt + 360) % 360;
  state.throttle = Math.min(1, Math.max(0, state.throttle + input.throttle * dt * 0.55));
  const targetSpeed = PLANE.minSpeed + state.throttle * (PLANE.maxSpeed - PLANE.minSpeed);
  state.speed += (targetSpeed - state.speed) * Math.min(1, dt * 0.7);
  const targetVs = input.pitch > 0 ? input.pitch * PLANE.maxClimb : input.pitch * -PLANE.maxSink;
  state.vs += (targetVs - state.vs) * Math.min(1, dt * 2.4);

  // Smoke turbulence near a burning fire.
  const fire = activeFire(state);
  state.shake = 0;
  if (fire && distance(state.x, state.y, fire.x, fire.y) < 700 && state.sortie.smoke > 0.5) {
    state.shake = state.sortie.smoke;
    state.alt += Math.sin(state.timeUsed * 7.3) * dt * 3.2 * state.sortie.smoke;
  }

  // Move: airspeed along heading, plus the crosswind pushing the airframe.
  const rad = state.heading * Math.PI / 180;
  const ms = state.speed * KT_TO_MS;
  const windRad = (state.windFrom + 180) * Math.PI / 180; // wind blows toward from+180
  const windMs = state.windKt * KT_TO_MS;
  state.x += (Math.sin(rad) * ms + Math.sin(windRad) * windMs) * dt;
  state.y += (Math.cos(rad) * ms + Math.cos(windRad) * windMs) * dt;
  state.alt += state.vs * dt;

  // Fuel burn follows the throttle.
  state.fuel -= dt * (0.16 + state.throttle * 0.34);

  // --- Scooping on the lake ---------------------------------------------
  state.scooping = false;
  const onLake = overLake(state.x, state.y);
  const lakeHeight = state.alt - LAKE.surfaceAlt;
  if (onLake && lakeHeight <= SCOOP.maxHeightAboveLake && lakeHeight > -4) {
    if (state.vs < SCOOP.crashSink) {
      return lose(state, 'You speared into the lake on the scoop run. Flatten out before touching the water.'), state;
    }
    if (state.speed >= SCOOP.minSpeed && state.speed <= SCOOP.maxSpeed && state.tank < 100) {
      state.scooping = true;
      state.scoopFx = 0.4;
      const before = state.tank;
      state.tank = Math.min(100, state.tank + SCOOP.fillPerSecond * dt);
      state.alt = Math.max(state.alt, LAKE.surfaceAlt + 7); // riding on the step
      if (state.vs < 0) state.vs = 0;
      if (before < 100 && state.tank >= 100) {
        state.scoops += 1;
        state.score += 120;
        if (state.phase === 'scoop') state.phase = activeFire(state) ? 'drop' : 'land';
        say(state, 'TANK FULL — CLIMB AND DROP');
      }
    } else if (state.speed > SCOOP.maxSpeed) {
      say(state, 'TOO FAST TO SCOOP — SLOW TO 68–132 KT');
    }
  }

  // --- Ground contact: landing, or crashing ------------------------------
  const ground = terrainHeight(state.x, state.y);
  if (state.alt <= ground + 4 && !state.scooping) {
    if (overRunway(state.x, state.y) && !activeFire(state)) {
      const headingOk = Math.abs(headingError(state.heading, RUNWAY.heading)) <= LANDING.maxHeadingError;
      if (headingOk && state.speed >= LANDING.minSpeed && state.speed <= LANDING.maxSpeed && state.vs >= LANDING.maxSink) {
        state.alt = RUNWAY.alt + 4;
        win(state);
        return state;
      }
      return lose(state, !headingOk
        ? 'You touched down across the runway and ran into the pines. Land heading north, aligned with the strip.'
        : 'Hard arrival on the runway. Touch down at 54–116 kt with a gentle sink rate.'), state;
    }
    if (onLake) {
      return lose(state, 'You ditched in the lake. Scoop low and flat at 68–132 kt, then climb away.'), state;
    }
    return lose(state, activeFire(state)
      ? 'You flew into the ridge. Fires are still burning — watch your altitude over the pines.'
      : 'You flew into the terrain on final. The valley runway is the only safe place to put her down.'), state;
  }

  // --- Clocks -------------------------------------------------------------
  if (state.fuel <= 0) {
    state.fuel = 0;
    return lose(state, 'Fuel exhausted — the turboprops quit over the ridge. Ease the throttle back between runs.'), state;
  }
  if (state.timer <= 0) {
    state.timer = 0;
    return lose(state, activeFire(state)
      ? 'Out of time: the fire line jumped the ridge while fires still burned.'
      : 'Out of time before you could land. Bring her home sooner.'), state;
  }
  return state;
}

export function targetInfo(state) {
  const t = currentTarget(state);
  return {
    label: t.label,
    distance: distance(state.x, state.y, t.x, t.y),
    bearing: bearing(state.x, state.y, t.x, t.y),
  };
}
