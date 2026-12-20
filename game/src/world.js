// The valley: pine ridges at dusk, one steel-blue scoop lake, one dirt runway.
// Pure functions of position so the renderer, flight model and tests all agree.

export const LAKE = { x: -1050, y: 350, rx: 720, ry: 470, surfaceAlt: 452 };
export const RUNWAY = { x: 950, y: -650, heading: 0, length: 980, width: 96, alt: 438 };

function ridge(x, y, cx, cy, sx, sy, height) {
  const dx = (x - cx) / sx, dy = (y - cy) / sy;
  return height * Math.exp(-(dx * dx + dy * dy));
}

function smoothstep(a, b, v) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Terrain height (m ASL) at a world position. Lake and runway are flattened. */
export function terrainHeight(x, y) {
  let h = 435;
  h += ridge(x, y, -1900, 1600, 1500, 2400, 520);  // west massif
  h += ridge(x, y, 2000, 1900, 1600, 2600, 560);   // east massif
  h += ridge(x, y, 0, 4200, 2600, 1300, 640);      // far north wall
  h += ridge(x, y, -600, 900, 900, 700, 190);      // shoulder above the lake
  h += ridge(x, y, 900, 700, 850, 800, 220);       // shoulder above the runway
  h += 26 * Math.sin(x * 0.004 + y * 0.0016) + 18 * Math.sin(y * 0.005 - x * 0.002);
  // Flatten toward the lake surface and the runway strip.
  const lakeD = Math.hypot((x - LAKE.x) / (LAKE.rx * 1.25), (y - LAKE.y) / (LAKE.ry * 1.25));
  h = h * smoothstep(0.75, 1.15, lakeD) + (LAKE.surfaceAlt - 6) * (1 - smoothstep(0.75, 1.15, lakeD));
  const rw = runwayLocal(x, y);
  const rwD = Math.max(Math.abs(rw.along) / (RUNWAY.length * 0.72), Math.abs(rw.across) / (RUNWAY.width * 2.6));
  h = h * smoothstep(0.8, 1.5, rwD) + RUNWAY.alt * (1 - smoothstep(0.8, 1.5, rwD));
  return h;
}

/** Coordinates in the runway frame: along (m from centre, +north), across (m, +east). */
export function runwayLocal(x, y) {
  const rad = RUNWAY.heading * Math.PI / 180;
  const dx = x - RUNWAY.x, dy = y - RUNWAY.y;
  return {
    along: dx * Math.sin(rad) + dy * Math.cos(rad),
    across: dx * Math.cos(rad) - dy * Math.sin(rad),
  };
}

export function overLake(x, y) {
  const dx = (x - LAKE.x) / LAKE.rx, dy = (y - LAKE.y) / LAKE.ry;
  return dx * dx + dy * dy <= 1;
}

export function overRunway(x, y) {
  const r = runwayLocal(x, y);
  return Math.abs(r.along) <= RUNWAY.length / 2 && Math.abs(r.across) <= RUNWAY.width / 2;
}

export function distance(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }

/** Bearing (deg, 0 = north) from one point to another. */
export function bearing(ax, ay, bx, by) {
  return (Math.atan2(bx - ax, by - ay) * 180 / Math.PI + 360) % 360;
}

/** Smallest signed turn from heading `from` to heading `to`, in degrees. */
export function headingError(from, to) {
  return ((to - from + 540) % 360) - 180;
}
