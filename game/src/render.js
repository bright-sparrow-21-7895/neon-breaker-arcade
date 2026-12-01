/**
 * Neon Breaker — canvas renderer.
 *
 * Every pixel on screen comes from this module: the starfield and grid
 * background, the HUD strip (lives in one corner, score at the top, wave
 * in the other corner), the bricks, paddle, balls, capsules, bolts and
 * particles, and the title, pause, wave-clear and game-over overlays.
 * It reads the World and never mutates it.
 */
import { BALL, BRICKS, GAME, LASER, PADDLE, THEME, VIEW } from './config.js';
import { PHASE } from './world.js';

/**
 * Draw a five-pointed star, used for the background field.
 * @param {CanvasRenderingContext2D} ctx - The 2D context.
 * @param {number} x - Centre x.
 * @param {number} y - Centre y.
 * @param {number} radius - Outer radius.
 */
export function drawStar(ctx, x, y, radius) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

/**
 * Draw a heart shape, used for the lives counter in the HUD.
 * @param {CanvasRenderingContext2D} ctx - The 2D context.
 * @param {number} x - Centre x.
 * @param {number} y - Centre y.
 * @param {number} size - Heart height in pixels.
 * @param {string} color - Fill colour.
 */
export function drawHeart(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-9, -3, -6, -11, 0, -5);
  ctx.bezierCurveTo(6, -11, 9, -3, 0, 5);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

/**
 * The renderer: holds the canvas and draws one frame of a World.
 */
