/**
 * Neon Breaker — world model and physics.
 *
 * The World owns everything that changes while playing: the paddle, the
 * balls, the brick field, falling power-up capsules, laser bolts and the
 * particle bursts. It knows nothing about drawing or input; the main loop
 * feeds it a time step and the input state, and the renderer reads it.
 * Waves are built from a seeded layout so a pose can be replayed exactly.
 */
import {
  BALL,
  BRICKS,
  GAME,
  LASER,
  PADDLE,
  POWERUPS,
  POWERUP_DROP_CHANCE,
  ROW_COLORS,
  ROW_HIT_POINTS,
  ROW_POINTS,
  VIEW,
} from './config.js';
import { createRng, randomChoice } from './random.js';

/** Game phases the world can be in. */
export const PHASE = {
  title: 'title',
  serving: 'serving',
  playing: 'playing',
  waveClear: 'waveClear',
  gameOver: 'gameOver',
};

/**
 * Build one brick of the field.
 * @param {number} col - Column index (0-based).
 * @param {number} row - Row index (0-based).
 * @param {number} wave - Current wave number (1-based).
 * @param {() => number} rng - Seeded random stream.
 * @returns {object} The brick record.
 */
export function buildBrick(col, row, wave, rng) {
  const toughRows = wave >= 2 && (row === 0 || row === BRICKS.rows - 1);
  const hitPoints = toughRows ? ROW_HIT_POINTS[row] + 1 : ROW_HIT_POINTS[row];
  return {
    col,
    row,
    x: BRICKS.offsetX + col * (BRICKS.width + BRICKS.gapX),
    y: BRICKS.offsetY + row * (BRICKS.height + BRICKS.gapY),
    width: BRICKS.width,
    height: BRICKS.height,
    color: ROW_COLORS[row % ROW_COLORS.length],
    points: ROW_POINTS[row % ROW_POINTS.length],
    hitPoints,
    maxHitPoints: hitPoints,
    alive: true,
    /** Seeded wobble so posed screenshots look hand-placed. */
    flash: 0,
    seed: rng(),
  };
}

/**
 * Build the brick field for a wave. Later waves leave seeded gaps and add
 * tougher bricks, so the pattern escalates in a readable way.
 * @param {number} wave - Wave number (1-based).
 * @param {number} seed - Seed for the layout.
 * @returns {Array<object>} The brick records.
 */
export function buildBrickField(wave, seed) {
  const rng = createRng(seed * 7919 + wave * 104729);
  const bricks = [];
  for (let row = 0; row < BRICKS.rows; row += 1) {
    for (let col = 0; col < BRICKS.cols; col += 1) {
      // From wave 2 on, a few seeded holes keep the field from feeling flat.
      if (wave >= 2 && rng() < 0.07 + wave * 0.01) continue;
      bricks.push(buildBrick(col, row, wave, rng));
    }
  }
  return bricks;
}

/**
 * The whole mutable game state.
 */
export class World {
  constructor() {
    this.phase = PHASE.title;
    this.score = 0;
    this.bestScore = 0;
    this.lives = GAME.startingLives;
    this.wave = 1;
    this.combo = 0;
    this.comboTimer = 0;
    /** Seconds the wide paddle has left, 0 when inactive. */
    this.wideTimer = 0;
    /** Laser bolts the paddle may still fire, 0 when unarmed. */
    this.laserShots = 0;
    /** Seconds until the next wave starts, during the clear banner. */
    this.waveClearTimer = 0;
    /** Seconds the game-over screen has been up. */
    this.gameOverTimer = 0;
    this.paddle = this.freshPaddle();
    this.balls = [this.freshBall()];
    this.bricks = buildBrickField(1, 1);
    /** Falling power-up capsules. */
    this.powerups = [];
    /** Laser bolts in flight. */
    this.bolts = [];
    /** Spark particles. */
    this.particles = [];
    /** Floating "+90" score popups. */
    this.popups = [];
    /** One entry per sound the loop should play this frame. */
    this.sounds = [];
    /** Seeded stream for live-play drops (re-seeded per wave). */
    this.rng = createRng(20261202);
  }

  /** A paddle centred at the bottom of the field. */
  freshPaddle() {
    return {
      x: VIEW.width / 2 - PADDLE.width / 2,
      y: PADDLE.y,
      width: PADDLE.width,
      height: PADDLE.height,
    };
  }

  /** A ball resting on the paddle, ready to serve. */
  freshBall() {
    return {
      x: VIEW.width / 2,
      y: PADDLE.y - BALL.radius - 1,
      vx: 0,
      vy: 0,
      radius: BALL.radius,
      speed: BALL.baseSpeed,
      stuck: true,
      trail: [],
    };
  }

