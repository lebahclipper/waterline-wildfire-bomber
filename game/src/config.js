// WATERLINE — Wildfire Bomber: tuning constants and the three sorties.
// All distances are metres, altitudes metres above sea level (shown in feet),
// speeds knots (shown) converted to m/s in the flight model.

export const KT_TO_MS = 0.514444;
export const M_TO_FT = 3.28084;

export const PLANE = {
  startX: 0, startY: -1500, startAlt: 1180, startHeading: 0, startSpeed: 122,
  minSpeed: 52, maxSpeed: 185, cruiseSpeed: 122,
  maxBank: 42,          // degrees
  turnPerBank: 0.42,    // deg of heading per second per deg of bank
  maxClimb: 13, maxSink: -16, // m/s vertical speed limits
};

export const DROP = {
  ringRadius: 300,      // metres from the fire centre that still counts
  perfectRadius: 170,
  minTankToWork: 40,    // a near-empty tank only makes steam
  greenLow: 90, greenHigh: 420,   // height above ground for a clean drop
  yellowHigh: 620,
};

export const SCOOP = {
  maxHeightAboveLake: 30,
  minSpeed: 68, maxSpeed: 132,
  fillPerSecond: 46,    // percent of tank per second on the step
  crashSink: -11,       // descending faster than this into the lake is a crash
};

export const LANDING = {
  minSpeed: 54, maxSpeed: 116, maxSink: -8, maxHeadingError: 28,
};

export const SORTIES = [
  {
    name: 'Sortie 1 — First Smoke',
    fires: [[620, 1500], [-260, 2350]],
    windKt: 4, windFrom: 270, smoke: 0.35, timeLimit: 300, fuel: 100,
    brief: 'Two spot fires on the north ridge. Drop, scoop on the lake, drop again, then land in the valley.',
  },
  {
    name: 'Sortie 2 — Crosswind Ridge',
    fires: [[-820, 1750], [540, 2300], [-120, 3050]],
    windKt: 13, windFrom: 250, smoke: 0.6, timeLimit: 360, fuel: 100,
    brief: 'Three fires and a real crosswind. Crab into the wind on the drop run and mind the smoke.',
  },
  {
    name: 'Sortie 3 — The Long Line',
    fires: [[760, 1450], [-700, 2150], [300, 2900], [-420, 3600]],
    windKt: 19, windFrom: 290, smoke: 0.85, timeLimit: 430, fuel: 100,
    brief: 'Four fires, thick smoke, strong wind. The cyan ring is your friend — trust the instruments.',
  },
];

export const PHASE_LABEL = {
  drop: 'DROP', scoop: 'SCOOP', land: 'LAND',
};

export const COMPASS_POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export function compassPoint(heading) {
  return COMPASS_POINTS[Math.round(((heading % 360) + 360) % 360 / 45) % 8];
}
