// STARFORGE — everything painted: the starfield, the ships, the shots, the
// explosions, the HUD and the four screens. The HUD is drawn last, over a
// solid panel, so no sprite or blast ever sits on top of its text.

import { ENEMIES, FONT, FONT_BODY, HUD_HEIGHT, PALETTE, PLAYER, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** A craggy asteroid outline, drawn once per asteroid from its own seed. */
function asteroidPath(ctx, radius, seed) {
  ctx.beginPath();
  const points = 9;
  for (let i = 0; i <= points; i += 1) {
    const angle = (i / points) * Math.PI * 2;
    const wobble = 0.78 + 0.22 * Math.abs(Math.sin(seed * 7.3 + i * 2.1));
    const r = radius * wobble;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) * (VIEW.width / rect.width),
      y: (clientY - rect.top) * (VIEW.height / rect.height),
    };
  }

  function drawBackground(state, now) {
    const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    gradient.addColorStop(0, PALETTE.spaceDeep);
    gradient.addColorStop(1, PALETTE.space);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    // Three soft nebulae, fixed in the sky so the field reads the same every frame.
    const nebulae = [
      { x: 240, y: 190, r: 300, color: PALETTE.nebulaViolet },
      { x: 1050, y: 130, r: 260, color: PALETTE.nebulaTeal },
      { x: 820, y: 560, r: 320, color: PALETTE.nebulaRose },
      { x: 620, y: 420, r: 220, color: 'rgba(56, 189, 248, 0.08)' },
    ];
    for (const nebula of nebulae) {
      const glow = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
      glow.addColorStop(0, nebula.color);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(nebula.x - nebula.r, nebula.y - nebula.r, nebula.r * 2, nebula.r * 2);
    }

    // Distant layer first: tiny dim stars, slow and steady, for depth.
    for (const star of state.farStars) {
      ctx.globalAlpha = 0.45 + 0.2 * Math.sin(now * 1.2 + star.phase);
      ctx.fillStyle = '#5d6f92';
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }
    for (const star of state.stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(now * 2 + star.phase);
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = star.size > 2 ? PALETTE.star : PALETTE.starDim;
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawPlayerShip(x, y, now, shield, invuln) {
    if (invuln > 0 && Math.floor(now * 12) % 2 === 0) return; // blink while invulnerable
    const flame = 10 + Math.sin(now * 40) * 4;
    ctx.save();
    ctx.translate(x, y);
    // Engine trail: a soft fading plume behind the flame, so the ship reads as moving.
    const trail = ctx.createLinearGradient(0, 26, 0, 26 + flame + 58);
    trail.addColorStop(0, 'rgba(251, 146, 60, 0.55)');
    trail.addColorStop(0.5, 'rgba(34, 211, 238, 0.22)');
    trail.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = trail;
    ctx.beginPath();
    ctx.moveTo(-8, 26);
    ctx.lineTo(0, 26 + flame + 58);
    ctx.lineTo(8, 26);
    ctx.closePath();
    ctx.fill();
    // Engine flame.
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(-9, 26);
    ctx.lineTo(0, 26 + flame + 12);
    ctx.lineTo(9, 26);
    ctx.closePath();
    ctx.fill();
    // Hull: a swept arrowhead with a bright cyan edge, big enough to read at a glance.
    ctx.shadowColor = PALETTE.playerGlow;
    ctx.shadowBlur = 22;
    ctx.fillStyle = PALETTE.playerHull;
    ctx.strokeStyle = '#ecfeff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.lineTo(14, 6);
    ctx.lineTo(33, 26);
    ctx.lineTo(12, 20);
    ctx.lineTo(0, 14);
    ctx.lineTo(-12, 20);
    ctx.lineTo(-33, 26);
    ctx.lineTo(-14, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    // Cockpit and gold stripe.
    ctx.fillStyle = PALETTE.playerHullDark;
    ctx.beginPath();
    ctx.ellipse(0, -8, 7, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.playerAccent;
    ctx.fillRect(-2, 8, 4, 10);
    ctx.restore();

    if (shield) {
      ctx.save();
      ctx.strokeStyle = PALETTE.shield;
      ctx.globalAlpha = 0.75 + 0.25 * Math.sin(now * 6);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 46, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawEnemy(enemy, now) {
    const def = ENEMIES[enemy.kind];
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.shadowColor = def.glow;
    ctx.shadowBlur = 18;
    ctx.fillStyle = enemy.hitFlash > 0 ? '#ffffff' : def.color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    if (enemy.kind === 'drone') {
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
        const px = Math.cos(angle) * enemy.radius;
        const py = Math.sin(angle) * enemy.radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#1a0505';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff2e63';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (enemy.kind === 'weaver') {
      ctx.rotate(Math.sin(now * 2 + enemy.phase) * 0.25);
      ctx.beginPath();
      ctx.moveTo(0, -enemy.radius - 6);
      ctx.lineTo(enemy.radius, 0);
      ctx.lineTo(0, enemy.radius + 6);
      ctx.lineTo(-enemy.radius, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#2b0218';
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(9, 0);
      ctx.lineTo(0, 12);
      ctx.lineTo(-9, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.rotate(enemy.rot);
      asteroidPath(ctx, enemy.radius, enemy.phase);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      asteroidPath(ctx, enemy.radius * 0.55, enemy.phase + 3);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBullets(state) {
    ctx.save();
    ctx.shadowColor = PALETTE.bullet;
    ctx.shadowBlur = 16;
    for (const bullet of state.bullets) {
      // Wide soft glow pass, then a long luminous core trail: the shot reads
      // as a streak even at thumbnail size.
      const tx = bullet.x - bullet.vx * 0.055;
      const ty = bullet.y - bullet.vy * 0.055;
      ctx.strokeStyle = 'rgba(165, 243, 252, 0.35)';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(bullet.x, bullet.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.bulletCore;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(bullet.x, bullet.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    }
    ctx.shadowColor = PALETTE.enemyBullet;
    for (const bullet of state.enemyBullets) {
      ctx.fillStyle = PALETTE.enemyBullet;
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPowerups(state, now) {
    const colors = { spread: '#f472b6', rapid: '#a3e635', shield: '#38bdf8' };
    const letters = { spread: 'S', rapid: 'R', shield: 'H' };
    for (const powerup of state.powerups) {
      const bob = Math.sin(powerup.bob * 4) * 3;
      const y = powerup.y + bob;
      ctx.save();
      ctx.shadowColor = colors[powerup.kind];
      ctx.shadowBlur = 20;
      ctx.fillStyle = colors[powerup.kind];
      ctx.beginPath();
      ctx.arc(powerup.x, y, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#0b1020';
      ctx.beginPath();
      ctx.arc(powerup.x, y, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 20px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(letters[powerup.kind], powerup.x, y + 1);
      ctx.restore();
    }
    void now;
  }

  function drawFx(state) {
    for (const p of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      if (p.ring) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size + (1 - p.life / p.maxLife) * 110, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.save();
    ctx.font = `900 22px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of state.floats) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life / 0.5));
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.restore();
  }

  /** A small ship icon for the lives counter, drawn at (x, y), pointing up. */
  function drawLifeIcon(x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = PALETTE.playerHull;
    ctx.strokeStyle = '#ecfeff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(7, 3);
    ctx.lineTo(16, 12);
    ctx.lineTo(6, 9);
    ctx.lineTo(0, 6);
    ctx.lineTo(-6, 9);
    ctx.lineTo(-16, 12);
    ctx.lineTo(-7, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawHud(state) {
    // Solid panel across the top: the HUD never competes with sprites behind it.
    ctx.save();
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.fillRect(0, 0, VIEW.width, HUD_HEIGHT);
    ctx.strokeStyle = PALETTE.hudEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, HUD_HEIGHT);
    ctx.lineTo(VIEW.width, HUD_HEIGHT);
    ctx.stroke();

    // Lives, top left: ship icons, one per life.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 20px ${FONT}`;
    ctx.fillText('LIVES', 28, 28);
    for (let i = 0; i < 3; i += 1) {
      const x = 118 + i * 34;
      if (i < state.lives) drawLifeIcon(x, 62, 0.85);
      else {
        ctx.save();
        ctx.globalAlpha = 0.25;
        drawLifeIcon(x, 62, 0.85);
        ctx.restore();
      }
    }

    // Score, top centre, the biggest text on the screen. The combo sits on its
    // own line below the number, clear of both the number and the divider.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = `900 18px ${FONT}`;
    ctx.fillText('SCORE', VIEW.width / 2, 22);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 40px ${FONT}`;
    ctx.fillText(String(state.score).padStart(6, '0'), VIEW.width / 2, 52);
    if (state.combo > 1) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `900 18px ${FONT}`;
      ctx.fillText(`COMBO x${state.combo}`, VIEW.width / 2, 88);
    }

    // Wave, top right.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = `900 18px ${FONT}`;
    ctx.fillText('WAVE', VIEW.width - 28, 22);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 40px ${FONT}`;
    ctx.fillText(String(state.wave), VIEW.width - 28, 52);

    // Active power-ups, as big labelled pills under the lives.
    const player = state.player;
    const active = [];
    if (state.time < player.spreadUntil) active.push({ label: 'SPREAD', color: '#f472b6' });
    if (state.time < player.rapidUntil) active.push({ label: 'RAPID', color: '#a3e635' });
    if (player.shield) active.push({ label: 'SHIELD', color: '#38bdf8' });
    if (active.length > 0) {
      ctx.textAlign = 'left';
      ctx.font = `900 20px ${FONT}`;
      let pillX = 228;
      for (const item of active) {
        const w = ctx.measureText(item.label).width + 24;
        ctx.save();
        ctx.fillStyle = 'rgba(2, 6, 18, 0.65)';
        ctx.strokeStyle = item.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(pillX, 48, w, 30, 15);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = item.color;
        ctx.fillText(item.label, pillX + 12, 63);
        pillX += w + 10;
      }
    }
    ctx.restore();
  }

  function drawTitle(state, best, now) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Title, huge and bright, with a dark halo so it reads over the starfield.
    ctx.font = `900 110px ${FONT}`;
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 42;
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(2, 6, 18, 0.9)';
    ctx.strokeText('STARFORGE', VIEW.width / 2, 218);
    ctx.fillStyle = '#e0faff';
    ctx.fillText('STARFORGE', VIEW.width / 2, 218);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `900 30px ${FONT}`;
    ctx.fillText('FORGE YOUR WAY THROUGH THE SWARM', VIEW.width / 2, 292);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 24px ${FONT_BODY}`;
    ctx.fillText('Arrows / WASD to fly  •  Mouse to steer  •  Space to fire', VIEW.width / 2, 348);
    ctx.fillText('Blast the swarm. Chain kills for combos. Grab power-ups. Survive.', VIEW.width / 2, 384);
    const pulse = 0.92 + 0.08 * Math.sin(now * 3);
    ctx.globalAlpha = pulse;
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 20;
    ctx.fillStyle = '#e0faff';
    ctx.font = `900 32px ${FONT}`;
    ctx.fillText('PRESS SPACE OR CLICK TO LAUNCH', VIEW.width / 2, 452);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    if (best > 0) {
      ctx.fillStyle = PALETTE.textDim;
      ctx.font = `900 20px ${FONT}`;
      ctx.fillText(`BEST  ${String(best).padStart(6, '0')}`, VIEW.width / 2, 508);
    }
    ctx.restore();
  }

  function drawPaused() {
    ctx.save();
    ctx.fillStyle = 'rgba(3, 5, 14, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 64px ${FONT}`;
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 20);
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = `400 24px ${FONT_BODY}`;
    ctx.fillText('Press P or Esc to keep flying', VIEW.width / 2, VIEW.height / 2 + 40);
    ctx.restore();
  }

  function drawOver(state, best) {
    ctx.save();
    ctx.fillStyle = 'rgba(3, 5, 14, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ff5a5a';
    ctx.font = `900 96px ${FONT}`;
    ctx.shadowColor = '#ff2e63';
    ctx.shadowBlur = 36;
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(2, 6, 18, 0.9)';
    ctx.strokeText('GAME OVER', VIEW.width / 2, 220);
    ctx.fillText('GAME OVER', VIEW.width / 2, 220);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = `900 26px ${FONT}`;
    ctx.fillText('FINAL SCORE', VIEW.width / 2, 330);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 84px ${FONT}`;
    ctx.fillText(String(state.score).padStart(6, '0'), VIEW.width / 2, 410);
    if (state.score >= best && state.score > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `900 28px ${FONT}`;
      ctx.fillText('NEW BEST!', VIEW.width / 2, 478);
    } else if (best > 0) {
      ctx.fillStyle = PALETTE.textDim;
      ctx.font = `900 22px ${FONT}`;
      ctx.fillText(`BEST  ${String(best).padStart(6, '0')}`, VIEW.width / 2, 478);
    }
    // Run stats, all numbers the game itself tracked this run.
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = `900 22px ${FONT}`;
    ctx.fillText(
      `WAVE ${state.wave}  •  MAX COMBO x${state.maxCombo}  •  ${state.kills} DESTROYED`,
      VIEW.width / 2, 524,
    );
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 28px ${FONT}`;
    ctx.fillText('PRESS R OR CLICK TO FLY AGAIN', VIEW.width / 2, 580);
    ctx.restore();
  }

  function drawWorld(state, screen, now) {
    ctx.save();
    if (state.shake > 0) {
      const mag = state.shake * 22;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }
    drawBackground(state, now);
    drawBullets(state);
    for (const enemy of state.enemies) drawEnemy(enemy, now);
    drawPowerups(state, now);
    if (state.player.alive && screen !== SCREEN_TITLE) {
      drawPlayerShip(state.player.x, state.player.y, now, state.player.shield, state.player.invuln);
    }
    if (screen === SCREEN_TITLE) {
      // The title's hero ship, parked centre-frame below the title.
      drawPlayerShip(VIEW.width / 2, 600, now, false, 0);
    }
    drawFx(state);
    ctx.restore();
  }

  function draw(state, screen, best, now) {
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    drawWorld(state, screen, now);
    // The HUD stays up on the title screen too (attract mode): the cover then
    // shows the whole game at a glance — title, score, lives and wave.
    if (screen === SCREEN_TITLE) {
      drawHud(state);
      drawTitle(state, best, now);
    } else drawHud(state);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) drawOver(state, best);
    if (screen === SCREEN_PLAY && state.waveState === 'banner') {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `900 54px ${FONT}`;
      ctx.shadowColor = '#000000';
      ctx.shadowBlur = 18;
      ctx.fillText(`WAVE ${state.wave} CLEAR!`, VIEW.width / 2, VIEW.height / 2 - 90);
      ctx.font = `900 26px ${FONT}`;
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(`WAVE ${state.wave + 1} INCOMING`, VIEW.width / 2, VIEW.height / 2 - 30);
      ctx.restore();
    }
  }

  return { draw, toLogical };
}