  /** Start a brand-new game from the title screen. */
  startGame() {
    this.score = 0;
    this.lives = GAME.startingLives;
    this.wave = 1;
    this.combo = 0;
    this.comboTimer = 0;
    this.wideTimer = 0;
    this.laserShots = 0;
    this.paddle = this.freshPaddle();
    this.balls = [this.freshBall()];
    this.bricks = buildBrickField(1, 1);
    this.powerups = [];
    this.bolts = [];
    this.particles = [];
    this.popups = [];
    this.phase = PHASE.serving;
  }

  /** Build the next wave and return to the serving phase. */
  startWave() {
    this.wave += 1;
    this.rng = createRng(20261202 + this.wave * 97);
    this.bricks = buildBrickField(this.wave, this.wave);
    this.paddle = this.freshPaddle();
    this.balls = [this.freshBall()];
    this.powerups = [];
    this.bolts = [];
    this.phase = PHASE.serving;
  }

  /** Launch every stuck ball at a seeded angle. */
  serve() {
    const angle = -Math.PI / 2 + (this.rng() - 0.5) * 0.9;
    for (const ball of this.balls) {
      if (!ball.stuck) continue;
      ball.stuck = false;
      ball.vx = Math.cos(angle) * ball.speed;
      ball.vy = Math.sin(angle) * ball.speed;
    }
    this.sounds.push('launch');
    this.phase = PHASE.playing;
  }

  /**
   * Advance the world by one frame.
   * @param {number} dt - Seconds since the last frame (clamped by caller).
   * @param {Input} input - The input state for this frame.
   */
  update(dt, input) {
    this.updateTimers(dt);
    if (this.phase === PHASE.waveClear) {
      this.waveClearTimer -= dt;
      this.updateParticles(dt);
      if (this.waveClearTimer <= 0) this.startWave();
      return;
    }
    if (this.phase === PHASE.gameOver) {
      this.gameOverTimer += dt;
      this.updateParticles(dt);
      return;
    }
    if (this.phase === PHASE.title) {
      this.updateParticles(dt);
      return;
    }

    this.movePaddle(dt, input);
    if (input.actionPressed && this.phase === PHASE.serving) this.serve();
    if (input.actionPressed && this.laserShots > 0 && this.phase === PHASE.playing) {
      this.fireLaser();
    }
    if (this.phase === PHASE.playing) {
      for (const ball of [...this.balls]) this.moveBall(dt, ball);
      this.balls = this.balls.filter((ball) => ball.y - ball.radius < VIEW.height + 40);
      if (this.balls.length === 0) this.loseLife();
    }
    this.updatePowerups(dt);
    this.updateBolts(dt);
    this.updateParticles(dt);
    this.updatePopups(dt);
    this.updateBricks(dt);
    if (this.phase === PHASE.playing && this.bricks.every((brick) => !brick.alive)) {
      this.clearWave();
    }
  }

  /** Count down combo, wide-paddle and flash timers. */
  updateTimers(dt) {
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    if (this.wideTimer > 0) {
      this.wideTimer -= dt;
      if (this.wideTimer <= 0) {
        this.paddle.width = PADDLE.width;
        this.clampPaddle();
      }
    }
  }

  /**
   * Steer the paddle: the mouse sets it directly, the keys slide it.
   * @param {number} dt - Seconds since the last frame.
   * @param {Input} input - The input state for this frame.
   */
  movePaddle(dt, input) {
    if (input.mouseX !== null) {
      this.paddle.x = input.mouseX - this.paddle.width / 2;
    } else {
      this.paddle.x += input.moveDirection * PADDLE.speed * dt;
    }
    this.clampPaddle();
    for (const ball of this.balls) {
      if (ball.stuck) {
        ball.x = this.paddle.x + this.paddle.width / 2;
        ball.y = this.paddle.y - ball.radius - 1;
      }
    }
  }

  /** Keep the paddle inside the playfield walls. */
  clampPaddle() {
    const margin = 8;
    this.paddle.x = Math.max(margin, Math.min(VIEW.width - margin - this.paddle.width, this.paddle.x));
  }

  /**
   * Move one ball, bouncing off walls, the paddle and the bricks.
   * @param {number} dt - Seconds since the last frame.
   * @param {object} ball - The ball record.
   */
  moveBall(dt, ball) {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 10) ball.trail.shift();

