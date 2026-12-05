# best-space-exploration-game-20261204

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Sakura95-dot/best-space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Sakura95-dot/best-space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Astra Survey — Chart the Veridian Reach.** A space exploration game
entered in make.fun's [“Make the best space exploration game”](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
bounty.

## The game

Pilot the survey ship **SS Wayfarer** through the Veridian Reach. Chart all
**10 sites** — Aurelia, Thalassa, Vireo, Kestrel, Pyra, Nocturne, Halcyon, the
Shattered Belt, the Whisper Signal and Cinder Hollow (added in the round-2
revision: a scorched crater world banking Helium-3) — before the 7-minute survey window
closes. Scan a site up close to bank its resource (Titanium, Water Ice,
Helium-3, Bio Samples, Xenocrystals, Data Cores) for credits. Fuel burns while
you thrust; dock at Meridian Station to refuel and repair. Hard impacts dent
the hull. Salvage drifting in open space comes in two kinds: gold fuel pods
(fuel and credits) and green hull patch kits that bolt fresh plating over the
dents — a damaged surveyor can patch up between dockings. A survey log
(bottom-left) records every discovery.

Original art, names and music: everything is drawn in code on a canvas, and
the blips are synthesized with WebAudio. No copied game, no external assets.

## Run it

```sh
node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and the decoded
screenshots to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes
`/output/dossier.json`. To play locally:

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Open http://localhost:8080 in desktop Chrome. No build step, no network
requests — every file the page loads is under `game/`.

## Controls

| Input | Action |
|---|---|
| WASD / arrow keys | Thrust (with drift) |
| E or Space (hold) | Scan the nearest site in range |
| Mouse click on a planet | Set it as the nav target (dashed line) |
| Mouse click on empty space | Clear the nav target |
| P / Esc | Pause / resume |
| M | Mute / unmute |
| Space / click | Launch, or fly again after the mission ends |

## Files

- `main.ts` — the hand-in program (Node 22, stdlib only): copies `game/` and
  `screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes
  `/output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.
- `vendor/makefun-game.ts` — the kit's library, unchanged.
- `game/index.html` + `game/src/*.js` — the game, vanilla JS + canvas, ES
  modules, dependency-free:
  - `config.js` — tunables and the ten bodies of the Reach
  - `random.js` — seeded RNG (`?seed=N` reproduces a sky)
  - `world.js` — physics, scanning, salvage, collisions, clock, log
  - `input.js` — keyboard + mouse
  - `render.js` — starfield, planets, ship, HUD, log, screens
  - `audio.js` — synthesized sound effects (WebAudio, no files)
  - `shots.js` — staged scenes for screenshots
  - `main.js` — boot and the fixed-step loop
- `screenshots/` — 4 real renders of the game's own code in headless Chromium
  (1280×720 JPEG): `1-title.jpg` (cover), `2-flight.jpg`, `3-scan.jpg`,
  `4-complete.jpg`, staged with `?shot=start|flight|scan|complete&seed=7`
  (see `shots.json`). **In this repository they are stored as base64 text
  files** (`screenshots/<name>.jpg.b64`), because the submission snapshot
  carries text files only; `main.ts` decodes them back to the exact JPEG
  bytes when it copies them to the output, so the handed-in screenshots
  are byte-for-byte the original captures.
- `serve.ts` — a tiny static server for local play-testing.
- `LICENSE` — MIT.

## Verification done locally

- `MAKEFUN_OUTPUT_DIR=out node main.ts` exits 0 and writes `dossier.json`;
  running it twice produces byte-identical output, and the decoded
  screenshots match the original captures byte for byte.
- Headless Chromium play-test (Playwright): page boots with no console errors
  and no failed requests; every request was to localhost only. Thrust moved
  the ship ~305 px and burned fuel 100 → 96.2. Holding E next to Aurelia
  completed a scan: 1 discovery, +126 cr, 42 Titanium in cargo, and the survey
  log updated. Clicking Halcyon set it as the nav target. P paused and resumed.
- Screenshots were taken from the running game and inspected visually; all
  four show the ship, planets, resource figures (fuel/hull/credits), the
  mission timer and the survey log.
- `game/` is 44,488 bytes (9 files); screenshots total 197,800 bytes, each
  under the 256 KiB cap; no network references in `game/`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
