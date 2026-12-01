/**
 * Neon Breaker — deterministic screenshot poses.
 *
 * The game reads ?shot=start|play|wave|gameover&seed=N from the page URL
 * and renders one fixed, posed frame instead of live play. Every pose is
 * built from the seed alone (seeded RNG, fixed ball and brick layout), so
 * the same URL always renders the same picture — the screenshots the entry
 * ships are reproducible renders of the game's own code.
 */
import { BALL, PADDLE, VIEW } from './config.js';
import { createRng, randomInt } from './random.js';
import { PHASE, World, buildBrickField } from './world.js';

/**
 * Knock out a seeded number of distinct live bricks, so a posed field
 * looks half-played without ever removing the same brick twice.
 * @param {() => number} rng - Seeded random stream.
 * @param {Array<object>} bricks - The brick field.
 * @param {number} count - How many bricks to remove.
 */
function knockOutBricks(rng, bricks, count) {
  const alive = bricks.filter((brick) => brick.alive);
  const picked = new Set();
  for (let i = 0; i < count && picked.size < alive.length; i += 1) {
    picked.add(randomInt(rng, 0, alive.length - 1));
  }
  for (const index of picked) {
    alive[index].alive = false;
  }
}

/**
 * Read the shot parameters from the page URL.
 * @returns {{ shot: string|null, seed: number }} The pose name and seed.
 */
export function readShotParams() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number.parseInt(params.get('seed') ?? '1', 10);
  return { shot, seed: Number.isFinite(seed) ? seed : 1 };
}

/**
 * Build a World frozen in the requested pose.
 * @param {string} shot - One of start, play, wave, gameover.
 * @param {number} seed - Seed for the deterministic layout.
 * @returns {World} The posed world.
 */
export function buildShotWorld(shot, seed) {
  const rng = createRng(seed * 2654435761);
  const world = new World();

  if (shot === 'start') {
    world.phase = PHASE.title;
    world.score = 0;
    world.lives = 3;
    world.wave = 1;
    world.bricks = buildBrickField(1, seed);
    return world;
  }

  if (shot === 'play') {
    world.phase = PHASE.playing;
    world.score = 1250;
    world.lives = 3;
    world.wave = 1;
    world.combo = 3;
    world.comboTimer = 2.5;
    // Knock out a seeded patch of bricks so the field looks half-played.
    world.bricks = buildBrickField(1, seed);
    knockOutBricks(rng, world.bricks, 17);
    // One ball mid-flight with a trail, one falling capsule, some sparks.
    const ball = world.balls[0];
    ball.stuck = false;
    ball.x = VIEW.width * 0.62;
    ball.y = 330;
    ball.vx = 190;
    ball.vy = -330;
    for (let i = 0; i < 10; i += 1) {
      ball.trail.push({ x: ball.x - i * 4, y: ball.y + i * 7 });
    }
    world.paddle.x = VIEW.width / 2 - PADDLE.width / 2 + 60;
    world.powerups.push({ x: VIEW.width * 0.4, y: 300, vy: 150, kind: 'multi', color: '#2eff8f', letter: 'M' });
    world.spawnParticles(VIEW.width * 0.55, 260, '#ff7a1a', 12);
    world.popups.push({ x: VIEW.width * 0.55, y: 240, text: '+180', life: 0.9, color: '#ff7a1a' });
    return world;
  }

  if (shot === 'wave') {
    world.phase = PHASE.playing;
    world.score = 8640;
    world.lives = 2;
    world.wave = 3;
    world.combo = 5;
    world.comboTimer = 2.5;
    world.wideTimer = 8;
    world.laserShots = 6;
    world.bricks = buildBrickField(3, seed);
    knockOutBricks(rng, world.bricks, 26);
    // Wide paddle, two balls (multi-ball in play) and two capsules falling.
    world.paddle.width = PADDLE.wideWidth;
    world.paddle.x = VIEW.width / 2 - PADDLE.wideWidth / 2 - 40;
    const ballA = world.balls[0];
    ballA.stuck = false;
    ballA.x = VIEW.width * 0.3;
    ballA.y = 420;
    ballA.vx = -210;
    ballA.vy = -300;
    for (let i = 0; i < 10; i += 1) {
      ballA.trail.push({ x: ballA.x + i * 5, y: ballA.y + i * 6 });
    }
    world.balls.push({
      x: VIEW.width * 0.72,
      y: 300,
      vx: 240,
      vy: -290,
      radius: BALL.radius,
      speed: BALL.baseSpeed + 2 * 26,
      stuck: false,
      trail: [],
    });
    world.bolts.push({ x: world.paddle.x + 12, y: world.paddle.y - 40, vy: -780 });
    world.powerups.push(
      { x: VIEW.width * 0.35, y: 280, vy: 150, kind: 'wide', color: '#00cfff', letter: 'W' },
      { x: VIEW.width * 0.68, y: 350, vy: 150, kind: 'laser', color: '#ff2e88', letter: 'L' },
    );
    world.spawnParticles(VIEW.width * 0.5, 200, '#b26bff', 16);
    world.spawnParticles(VIEW.width * 0.28, 180, '#2eff8f', 10);
    world.popups.push({ x: VIEW.width * 0.5, y: 180, text: '+450', life: 0.9, color: '#b26bff' });
    return world;
  }

  if (shot === 'gameover') {
    world.phase = PHASE.gameOver;
    world.score = 12480;
    world.bestScore = 12480;
    world.lives = 0;
    world.wave = 4;
    world.gameOverTimer = 1.2;
    world.bricks = buildBrickField(4, seed);
    knockOutBricks(rng, world.bricks, 41);
    world.balls = [];
    world.paddle.x = VIEW.width / 2 - PADDLE.width / 2;
    return world;
  }

  // Unknown shot name: fall back to the title screen.
  world.phase = PHASE.title;
  return world;
}