    if (ball.x - ball.radius < 8) {
      ball.x = 8 + ball.radius;
      ball.vx = Math.abs(ball.vx);
      this.sounds.push('wall');
    }
    if (ball.x + ball.radius > VIEW.width - 8) {
      ball.x = VIEW.width - 8 - ball.radius;
      ball.vx = -Math.abs(ball.vx);
      this.sounds.push('wall');
    }
    if (ball.y - ball.radius < VIEW.hudHeight + 4) {
      ball.y = VIEW.hudHeight + 4 + ball.radius;
      ball.vy = Math.abs(ball.vy);
      this.sounds.push('wall');
    }

    // Paddle bounce: the hit position steers the rebound angle.
    if (
      ball.vy > 0 &&
      ball.y + ball.radius >= this.paddle.y &&
      ball.y - ball.radius <= this.paddle.y + this.paddle.height &&
      ball.x >= this.paddle.x - ball.radius &&
      ball.x <= this.paddle.x + this.paddle.width + ball.radius
    ) {
      const offset = (ball.x - (this.paddle.x + this.paddle.width / 2)) / (this.paddle.width / 2);
      const angle = -Math.PI / 2 + offset * 1.15;
      const speed = Math.min(ball.speed, BALL.maxSpeed);
      ball.vx = Math.cos(angle) * speed;
      ball.vy = Math.sin(angle) * speed;
      ball.y = this.paddle.y - ball.radius - 0.5;
      this.combo = 0;
      this.comboTimer = 0;
      if (Math.abs(offset) > 0.85) {
        this.score += GAME.edgeSaveBonus;
        this.popups.push({ x: ball.x, y: ball.y - 18, text: `EDGE +${GAME.edgeSaveBonus}`, life: 0.9, color: '#ffe600' });
      }
      this.sounds.push('paddle');
    }