export class Renderer {
  /**
   * @param {HTMLCanvasElement} canvas - The canvas to draw into.
   */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    /** Fixed star positions so the background never flickers. */
    this.stars = this.buildStars();
  }

  /** Scatter dim stars across the playfield, once, at construction. */
  buildStars() {
    const stars = [];
    let seed = 1337;
    const next = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 70; i += 1) {
      stars.push({
        x: 8 + next() * (VIEW.width - 16),
        y: VIEW.hudHeight + next() * (VIEW.height - VIEW.hudHeight - 8),
        radius: 0.6 + next() * 1.4,
        alpha: 0.25 + next() * 0.5,
      });
    }
    return stars;
  }

  /**
   * Draw a whole frame.
   * @param {World} world - The world to draw.
   * @param {boolean} paused - Whether the pause banner shows.
   */
  draw(world, paused) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    this.drawBackground(ctx);
    this.drawHud(ctx, world);
    this.drawBricks(ctx, world);
    this.drawPowerups(ctx, world);
    this.drawBolts(ctx, world);
    this.drawPaddle(ctx, world);
    this.drawBalls(ctx, world);
    this.drawParticles(ctx, world);
    this.drawPopups(ctx, world);
    if (world.phase === PHASE.title) this.drawTitle(ctx, world);
    if (world.phase === PHASE.serving) this.drawServeHint(ctx, world);
    if (world.phase === PHASE.waveClear) this.drawWaveClear(ctx, world);
    if (world.phase === PHASE.gameOver) this.drawGameOver(ctx, world);
    if (paused && world.phase === PHASE.playing) this.drawPaused(ctx);
  }

  /** Dark gradient, a faint perspective grid and the fixed stars. */
  drawBackground(ctx) {
    const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    gradient.addColorStop(0, '#0d0524');
    gradient.addColorStop(0.55, THEME.background);
    gradient.addColorStop(1, '#12041f');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    ctx.strokeStyle = THEME.grid;
    ctx.lineWidth = 1;
    for (let x = 40; x < VIEW.width; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, VIEW.hudHeight);
      ctx.lineTo(x, VIEW.height);
      ctx.stroke();
    }
    for (let y = VIEW.hudHeight + 40; y < VIEW.height; y += 80) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(VIEW.width, y);
      ctx.stroke();
    }

    for (const star of this.stars) {
      ctx.globalAlpha = star.alpha;
      ctx.fillStyle = '#cfe8ff';
      drawStar(ctx, star.x, star.y, star.radius);
    }
    ctx.globalAlpha = 1;
  }

  /** The HUD strip: lives left, score centre, wave right. */
  drawHud(ctx, world) {
    ctx.fillStyle = 'rgba(6, 2, 18, 0.85)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.hudHeight);
    ctx.fillStyle = THEME.accent;
    ctx.fillRect(0, VIEW.hudHeight - 2, VIEW.width, 2);

    ctx.textBaseline = 'middle';
    // Lives, counted in the top-left corner.
    ctx.font = '700 15px "Arial", sans-serif';
    ctx.fillStyle = THEME.hudDim;
    ctx.textAlign = 'left';
    ctx.fillText('LIVES', 20, 20);
    for (let i = 0; i < GAME.startingLives; i += 1) {
      const alive = i < world.lives;
      drawHeart(ctx, 88 + i * 26, 20, 15, alive ? '#ff3b5c' : 'rgba(255, 59, 92, 0.22)');
    }

    // Score, centred at the top.
    ctx.textAlign = 'center';
    ctx.font = '700 15px "Arial", sans-serif';
    ctx.fillStyle = THEME.hudDim;
    ctx.fillText('S C O R E', VIEW.width / 2, 18);
    ctx.font = '800 30px "Arial", sans-serif';
    ctx.fillStyle = THEME.hudText;
    ctx.shadowColor = THEME.accent2;
    ctx.shadowBlur = 12;
    ctx.fillText(String(world.score).padStart(6, '0'), VIEW.width / 2, 44);
    ctx.shadowBlur = 0;

    // Wave, in the top-right corner.
    ctx.textAlign = 'right';
    ctx.font = '700 15px "Arial", sans-serif';
    ctx.fillStyle = THEME.hudDim;
    ctx.fillText('WAVE', VIEW.width - 20, 20);
    ctx.font = '800 30px "Arial", sans-serif';
    ctx.fillStyle = THEME.hudText;
    ctx.fillText(String(world.wave).padStart(2, '0'), VIEW.width - 20, 44);

    // Combo meter under the score while it is alive.
    if (world.combo > 1) {
      ctx.textAlign = 'center';
      ctx.font = '800 14px "Arial", sans-serif';
      ctx.fillStyle = THEME.combo;
      ctx.fillText(`COMBO x${world.combo}`, VIEW.width / 2, VIEW.hudHeight + 16);
    }
  }

  /** The brick field, with a glow and a crack line on tough bricks. */
  drawBricks(ctx, world) {
    for (const brick of world.bricks) {
      if (!brick.alive) continue;
      ctx.save();
      ctx.shadowColor = brick.color;
      ctx.shadowBlur = brick.flash > 0 ? 22 : 10;
      ctx.fillStyle = brick.color;
      ctx.globalAlpha = brick.maxHitPoints > 1 && brick.hitPoints < brick.maxHitPoints ? 0.75 : 1;
      ctx.beginPath();
      ctx.roundRect(brick.x, brick.y, brick.width, brick.height, 5);
      ctx.fill();
      ctx.restore();

      // Inner highlight so each brick reads as a lit tile.
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.beginPath();
      ctx.roundRect(brick.x + 3, brick.y + 3, brick.width - 6, 7, 3);
      ctx.fill();

      // Tough bricks show a crack while they still have hit points left.
      if (brick.maxHitPoints > 1 && brick.hitPoints < brick.maxHitPoints) {
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(brick.x + brick.width * 0.3, brick.y + 3);
        ctx.lineTo(brick.x + brick.width * 0.55, brick.y + brick.height * 0.55);
        ctx.lineTo(brick.x + brick.width * 0.4, brick.y + brick.height - 3);
        ctx.stroke();
      }
    }
  }

  /** Falling power-up capsules with their letter badge. */
  drawPowerups(ctx, world) {
    for (const capsule of world.powerups) {
      ctx.save();
      ctx.shadowColor = capsule.color;
      ctx.shadowBlur = 12;
      ctx.fillStyle = 'rgba(8, 4, 24, 0.9)';
      ctx.strokeStyle = capsule.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(capsule.x - 15, capsule.y - 11, 30, 22, 11);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = capsule.color;
      ctx.font = '800 14px "Arial", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(capsule.letter, capsule.x, capsule.y + 1);
    }
  }

  /** Laser bolts streaking upward from the paddle. */
  drawBolts(ctx, world) {
    for (const bolt of world.bolts) {
      ctx.save();
      ctx.shadowColor = '#ff2e88';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#ff8fc0';
      ctx.fillRect(bolt.x - LASER.width / 2, bolt.y - LASER.height, LASER.width, LASER.height);
      ctx.restore();
    }
  }

  /** The paddle: a glowing neon bar, wider and pink while powered up. */
  drawPaddle(ctx, world) {
    const paddle = world.paddle;
    ctx.save();
    const wide = paddle.width > PADDLE.width;
    ctx.shadowColor = wide ? '#00e5ff' : THEME.accent;
    ctx.shadowBlur = 16;
    const gradient = ctx.createLinearGradient(paddle.x, 0, paddle.x + paddle.width, 0);
    if (wide) {
      gradient.addColorStop(0, '#00cfff');
      gradient.addColorStop(0.5, '#e8fbff');
      gradient.addColorStop(1, '#00cfff');
    } else {
      gradient.addColorStop(0, '#ff2e88');
      gradient.addColorStop(0.5, '#ffd1e8');
      gradient.addColorStop(1, '#ff2e88');
    }
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.roundRect(paddle.x, paddle.y, paddle.width, paddle.height, 7);
    ctx.fill();
    ctx.restore();

    // Laser ammo pips above the paddle while armed.
    if (world.laserShots > 0) {
      ctx.fillStyle = '#ff8fc0';
      ctx.font = '700 12px "Arial", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`LASER x${world.laserShots}`, paddle.x + paddle.width / 2, paddle.y - 14);
    }
    // Wide-paddle countdown bar.
    if (world.wideTimer > 0) {
      const fraction = world.wideTimer / PADDLE.wideDurationSeconds;
      ctx.fillStyle = 'rgba(0, 229, 255, 0.35)';
      ctx.fillRect(paddle.x, paddle.y + paddle.height + 5, paddle.width * fraction, 3);
    }
  }

  /** Balls with a fading motion trail and a hot core. */
  drawBalls(ctx, world) {
    for (const ball of world.balls) {
      for (let i = 0; i < ball.trail.length; i += 1) {
        const point = ball.trail[i];
        ctx.globalAlpha = (i / ball.trail.length) * 0.35;
        ctx.fillStyle = '#7df9ff';
        ctx.beginPath();
        ctx.arc(point.x, point.y, ball.radius * (0.4 + 0.6 * (i / ball.trail.length)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.shadowColor = '#00e5ff';
      ctx.shadowBlur = 18;
      ctx.fillStyle = '#eafcff';
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#00e5ff';
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** Spark particles, fading with their remaining life. */
  drawParticles(ctx, world) {
    for (const particle of world.particles) {
      ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /** Floating score popups. */
  drawPopups(ctx, world) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 15px "Arial", sans-serif';
    for (const popup of world.popups) {
      ctx.globalAlpha = Math.min(1, popup.life / 0.5);
      ctx.fillStyle = popup.color;
      ctx.fillText(popup.text, popup.x, popup.y);
    }
    ctx.globalAlpha = 1;
  }

  /** Title screen: big neon name, the rules and the start prompt. */
  drawTitle(ctx, world) {
    this.dimScreen(ctx, 0.55);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.save();
    ctx.shadowColor = THEME.accent;
    ctx.shadowBlur = 30;
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 84px "Arial", sans-serif';
    ctx.fillText('NEON', VIEW.width / 2, 218);
    ctx.restore();

    ctx.save();
    ctx.shadowColor = THEME.accent2;
    ctx.shadowBlur = 30;
    ctx.fillStyle = '#7df9ff';
    ctx.font = '900 84px "Arial", sans-serif';
    ctx.fillText('BREAKER', VIEW.width / 2, 306);
    ctx.restore();

    ctx.fillStyle = THEME.accent;
    ctx.fillRect(VIEW.width / 2 - 130, 362, 260, 3);

    ctx.fillStyle = THEME.hudText;
    ctx.font = '600 19px "Arial", sans-serif';
    ctx.fillText('Smash every brick. Catch the power-ups. Do not drop the ball.', VIEW.width / 2, 402);

    ctx.fillStyle = THEME.hudDim;
    ctx.font = '500 16px "Arial", sans-serif';
    ctx.fillText('ARROWS or MOUSE move  •  SPACE serves  •  P pauses  •  M mutes', VIEW.width / 2, 436);
    ctx.fillText('M multi-ball   W wide paddle   L laser   S slow ball', VIEW.width / 2, 464);

    const pulse = 0.65 + 0.35 * Math.sin(Date.now() / 350);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = THEME.combo;
    ctx.font = '800 22px "Arial", sans-serif';
    ctx.fillText('PRESS SPACE OR CLICK TO START', VIEW.width / 2, 524);
    ctx.globalAlpha = 1;

    if (world.bestScore > 0) {
      ctx.fillStyle = THEME.hudDim;
      ctx.font = '600 15px "Arial", sans-serif';
      ctx.fillText(`BEST  ${String(world.bestScore).padStart(6, '0')}`, VIEW.width / 2, 566);
    }
  }

  /** Small hint while the ball waits on the paddle. */
  drawServeHint(ctx, world) {
    const pulse = 0.65 + 0.35 * Math.sin(Date.now() / 300);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = THEME.combo;
    ctx.font = '800 18px "Arial", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SPACE OR CLICK TO SERVE', VIEW.width / 2, VIEW.height - 110);
    ctx.globalAlpha = 1;
    void world;
  }

  /** Wave-clear banner with the banked bonus. */
  drawWaveClear(ctx, world) {
    this.dimScreen(ctx, 0.45);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.save();
    ctx.shadowColor = '#2eff8f';
    ctx.shadowBlur = 26;
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 64px "Arial", sans-serif';
    ctx.fillText(`WAVE ${world.wave} CLEAR!`, VIEW.width / 2, 268);
    ctx.restore();
    ctx.fillStyle = '#2eff8f';
    ctx.font = '800 26px "Arial", sans-serif';
    ctx.fillText(`BONUS  +${GAME.waveClearBonus * world.wave}`, VIEW.width / 2, 340);
    ctx.fillStyle = THEME.hudDim;
    ctx.font = '600 18px "Arial", sans-serif';
    ctx.fillText('Get ready — the next wave is faster.', VIEW.width / 2, 386);
  }

  /** Game-over screen: the final score front and centre. */
  drawGameOver(ctx, world) {
    this.dimScreen(ctx, 0.62);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.save();
    ctx.shadowColor = THEME.danger;
    ctx.shadowBlur = 28;
    ctx.fillStyle = '#ff5c73';
    ctx.font = '900 72px "Arial", sans-serif';
    ctx.fillText('GAME OVER', VIEW.width / 2, 232);
    ctx.restore();

    ctx.fillStyle = THEME.hudDim;
    ctx.font = '700 17px "Arial", sans-serif';
    ctx.fillText('FINAL SCORE', VIEW.width / 2, 316);
    ctx.save();
    ctx.shadowColor = THEME.accent2;
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 64px "Arial", sans-serif';
    ctx.fillText(String(world.score).padStart(6, '0'), VIEW.width / 2, 372);
    ctx.restore();

    ctx.fillStyle = THEME.hudText;
    ctx.font = '600 19px "Arial", sans-serif';
    ctx.fillText(`You reached WAVE ${String(world.wave).padStart(2, '0')}  •  BEST ${String(world.bestScore).padStart(6, '0')}`, VIEW.width / 2, 440);

    const pulse = 0.65 + 0.35 * Math.sin(Date.now() / 350);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = THEME.combo;
    ctx.font = '800 22px "Arial", sans-serif';
    ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', VIEW.width / 2, 508);
    ctx.globalAlpha = 1;
  }

  /** Pause banner over a frozen frame. */
  drawPaused(ctx) {
    this.dimScreen(ctx, 0.5);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 56px "Arial", sans-serif';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 12);
    ctx.fillStyle = THEME.hudDim;
    ctx.font = '600 18px "Arial", sans-serif';
    ctx.fillText('Press P to keep playing', VIEW.width / 2, VIEW.height / 2 + 40);
  }

  /** A translucent dark veil so overlay text stays readable. */
  dimScreen(ctx, alpha) {
    ctx.fillStyle = `rgba(4, 1, 14, ${alpha})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}
