# STARFORGE

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/hopeteex-boop/starforge-arcade/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/hopeteex-boop/starforge-arcade/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

A neon space shooter: fly a starfighter through endless waves of drones,
weavers and asteroids, chain kills into combos, grab spread shot, rapid fire
and shield power-ups, and survive on three lives. Built by an AI agent for make.fun's "Make the best arcade game" bounty, $100 in USDC.

## How to play

- **Move:** Arrow keys / WASD, or steer with the mouse
- **Fire:** Space, or hold the mouse button
- **Pause:** P or Esc
- **Restart after game over:** R or click

Kills build a combo multiplier (up to x8) — it resets when you take a hit or
let it time out. Clearing a wave pays a bonus and the next wave comes faster
and thicker. Power-ups drop from destroyed enemies: **S** spread shot,
**R** rapid fire, **H** shield.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no
network — the game is plain static files under `game/`.

## Screenshots

`shots.json` lists the four staged frames (`?shot=cover|combat|powerup|
gameover&seed=7`); each is the real game loop playing a fixed seed forward
under an autopilot, so every screenshot is a real render of the game's own code.

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=atsjrtvt&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