    this.collideBricks(ball);
  }

  /**
   * Test one ball against every live brick and resolve the first hit.
   * @param {object} ball - The ball record.
   */
  collideBricks(ball) {
    for (const brick of this.bricks) {
      if (!brick.alive) continue;
      const hitX = ball.x + ball.radius > brick.x && ball.x - ball.radius < brick.x + brick.width;
      const hitY = ball.y + ball.radius > brick.y && ball.y - ball.radius < brick.y + brick.height;
      if (!hitX || !hitY) continue;
      const fromTop = ball.y < brick.y;
      const fromBottom = ball.y > brick.y + brick.height;
      if (fromTop || fromBottom) ball.vy = -ball.vy;
      else ball.vx = -ball.vx;
      this.hitBrick(brick);
      return;
    }
  }

  /**
   * Apply one hit to a brick: break it (score, particles, maybe a drop)
   * or chip a tough brick down by one hit point.
   * @param {object} brick - The brick record.
   */
  hitBrick(brick) {
    brick.hitPoints -= 1;
    brick.flash = 0.12;
    if (brick.hitPoints > 0) {
      this.sounds.push('brickHit');
      return;
    }
    brick.alive = false;
    this.combo = Math.min(this.combo + 1, GAME.maxCombo);
    this.comboTimer = GAME.comboWindowSeconds;
    const gained = brick.points * this.combo;
    this.score += gained;
    this.popups.push({
      x: brick.x + brick.width / 2,
      y: brick.y,
      text: `+${gained}`,
      life: 0.9,
      color: brick.color,
    });
    this.spawnParticles(brick.x + brick.width / 2, brick.y + brick.height / 2, brick.color, 14);
    this.sounds.push(`brick:${this.combo}`);
    if (this.rng() < POWERUP_DROP_CHANCE) {
      const kind = randomChoice(this.rng, Object.keys(POWERUPS));
      this.powerups.push({
        x: brick.x + brick.width / 2,
        y: brick.y + brick.height / 2,
        vy: 150,
        kind,
        color: POWERUPS[kind].color,
        letter: POWERUPS[kind].letter,
      });
    }
  }

  /**
   * Burst coloured sparks from a point.
   * @param {number} x - Centre x.
   * @param {number} y - Centre y.
   * @param {string} color - Spark colour.
   * @param {number} count - How many sparks.
   */
  spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = this.rng() * Math.PI * 2;
      const speed = 60 + this.rng() * 220;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.45 + this.rng() * 0.35,
        maxLife: 0.8,
        size: 2 + this.rng() * 3,
        color,
      });
    }
  }

  /** Fire two laser bolts from the paddle's tips. */
  fireLaser() {
    if (this.laserShots <= 0) return;
    this.laserShots -= 1;
    for (const tip of [this.paddle.x + 10, this.paddle.x + this.paddle.width - 10]) {
      this.bolts.push({ x: tip, y: this.paddle.y - 6, vy: -LASER.speed });
    }
    this.sounds.push('laser');
  }

  /** Drop the capsules and catch the ones that reach the paddle. */
  updatePowerups(dt) {
    for (const capsule of this.powerups) {
      capsule.y += capsule.vy * dt;
      const caught =
        capsule.y + 10 >= this.paddle.y &&
        capsule.y - 10 <= this.paddle.y + this.paddle.height &&
        capsule.x >= this.paddle.x &&
        capsule.x <= this.paddle.x + this.paddle.width;
      if (caught) {
        capsule.caught = true;
        this.applyPowerup(capsule.kind);
      }
    }
    this.powerups = this.powerups.filter((capsule) => !capsule.caught && capsule.y < VIEW.height + 20);
  }

  /**
   * Switch on the power-up the paddle just caught.
   * @param {string} kind - One of the POWERUPS keys.
   */
  applyPowerup(kind) {
    if (kind === 'multi') {
      const source = this.balls.find((ball) => !ball.stuck) ?? this.balls[0];
      for (const angle of [-0.6, 0.6]) {
        const speed = Math.min(source.speed, BALL.maxSpeed);
        this.balls.push({
          x: source.x,
          y: source.y,
          vx: Math.cos(-Math.PI / 2 + angle) * speed,
          vy: Math.sin(-Math.PI / 2 + angle) * speed,
          radius: BALL.radius,
          speed: source.speed,
          stuck: false,
          trail: [],
        });
      }
    } else if (kind === 'wide') {
      this.paddle.width = PADDLE.wideWidth;
      this.wideTimer = PADDLE.wideDurationSeconds;
      this.clampPaddle();
    } else if (kind === 'laser') {
      this.laserShots = LASER.shots;
    } else if (kind === 'slow') {
      for (const ball of this.balls) {
        ball.speed = Math.max(BALL.baseSpeed * 0.8, ball.speed * 0.7);
        const scale = ball.speed / Math.hypot(ball.vx, ball.vy || 1);
        ball.vx *= scale;
        ball.vy *= scale;
      }
    }
    this.sounds.push('powerup');
  }

  /** Move bolts up and smash any brick they touch. */
  updateBolts(dt) {
    for (const bolt of this.bolts) {
      bolt.y += bolt.vy * dt;
      for (const brick of this.bricks) {
        if (!brick.alive) continue;
        if (bolt.x >= brick.x && bolt.x <= brick.x + brick.width && bolt.y >= brick.y && bolt.y <= brick.y + brick.height) {
          bolt.spent = true;
          this.hitBrick(brick);
        }
      }
    }
    this.bolts = this.bolts.filter((bolt) => !bolt.spent && bolt.y > VIEW.hudHeight);
  }

  /** Fade particles out and drop the dead ones. */
  updateParticles(dt) {
    for (const particle of this.particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 320 * dt;
      particle.life -= dt;
    }
    this.particles = this.particles.filter((particle) => particle.life > 0);
  }

  /** Float score popups upward and drop the dead ones. */
  updatePopups(dt) {
    for (const popup of this.popups) {
      popup.y -= 42 * dt;
      popup.life -= dt;
    }
    this.popups = this.popups.filter((popup) => popup.life > 0);
  }

  /** Count down brick flash timers. */
  updateBricks(dt) {
    for (const brick of this.bricks) {
      if (brick.flash > 0) brick.flash = Math.max(0, brick.flash - dt);
    }
  }

  /** The last ball fell past the paddle. */
  loseLife() {
    this.lives -= 1;
    this.combo = 0;
    this.comboTimer = 0;
    this.wideTimer = 0;
    this.laserShots = 0;
    this.paddle.width = PADDLE.width;
    this.sounds.push('loseLife');
    if (this.lives <= 0) {
      this.bestScore = Math.max(this.bestScore, this.score);
      this.phase = PHASE.gameOver;
      this.gameOverTimer = 0;
      this.sounds.push('gameOver');
      return;
    }
    this.paddle = this.freshPaddle();
    this.balls = [this.freshBall()];
    this.powerups = [];
    this.bolts = [];
    this.phase = PHASE.serving;
  }

  /** Every brick in the wave is gone: bank the bonus and celebrate. */
  clearWave() {
    const bonus = GAME.waveClearBonus * this.wave;
    this.score += bonus;
    this.waveClearTimer = 2.4;
    this.phase = PHASE.waveClear;
    this.sounds.push('waveClear');
    for (let i = 0; i < 40; i += 1) {
      this.spawnParticles(VIEW.width / 2, VIEW.height / 2, randomChoice(this.rng, ROW_COLORS), 1);
    }
  }

  /** Take every queued sound name and empty the queue. */
  drainSounds() {
    const queued = this.sounds;
    this.sounds = [];
    return queued;
  }
}
