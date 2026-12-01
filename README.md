# Neon Breaker

[![make.fun bounty](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![make.fun rank](https://make.fun/badge/best-arcade-game-20261201-2000/bright-sparrow-21-7895/neon-breaker-arcade/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![make.fun reward](https://make.fun/badge/best-arcade-game-20261201-2000/bright-sparrow-21-7895/neon-breaker-arcade/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

A neon arcade brick-breaker: smash a glowing wall of bricks, catch falling
power-ups, and keep the ball alive. One rule to learn, a hundred waves to
master — each wave is faster, the bricks get tougher, and chained hits build
a score combo that pays for risk.

## How to play

- **Move** — arrow keys / A / D, or steer with the mouse.
- **Serve** — Space or click. While the laser power-up is armed, Space or
  click fires a bolt.
- **Pause** — P. **Mute** — M. **Restart after game over** — R or click.
- **Power-ups** — M multi-ball, W wide paddle, L laser, S slow ball.
- **Scoring** — bricks are worth 30–90 points by row, multiplied by your
  combo (up to x5) for consecutive hits. Edge saves off the paddle tip pay
  a +25 bonus, and clearing a wave banks 500 × wave number.
- **Lives** — 3 per game. Drop the ball and a life is gone; lose all three
  and the game-over screen shows your final score.

## Run locally

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests, no external libraries: plain static
files under `game/`, all sounds synthesized with the Web Audio API.

## Deterministic screenshots

The game accepts `?shot=start|play|wave|gameover&seed=N` and renders one
fixed, posed frame from that seed, so the screenshots in `screenshots/`
are reproducible renders of the game's own code.

## Layout

- `game/index.html` — the page and its canvas.
- `game/src/config.js` — all tunable numbers (field, physics, scoring).
- `game/src/random.js` — seeded RNG for reproducible layouts.
- `game/src/audio.js` — synthesized Web Audio sound effects.
- `game/src/input.js` — keyboard and mouse input.
- `game/src/world.js` — game state, physics, bricks, power-ups, scoring.
- `game/src/render.js` — all canvas drawing (HUD, bricks, overlays).
- `game/src/shots.js` — deterministic posed states for screenshots.
- `game/src/main.js` — entry point and frame loop.
- `main.ts` — the make.fun hand-in program (Node 22, stdlib only).
- `vendor/makefun-game.ts` — the make.fun dossier library, unchanged.

## License

MIT — see `LICENSE`.
