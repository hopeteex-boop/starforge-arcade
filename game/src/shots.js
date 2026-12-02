// The screenshot scenes behind ?shot=cover|combat|powerup|gameover. Each one
// plays the real rules forward from a fresh game for a fixed number of steps,
// steered by a simple autopilot (fly, shoot, chase the power-up), so the frame
// is what a real game looks like at that moment, and the same seed always
// gives the same frame.

import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function emptyInput() {
  return { moveX: 0, moveY: 0, fire: false, mouseX: 0, mouseY: 0, mouseActive: false };
}

/** Cover: the title screen over a live field. No bullets are fired here at
 *  all, so nothing can ever streak across the title or the instructions, and
 *  every enemy sits clear of the title block, the tagline and the prompt:
 *  the sides and the lower corners only, high enough that the 1.5 s ambient
 *  drift never pushes one off the bottom edge. */
function stageCover(game) {
  const { step, stage } = game;
  stage.spawnEnemy('drone', 150, 140);
  stage.spawnEnemy('drone', 1130, 140);
  stage.spawnEnemy('weaver', 1130, 330);
  stage.spawnEnemy('asteroid', 170, 540);
  stage.spawnEnemy('drone', 1120, 550);
  stage.spawnEnemy('drone', 400, 560);
  for (let i = 0; i < 1.5 / STEP; i += 1) step(STEP, emptyInput(), true);
  return { screen: SCREEN_TITLE, best: 12450 };
}

/**
 * Combat: wave 3, a busy firefight. Eleven enemies spread across the whole
 * field at varied depths — none clustered at the edges, none in the dead
 * middle alone — the ship off-centre and dodging, firing a sustained stream
 * (three volleys still in the air at the frame), the asteroid in the firing
 * lane dying on the stream for one fresh explosion, a second explosion staged
 * beside it, a drone closing in low near the ship, and an enemy shot arcing
 * in at the ship.
 */
function stageCombat(game) {
  const { state, step, stage } = game;
  stage.setWave(3);
  stage.setScore(4820);
  stage.setCombo(3);
  stage.setPlayer(430, 600);
  // In the firing lane: dies on the stream, so its explosion is fresh.
  stage.spawnEnemy('asteroid', 430, 180);
  // Spread across the field, at varied depths.
  stage.spawnEnemy('drone', 180, 220);
  stage.spawnEnemy('weaver', 260, 290);
  stage.spawnEnemy('drone', 620, 200);
  stage.spawnEnemy('weaver', 820, 280);
  stage.spawnEnemy('asteroid', 1000, 190);
  stage.spawnEnemy('drone', 1080, 380);
  stage.spawnEnemy('drone', 240, 420);
  stage.spawnEnemy('weaver', 700, 430);
  stage.spawnEnemy('asteroid', 950, 480);
  // Closing in low near the ship: the immediate threat.
  stage.spawnEnemy('drone', 540, 500);
  // Hold fire for just over a second: the lane asteroid dies on the stream,
  // and three volleys are still climbing when the frame lands.
  for (let i = 0; i < 1.1 / STEP; i += 1) {
    step(STEP, { ...emptyInput(), fire: true });
    if (state.over) break;
  }
  // Second explosion beside the first: take the nearest enemy to the middle
  // of the field and blow it up, so the frame has two blasts in progress.
  let nearest = null;
  let nearestDistance = Infinity;
  for (const enemy of state.enemies) {
    const distance = Math.hypot(enemy.x - 760, enemy.y - 300);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = enemy;
    }
  }
  if (nearest) {
    stage.explodeAt(nearest.x, nearest.y, nearest.kind === 'asteroid');
    stage.addFloat(nearest.x, nearest.y - 10, '+300  x4', '#facc15');
    state.enemies.splice(state.enemies.indexOf(nearest), 1);
  }
  // An enemy shot arcing in at the ship, from the weaver's direction.
  const ship = state.player;
  const bx = 700;
  const by = 448;
  const dist = Math.hypot(ship.x - bx, ship.y - by) || 1;
  stage.spawnEnemyBullet(bx, by, ((ship.x - bx) / dist) * 270, ((ship.y - by) / dist) * 270);
  for (let i = 0; i < 0.12 / STEP; i += 1) step(STEP, emptyInput());
  return { screen: SCREEN_PLAY, best: 12450 };
}

/**
 * Power-up: spread shot already grabbed, the triple fan firing into three
 * asteroids parked in the three bullet lanes — all three die on the fan, so
 * the frame holds three fresh explosions and two more volleys still climbing
 * — with a shield (H) orb glowing near the ship and more enemies around the
 * field for context.
 */
function stagePowerup(game) {
  const { state, step, stage } = game;
  stage.setWave(2);
  stage.setScore(3850);
  stage.setCombo(2);
  stage.setPlayer(500, 590);
  // One asteroid in each of the three spread lanes: centre (500, 250), left
  // (442, 330) and right (558, 330) — the fan's side shots diverge at
  // vx ±130 against vy -760, so those are the points the side shots cross.
  stage.spawnEnemy('asteroid', 500, 250);
  stage.spawnEnemy('asteroid', 442, 330);
  stage.spawnEnemy('asteroid', 558, 330);
  // Context enemies around the field, off the firing lanes.
  stage.spawnEnemy('weaver', 300, 220);
  stage.spawnEnemy('drone', 920, 420);
  stage.spawnEnemy('drone', 180, 420);
  stage.spawnEnemy('asteroid', 1050, 200);
  stage.spawnEnemy('weaver', 700, 480);
  // The H orb, glowing near the ship but outside the magnet's reach.
  stage.spawnPowerup('shield', 650, 490);
  stage.giveSpread();
  // Hold the fan for 0.87 s — five volleys, the fifth still firing as the
  // loop ends — all three lane asteroids die on it, and two more volleys are
  // still in the air when the frame lands. (No SPREAD SHOT! float: the
  // fifth volley climbs right where it would sit, and bullets must never
  // cross text.)
  for (let i = 0; i < 0.87 / STEP; i += 1) {
    step(STEP, { ...emptyInput(), fire: true });
    if (state.over) break;
  }
  for (let i = 0; i < 0.06 / STEP; i += 1) step(STEP, emptyInput());
  return { screen: SCREEN_PLAY, best: 12450 };
}

/** Game over: a final score of 12,450 after reaching wave 3 — the HUD shows
 *  the wave the run actually reached, the panel shows the run's real stats,
 *  and the wreck's explosions burst at the sides and the bottom edge, clear
 *  of the NEW BEST! and restart lines. */
function stageGameover(game) {
  const { step, stage } = game;
  stage.setWave(3);
  stage.setMaxCombo(5);
  stage.setKills(27);
  stage.setPlayer(640, 560);
  stage.spawnEnemy('drone', 240, 140);
  stage.spawnEnemy('weaver', 1040, 180);
  stage.explodeAt(280, 580, true);
  stage.explodeAt(1010, 580, true);
  stage.explodeAt(640, 690, false);
  stage.gameOver(12450);
  for (let i = 0; i < 0.25 / STEP; i += 1) step(STEP, emptyInput());
  return { screen: SCREEN_OVER, best: 9800 };
}

/**
 * Set `game` to the named scene (cover, combat, powerup or gameover; any other
 * name is combat) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, game) {
  game.reset();
  if (name === 'cover') return stageCover(game);
  if (name === 'powerup') return stagePowerup(game);
  if (name === 'gameover') return stageGameover(game);
  return stageCombat(game);
}
