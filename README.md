# makefun-starspore

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/xsrazy/makefun-starspore/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/xsrazy/makefun-starspore/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

STARSPORE is a complete, original arcade game that plays offline in a desktop browser from its own files. You pilot a tiny living spore-ship through a neon garden nebula: drift with WASD or arrow keys, aim with the mouse, hold click to fire seeds, and dash with Space — dashing through a thorn destroys it and pays double. Chain kills to grow a combo multiplier, collect spore clusters, shields, rapid fire and rare extra lives, and survive escalating waves of thorn enemies — drifters, lunging darters, thorn-spitting spinners, splitters that burst into two, and the Thornmother boss every fifth wave. Score at the top, lives in the corner, wave number beside them, and a game over that shows the final score. All art is drawn in code and all sound is synthesised live with WebAudio; the game loads nothing over the network.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 and play. Or open `game/index.html` from any static file server — the game is plain static files under `game/` with no build step.

## How it is built

- `game/index.html` — the page: one canvas, one module script, nothing else.
- `game/src/main.js` — state machine (title, play, pause, game over), fixed-step loop, collisions and scoring.
- `game/src/config.js` — every tuning number and the palette.
- `game/src/random.js` — seeded RNG for deterministic staged screenshots.
- `game/src/input.js` — keyboard, mouse and touch.
- `game/src/audio.js` — WebAudio synth: shots, pops, horns, and a bass groove.
- `game/src/entities.js` — player, shots, thorn enemies, pickups, particles.
- `game/src/waves.js` — the wave director: composition, pacing, boss waves.
- `game/src/render.js` — all canvas drawing: nebula, sprites, HUD and screens.
- `game/src/shots.js` — `?shot=start|play|surge|end` staging for the screenshots.
- `main.ts` — the make.fun entrypoint: copies `game/` and `screenshots/` to `/output` and writes the dossier.
- `screenshots/` — four real renders of the game in a desktop browser.

---

<sub>Entered on [make.fun](https://make.fun/?ref=vt8phga2&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
