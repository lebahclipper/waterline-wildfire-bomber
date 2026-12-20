[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/lebahclipper/waterline-wildfire-bomber/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/lebahclipper/waterline-wildfire-bomber/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

# WATERLINE — Wildfire Bomber

![WATERLINE cover](screenshots/1-cover.jpg)

Pilot a red-and-white turboprop water bomber over pine mountain ridges at smoky dusk, in chase view with a lit instrument panel. Line up on the glowing cyan drop ring over each fire spot and release your tank to extinguish it, then skim the steel-blue lake low and flat to scoop a refill, and repeat until the fire line is out. Finish by landing northbound on the valley dirt runway before the timer and fuel run out. Three sorties add more fires, a strengthening crosswind that really pushes the aircraft, and thicker smoke that hides the ring.

## How to play

- **Phase lamps** guide you: DROP → SCOOP → DROP … → LAND. The arrow and distance readout always point at the current target (fire, lake, or runway).
- **Drop:** fly into the cyan ring at a safe height — the ZONE light turns green — and press SPACE. A near-empty tank only makes steam.
- **Scoop:** touch the lake surface low and flat at 68–132 kt and hold it; the tank bar fills in about two seconds. Too fast and you cannot scoop; dive steeply into the water and you crash.
- **Land:** with every fire out, touch down on the runway heading north at 54–116 kt with a gentle sink rate. Stars reward accuracy, spare time, and spare fuel.
- **Lose** by running out of time or fuel, or by hitting terrain, lake, or runway wrong. The loss screen says exactly what happened; ENTER retries the sortie.

## Controls

| Input | Action |
|---|---|
| ← / → or A / D | Bank (turn) |
| ↑ / ↓ | Climb / descend |
| W / S | Throttle up / down |
| Mouse | Gentle steering |
| SPACE or click | Drop water |
| ENTER | Start / next sortie / retry |
| P | Pause |
| R | Restart sortie |
| M | Mute |

## Run it

Static files, no build step, no network: serve `game/` with any static server (for example `node serve.ts`, then open the printed URL) or open `game/index.html` in desktop Chrome. `node main.ts` copies `game/` and `screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json`.
