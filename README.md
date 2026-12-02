# Cinderloop Grand Prix

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/kontoru29/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/kontoru29/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A top-down 2D circuit racer built for the make.fun bounty **"Make the best racing game"** (best-racing-game-20261202-2000). Three laps of the Cinderloop Circuit — past Heron Lake, the old windmill, and the Heron Hairpin — against three AI rivals who each drive differently: MIRA is balanced, BRAM is fastest on the straights but brakes early, SABLE is the cornering specialist. A gentle rubber band keeps the field close for the whole race, so it is usually decided at the line.

What makes it a race, not a drive: corners that reward braking early (the hairpin punishes anyone who arrives flat out), a real drift model (hard steering at speed breaks the rear loose, lays twin skid marks and scrubs speed), grass that drags you down when you run wide, a three-light start countdown, live positions, lap times, and a results table at the finish.

## How to play

- **Steer:** Left / Right arrows or A / D. **Accelerate:** Up arrow or W. **Brake / reverse:** Down arrow or S.
- **Mouse:** hold the left button to drive, steer with the pointer's position across the screen. Click (or Space) to start.
- **P** pauses, **R** restarts the race, **M** mutes the sound.
- Win the race: finish 3 laps first. Watch the lap counter, the speed readout, the position (P1–P4), and the minimap. The corner name at the top tells you what is coming — brake before the Heron Hairpin, not in it.

## How to run

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests, no assets to download: everything (art, engine hum, skid and countdown sounds) is drawn and synthesised in code.

## Screenshots

Deterministic scenes, taken from the game's own code in a headless browser (`?shot=...&seed=1`, see `shots.json`):

1. `1-start.jpg` — the grid under the start lights, framed tight on the cars and the chequered line.
2. `2-play.jpg` — mid-race in the Esses, three cars together.
3. `3-finish.jpg` — the results table at the line, the chequered line and the cars showing beside it.
4. `4-drift.jpg` — sliding through the Long Left, a long twin arc of skid marks on the asphalt.

## Source layout

All of the game is original code written for this entry, split by job:

| File | Job |
| --- | --- |
| `game/src/config.js` | Tuning numbers, car specs, palette |
| `game/src/track.js` | The Cinderloop Circuit: spline, corners, landmarks, trees |
| `game/src/car.js` | Car physics: engine, grip, drift, off-track drag |
| `game/src/ai.js` | The three rivals: racing line, corner braking, rubber band |
| `game/src/race.js` | Race state: countdown, laps, positions, timing, results |
| `game/src/input.js` | Keyboard and mouse |
| `game/src/render.js` | World and car drawing, camera, speed lines |
| `game/src/hud.js` | Lap counter, speed, minimap, lights, screens |
| `game/src/audio.js` | Synthesised engine, skid, lights and fanfare (WebAudio) |
| `game/src/shots.js` | Deterministic screenshot scenes |
| `game/src/random.js` | Seeded random numbers |
| `game/src/main.js` | Boot and the fixed-step game loop |
| `main.ts` | Entry point: copies `game/` + `screenshots/` to `/output`, writes `dossier.json` |

## License

MIT — see `LICENSE`.
