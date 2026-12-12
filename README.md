# Lanterndeep

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=makefun)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/eriseta/makefun-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=makefun)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/eriseta/makefun-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=makefun)

An entry for the make.fun competition "Make the best maze game": a
lantern-bearer descends six procedural cave labyrinths, charting a parchment
map that fills in as she walks, gathering gems, fetching a brass key for the
locked gate, and dodging wisps — while her lantern oil burns down, so every
wrong turning has a price. Every run is timed, step-counted and scored.

![Lanterndeep gameplay](screenshots/1-cover.jpg)

## How to play

Open `game/index.html` in a desktop browser (it runs fully offline, no
network requests), or serve the `game/` folder with any static file server.

- **Move** — WASD / arrow keys, **Shift** to hurry (burns oil faster)
- **Walk to** — click or tap any corridor and the bearer pathfinds there
- **Compass pulse** — `Space`/`E`: a limited pulse points to the exit portal
  and marks it on your map
- **Chalk mark** — `Q`/`C`: mark a dead end so you never waste oil there twice
- **Pause** `P`/`Esc` · **Restart descent** `R` · **Mute** `M`

Find the golden exit portal in each of the six descents. The map in the
corner inks in explored corridors; the exit, key and gems appear on it once
seen. From the third descent a brass gate bars the way and its key hides in
a dead end. Wisps wander until you come close, then hunt: a sting costs a
heart and +10 seconds. Lantern oil drains constantly and the light shrinks
with it — grab oil flasks, and don't dawdle in dead ends. Finish fast, gather
gems and chart the cave to earn three stars per descent.

## What's inside

- Seeded procedural mazes that grow from 13×9 to 31×21 cells, with loops
  braided away as you descend so mistakes cost more
- Fog-of-war minimap, always-on HUD (timer, steps, gems, score, hearts, oil,
  compass charges), level-complete statistics with star ratings
- Canvas 2D art drawn entirely in code: mossy stone, warm lantern light in
  teal darkness, a pulsing golden portal, particles and a swinging lantern
- Procedural WebAudio sound (footsteps, chimes, wisp shrieks, cave drone),
  no audio or image assets at all

## Source layout

| File | Job |
| --- | --- |
| `game/src/main.js` | game state, level flow, simulation, drawing order |
| `game/src/maze-generator.js` | seeded RNG, maze carving, BFS pathfinding |
| `game/src/level-definitions.js` | the six descents and tuning constants |
| `game/src/cave-renderer.js` | static cave painting, pickups, gate, portal |
| `game/src/player-controller.js` | movement, collision, lantern-bearer art |
| `game/src/wisp-enemies.js` | wandering/hunting wisps |
| `game/src/lantern-lighting.js` | darkness sheet, lantern glow, exit beam |
| `game/src/minimap.js` | the filling-in parchment map |
| `game/src/hud.js` | HUD pills, title/pause/statistics panels |
| `game/src/input-controls.js` | keyboard, mouse and touch |
| `game/src/particle-effects.js` | embers, sparkles, portal motes |
| `game/src/sound-synth.js` | synthesised sound effects and drone |

Running `node main.ts` copies `game/` and `screenshots/` to
`$MAKEFUN_OUTPUT_DIR` (or `/output`) and writes `dossier.json` there.
