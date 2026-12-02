// STARFORGE — the game itself: waves of enemies, shooting, combos, power-ups,
// three lives, game over. The simulation runs in fixed 1/60 s steps and takes a
// plain input object, so the same code drives live play and the staged
// screenshot scenes in shots.js. Nothing here touches the DOM or the canvas.

import {
  COMBO, ENEMIES, HUD_HEIGHT, PLAYER, POWERUPS, SCORE, STEP, VIEW, WAVES,
} from './config.js';

function makeStars(rng) {
  const stars = [];
  for (let i = 0; i < 120; i += 1) {
    stars.push({
      x: rng.range(0, VIEW.width),
      y: rng.range(0, VIEW.height),
      size: rng.range(0.8, 2.6),
      speed: rng.range(10, 42),
      phase: rng.range(0, Math.PI * 2),
    });
  }
  return stars;
}

/** A second, distant layer: tiny dim stars that drift slowly, for depth. */
function makeFarStars(rng) {
  const stars = [];
  for (let i = 0; i < 90; i += 1) {
    stars.push({
      x: rng.range(0, VIEW.width),
      y: rng.range(0, VIEW.height),
      size: rng.range(0.6, 1.2),
      speed: rng.range(4, 12),
      phase: rng.range(0, Math.PI * 2),
    });
  }
  return stars;
}

function freshState(rng) {
  return {
    rng,
    time: 0,
    score: 0,
    combo: 0,
    comboTimer: 0,
    lives: 3,
    wave: 1,
    waveSpawned: 0,
    waveTotal: waveSize(1),
    spawnTimer: 0.8,
    waveState: 'fighting',
    bannerTimer: 0,
    player: {
      x: VIEW.width / 2, y: VIEW.height - 110,
      fireCooldown: 0, invuln: 0,
      spreadUntil: 0, rapidUntil: 0, shield: false,
      alive: true,
    },
    bullets: [],
    enemyBullets: [],
    enemies: [],
    particles: [],
    floats: [],
    powerups: [],
    stars: makeStars(rng),
    farStars: makeFarStars(rng),
    over: false,
    shake: 0,
    kills: 0,
    maxCombo: 0,
    shotsFired: 0,
  };
}

function waveSize(wave) {
  return Math.min(WAVES.base + WAVES.perWave * (wave - 1), WAVES.cap);
}

function spawnInterval(wave) {
  return Math.max(WAVES.spawnStart - WAVES.spawnStep * (wave - 1), WAVES.spawnFloor);
}

/** Which enemy kind a wave spawns: drones first, asteroids from wave 2, weavers from wave 3. */
function pickKind(rng, wave) {
  const roll = rng.next();
  if (wave < 2) return 'drone';
  if (wave < 3) return roll < 0.7 ? 'drone' : 'asteroid';
  if (roll < 0.5) return 'drone';
  if (roll < 0.78) return 'weaver';
  return 'asteroid';
}

function makeEnemy(rng, kind, x, y) {
  const def = ENEMIES[kind];
  return {
    kind, x, y,
    baseX: x,
    phase: rng.range(0, Math.PI * 2),
    amp: rng.range(50, 110),
    freq: rng.range(1.4, 2.2),
    hp: def.hp,
    radius: def.radius,
    speed: def.speed * rng.range(0.9, 1.15),
    rot: rng.range(0, Math.PI * 2),
    rotSpeed: rng.range(-1.6, 1.6),
    fireTimer: rng.range(1.6, 3.0),
    hitFlash: 0,
  };
}

/** A burst of sparks plus an expanding ring, at (x, y). Big enough to read at
 *  thumbnail size: more sparks, faster and larger, and a bright white core
 *  flash that pops for a tenth of a second. */
function explode(state, x, y, big) {
  const count = big ? 52 : 30;
  const colors = ['#ffd166', '#ff7b54', '#ff2e63', '#a5f3fc', '#ffffff'];
  for (let i = 0; i < count; i += 1) {
    const angle = state.rng.range(0, Math.PI * 2);
    const speed = state.rng.range(60, big ? 520 : 380);
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      life: state.rng.range(0.45, 1.0), maxLife: 1.0,
      size: state.rng.range(2, big ? 8 : 6),
      color: state.rng.pick(colors),
      ring: false,
    });
  }
  // Core flash: a big white-hot disc that fades fast.
  state.particles.push({
    x, y, vx: 0, vy: 0, life: 0.14, maxLife: 0.14,
    size: big ? 34 : 22, color: '#ffffff', ring: false,
  });
  state.particles.push({
    x, y, vx: 0, vy: 0, life: 0.45, maxLife: 0.45,
    size: big ? 26 : 16, color: '#ffffff', ring: true,
  });
}

