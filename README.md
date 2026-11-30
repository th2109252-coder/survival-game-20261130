# Emberfall — Survive the Wilds

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/th2109252-coder/survival-game-20261130/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/th2109252-coder/survival-game-20261130/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

An original top-down 2D survival game built for the [make.fun](https://make.fun/bounty/best-survival-game-20261130-2200) "Make the best survival game" bounty. Zero libraries, zero network requests — plain HTML + canvas 2D, seeded RNG, fully deterministic.

## How to play

Open `game/index.html` in a desktop browser (or run `node main.ts serve`).

- **WASD / arrows** — move · **mouse** — aim the axe · **E** — gather · **Space / click** — swing the axe
- **1** — build a campfire (5 wood + 3 stone) · **2** — build a shelter (8 wood + 4 stone) · **Q** — eat berries
- **Goal:** build a shelter and survive 3 nights — win at the dawn of Day 4.

## The world

- **Day/night cycle:** 90-second days; the sun arcs across the sky, dusk falls, and night brings real darkness lit only by your campfire's glow.
- **Health + hunger:** hunger drains steadily; eat berries (Q) to restore it. Starving drains health; health regenerates slowly near a lit campfire.
- **Inventory:** wood, stone and food, gathered from trees, rocks and berry bushes with the axe (E).
- **Build:** a campfire keeps wolves at bay; a shelter is required to win.
- **Threat:** wolves hunt at night. Stay near the fire — its light drives them off — or swing the axe to fend them off. Each wolf driven off is +25 points.

## Structure

```
main.ts            make.fun harness entry (build dossier, serve, screenshots)
serve.ts           static file server
vendor/            makefun-game.ts (kit, unchanged)
game/
  index.html       game page
  src/
    config.js      tuning: day length, vitals, build costs, wolf params
    random.js      mulberry32 seeded RNG
    world.js       simulation: clock, vitals, gather, build, wolves, win/lose
    render.js      canvas rendering: terrain, lighting, HUD, overlays
    input.js       keyboard + mouse
    audio.js       tiny WebAudio bleeps (no assets)
    shots.js       autopilot that stages the 4 screenshot scenes
    main.js        boot + fixed-step loop + ?shot= / ?seed= handling
screenshots/      4 real renders: start / day / night / win
```

## Determinism

Same seed ⇒ same world. `?seed=7` reproduces the staged screenshots exactly; the autopilot wins the game at the dawn of Day 4 with 615 points (45 gathered, 6 wolves driven off), verified headlessly in Node.

## License

MIT