function addFloat(state, x, y, text, color) {
  state.floats.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
}

export function createGame(rng) {
  const state = freshState(rng);

  function reset() {
    const next = freshState(rng);
    for (const key of Object.keys(next)) state[key] = next[key];
  }

  function fireBullet(x, y, vx, vy) {
    state.bullets.push({ x, y, vx, vy, radius: 5 });
  }

  function playerFire(events) {
    const player = state.player;
    const spread = state.time < player.spreadUntil;
    const noseY = player.y - PLAYER.height / 2 + 6;
    if (spread) {
      fireBullet(player.x - 16, noseY + 8, -130, -PLAYER.bulletSpeed);
      fireBullet(player.x, noseY, 0, -PLAYER.bulletSpeed);
      fireBullet(player.x + 16, noseY + 8, 130, -PLAYER.bulletSpeed);
    } else {
      fireBullet(player.x, noseY, 0, -PLAYER.bulletSpeed);
    }
    state.shotsFired += 1;
    events.push('shoot');
  }

  function killEnemy(enemy, index, events) {
    state.enemies.splice(index, 1);
    state.kills += 1;
    state.combo = Math.min(state.combo + 1, COMBO.max);
    state.maxCombo = Math.max(state.maxCombo, state.combo);
    state.comboTimer = COMBO.window;
    const points = ENEMIES[enemy.kind].score * state.combo;
    state.score += points;
    addFloat(
      state, enemy.x, enemy.y - 10,
      state.combo > 1 ? `+${points}  x${state.combo}` : `+${points}`,
      state.combo > 1 ? '#facc15' : '#e8f1ff',
    );
    explode(state, enemy.x, enemy.y, enemy.kind === 'asteroid');
    events.push('kill');
    if (state.rng.next() < POWERUPS.dropChance) {
      const kind = state.rng.pick(POWERUPS.kinds);
      state.powerups.push({ kind, x: enemy.x, y: enemy.y, vy: POWERUPS.fallSpeed, bob: 0 });
    }
  }

  /** A hit on the player: the shield eats it, or a life goes and the combo resets. */
  function hurtPlayer(events) {
    const player = state.player;
    if (player.invuln > 0 || !player.alive) return;
    if (player.shield) {
      player.shield = false;
      player.invuln = 1.2;
      addFloat(state, player.x, player.y - 50, 'SHIELD DOWN', '#38bdf8');
      events.push('hit');
      return;
    }
    state.lives -= 1;
    state.combo = 0;
    state.comboTimer = 0;
    state.shake = 0.45;
    explode(state, player.x, player.y, true);
    events.push('hit');
    if (state.lives <= 0) {
      player.alive = false;
      state.over = true;
      events.push('over');
    } else {
      player.invuln = PLAYER.invulnerable;
    }
  }

  function applyPowerup(powerup, events) {
    const player = state.player;
    if (powerup.kind === 'spread') player.spreadUntil = state.time + PLAYER.powerTime;
    if (powerup.kind === 'rapid') player.rapidUntil = state.time + PLAYER.powerTime;
    if (powerup.kind === 'shield') player.shield = true;
    state.score += SCORE.powerup;
    const label = { spread: 'SPREAD SHOT!', rapid: 'RAPID FIRE!', shield: 'SHIELD UP!' }[powerup.kind];
    addFloat(state, player.x, player.y - 56, label, '#a3e635');
    events.push('powerup');
  }

  function spawnWaveEnemy() {
    const kind = pickKind(state.rng, state.wave);
    const x = state.rng.range(60, VIEW.width - 60);
    state.enemies.push(makeEnemy(state.rng, kind, x, -50));
    state.waveSpawned += 1;
  }

  function updateEnemies(dt, events) {
    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const enemy = state.enemies[i];
      enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
      if (enemy.kind === 'drone') {
        enemy.y += enemy.speed * dt;
      } else if (enemy.kind === 'weaver') {
        enemy.y += enemy.speed * dt;
        enemy.x = enemy.baseX + Math.sin(state.time * enemy.freq + enemy.phase) * enemy.amp;
        enemy.fireTimer -= dt;
        if (enemy.fireTimer <= 0 && enemy.y > HUD_HEIGHT + 20 && enemy.y < VIEW.height - 160) {
          const dx = state.player.x - enemy.x;
          const dy = state.player.y - enemy.y;
          const dist = Math.hypot(dx, dy) || 1;
          state.enemyBullets.push({
            x: enemy.x, y: enemy.y + 18,
            vx: (dx / dist) * 270, vy: (dy / dist) * 270,
            radius: 6,
          });
          enemy.fireTimer = state.rng.range(2.2, 3.4);
        }
      } else {
        enemy.y += enemy.speed * dt;
        enemy.rot += enemy.rotSpeed * dt;
      }
      if (enemy.y > VIEW.height + 70) state.enemies.splice(i, 1);
    }
  }

  function updateBullets(dt) {
    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const bullet = state.bullets[i];
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      if (bullet.y < -20 || bullet.x < -20 || bullet.x > VIEW.width + 20) state.bullets.splice(i, 1);
    }
    for (let i = state.enemyBullets.length - 1; i >= 0; i -= 1) {
      const bullet = state.enemyBullets[i];
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      if (bullet.y > VIEW.height + 20 || bullet.x < -20 || bullet.x > VIEW.width + 20) {
        state.enemyBullets.splice(i, 1);
      }
    }
  }

  function collide(dt, events) {
    const player = state.player;
    // Player bullets against enemies.
    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const bullet = state.bullets[i];
      let spent = false;
      for (let j = state.enemies.length - 1; j >= 0; j -= 1) {
        const enemy = state.enemies[j];
        const dist = Math.hypot(bullet.x - enemy.x, bullet.y - enemy.y);
        if (dist < bullet.radius + enemy.radius) {
          state.bullets.splice(i, 1);
          spent = true;
          enemy.hp -= 1;
          enemy.hitFlash = 0.12;
          if (enemy.hp <= 0) killEnemy(enemy, j, events);
          break;
        }
      }
      if (spent) continue;
    }
    if (!player.alive || player.invuln > 0) return;
    // Enemy bullets against the player.
    for (let i = state.enemyBullets.length - 1; i >= 0; i -= 1) {
      const bullet = state.enemyBullets[i];
      if (Math.hypot(bullet.x - player.x, bullet.y - player.y) < bullet.radius + PLAYER.radius - 6) {
        state.enemyBullets.splice(i, 1);
        hurtPlayer(events);
        return;
      }
    }
    // Enemies ramming the player.
    for (let j = state.enemies.length - 1; j >= 0; j -= 1) {
      const enemy = state.enemies[j];
      if (Math.hypot(enemy.x - player.x, enemy.y - player.y) < enemy.radius + PLAYER.radius - 8) {
        killEnemy(enemy, j, events);
        hurtPlayer(events);
        return;
      }
    }
    void dt;
  }

  function updatePowerups(dt, events) {
    const player = state.player;
    for (let i = state.powerups.length - 1; i >= 0; i -= 1) {
      const powerup = state.powerups[i];
      powerup.bob += dt;
      powerup.y += powerup.vy * dt;
      const dx = player.x - powerup.x;
      const dy = player.y - powerup.y;
      const dist = Math.hypot(dx, dy);
      if (player.alive && dist < POWERUPS.magnetRange) {
        powerup.x += (dx / dist) * 260 * dt;
        powerup.y += (dy / dist) * 260 * dt;
      }
      if (player.alive && dist < 44) {
        state.powerups.splice(i, 1);
        applyPowerup(powerup, events);
        continue;
      }
      if (powerup.y > VIEW.height + 30) state.powerups.splice(i, 1);
    }
  }

  function updateFx(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floats.length - 1; i >= 0; i -= 1) {
      const f = state.floats[i];
      f.y -= 42 * dt;
      f.life -= dt;
      if (f.life <= 0) state.floats.splice(i, 1);
    }
    for (const star of state.stars) {
      star.y += star.speed * dt;
      if (star.y > VIEW.height + 4) {
        star.y = -4;
        star.x = state.rng.range(0, VIEW.width);
      }
    }
    for (const star of state.farStars) {
      star.y += star.speed * dt;
      if (star.y > VIEW.height + 4) {
        star.y = -4;
        star.x = state.rng.range(0, VIEW.width);
      }
    }
    state.shake = Math.max(0, state.shake - dt);
  }

  /**
   * Advance the game one fixed step. `input` is {moveX, moveY, fire, mouseX,
   * mouseY, mouseActive}. When `ambient` is true the field just drifts — the
   * title screen's living backdrop — with no spawning, firing or collisions.
   * Returns the sound events this step raised.
   */
  function step(dt, input, ambient = false) {
    const events = [];
    state.time += dt;
    updateFx(dt);
    if (ambient) {
      for (const enemy of state.enemies) {
        enemy.y += enemy.speed * 0.45 * dt;
        if (enemy.kind === 'weaver') {
          enemy.x = enemy.baseX + Math.sin(state.time * enemy.freq + enemy.phase) * enemy.amp;
        }
        if (enemy.y > VIEW.height + 70) enemy.y = -50;
      }
      return events;
    }
    if (state.over) return events;

    const player = state.player;
    player.invuln = Math.max(0, player.invuln - dt);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }

    // Movement: keys drive velocity; a recent mouse move steers the ship toward
    // the pointer instead, so both controls feel direct.
    if (input.moveX !== 0 || input.moveY !== 0) {
      player.x += input.moveX * PLAYER.speed * dt;
      player.y += input.moveY * PLAYER.speed * dt;
    } else if (input.mouseActive) {
      const dx = input.mouseX - player.x;
      const dy = input.mouseY - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 4) {
        const pull = Math.min(PLAYER.speed * 1.35 * dt, dist);
        player.x += (dx / dist) * pull;
        player.y += (dy / dist) * pull;
      }
    }
    player.x = Math.max(40, Math.min(VIEW.width - 40, player.x));
    player.y = Math.max(HUD_HEIGHT + 50, Math.min(VIEW.height - 44, player.y));

    player.fireCooldown -= dt;
    if (input.fire && player.alive && player.fireCooldown <= 0) {
      player.fireCooldown = state.time < player.rapidUntil ? PLAYER.rapidCooldown : PLAYER.fireCooldown;
      playerFire(events);
    }

    if (state.waveState === 'fighting') {
      if (state.waveSpawned < state.waveTotal) {
        state.spawnTimer -= dt;
        if (state.spawnTimer <= 0) {
          spawnWaveEnemy();
          state.spawnTimer = spawnInterval(state.wave);
        }
      } else if (state.enemies.length === 0) {
        state.score += SCORE.waveClear * state.wave;
        addFloat(state, VIEW.width / 2, VIEW.height / 2 - 40, `WAVE ${state.wave} CLEAR  +${SCORE.waveClear * state.wave}`, '#facc15');
        state.waveState = 'banner';
        state.bannerTimer = WAVES.bannerSeconds;
        events.push('wave');
      }
    } else {
      state.bannerTimer -= dt;
      if (state.bannerTimer <= 0) {
        state.wave += 1;
        state.waveTotal = waveSize(state.wave);
        state.waveSpawned = 0;
        state.spawnTimer = 0.6;
        state.waveState = 'fighting';
      }
    }

    updateEnemies(dt, events);
    updateBullets(dt);
    collide(dt, events);
    updatePowerups(dt, events);
    return events;
  }

  // Staging helpers for the screenshot scenes: they place the pieces, and the
  // real step() above moves them, so every shot is the game itself playing.
  const stage = {
    setScore(value) { state.score = value; },
    setWave(wave) {
      state.wave = wave;
      state.waveTotal = waveSize(wave);
      state.waveSpawned = state.waveTotal;
      state.spawnTimer = 0;
    },
    setLives(lives) { state.lives = lives; },
    setCombo(combo) {
      state.combo = combo;
      state.comboTimer = COMBO.window;
    },
    setMaxCombo(combo) { state.maxCombo = combo; },
    setKills(kills) { state.kills = kills; },
    spawnEnemyBullet(x, y, vx, vy) {
      state.enemyBullets.push({ x, y, vx, vy, radius: 6 });
    },
    setPlayer(x, y) {
      state.player.x = x;
      state.player.y = y;
    },
    spawnEnemy(kind, x, y) {
      const enemy = makeEnemy(state.rng, kind, x, y);
      state.enemies.push(enemy);
      return enemy;
    },
    spawnPowerup(kind, x, y) {
      state.powerups.push({ kind, x, y, vy: 0, bob: 0 });
    },
    explodeAt(x, y, big = false) { explode(state, x, y, big); },
    addFloat(x, y, text, color) { addFloat(state, x, y, text, color); },
    giveSpread() { state.player.spreadUntil = state.time + PLAYER.powerTime; },
    giveRapid() { state.player.rapidUntil = state.time + PLAYER.powerTime; },
    giveShield() { state.player.shield = true; },
    clearFx() {
      state.particles.length = 0;
      state.floats.length = 0;
      state.bullets.length = 0;
      state.enemyBullets.length = 0;
    },
    clearEnemies() { state.enemies.length = 0; },
    gameOver(score) {
      state.score = score;
      state.lives = 0;
      state.player.alive = false;
      state.over = true;
    },
  };

  return { state, reset, step, stage };
}
