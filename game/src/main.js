/**
 * Neon Breaker — entry point and game loop.
 *
 * Wires the modules together: it creates the world, the renderer, the
 * input handler and the sound effects, runs the frame loop with a clamped
 * time step, and plays the sounds the world queues. With a ?shot= query
 * it renders one posed frame instead (see shots.js) and flags the page
 * ready so a screenshot tool knows the frame is done.
 */
import { SoundFX } from './audio.js';
import { VIEW } from './config.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { buildShotWorld, readShotParams } from './shots.js';
import { PHASE, World } from './world.js';

/** Largest time step a single frame may advance, in seconds. */
const MAX_FRAME_SECONDS = 1 / 30;

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

/** Timestamp of the previous frame, null until the first frame runs. */
let lastTimestamp = null;

const world = new World();
const renderer = new Renderer(canvas);
const input = new Input(canvas);
const sounds = new SoundFX();
let paused = false;

// Debug handle for automated play-tests: lets a test read the live world
// (phase, score, ball positions) without touching the game's own code.
window.__neon = { world, input, sounds };

/** Start audio on the first gesture (browsers require a user gesture). */
function unlockAudio() {
  sounds.unlock();
}
window.addEventListener('keydown', unlockAudio, { once: true });
window.addEventListener('mousedown', unlockAudio, { once: true });

/**
 * Play every sound the world queued this frame.
 * @param {Array<string>} names - Sound names, brick:combo carries the combo.
 */
function playQueuedSounds(names) {
  for (const name of names) {
    if (name === 'paddle') sounds.paddle();
    else if (name === 'wall') sounds.wall();
    else if (name.startsWith('brick:')) sounds.brick(Number(name.split(':')[1]));
    else if (name === 'brickHit') sounds.brickHit();
    else if (name === 'launch') sounds.launch();
    else if (name === 'powerup') sounds.powerup();
    else if (name === 'laser') sounds.laser();
    else if (name === 'loseLife') sounds.loseLife();
    else if (name === 'waveClear') sounds.waveClear();
    else if (name === 'gameOver') sounds.gameOver();
  }
}

/** One frame of live play: input edges, world step, draw. */
function frame(timestamp) {
  const dt = Math.min(MAX_FRAME_SECONDS, lastTimestamp === null ? 0 : (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;

  if (input.mutePressed) sounds.toggleMute();
  if (input.pausePressed && (world.phase === PHASE.playing || world.phase === PHASE.serving)) {
    paused = !paused;
  }
  if (input.restartPressed && world.phase === PHASE.gameOver) {
    world.startGame();
  }
  if (input.clicked && world.phase === PHASE.title) {
    world.startGame();
  } else if (input.clicked && world.phase === PHASE.gameOver && world.gameOverTimer > 0.8) {
    world.startGame();
  }
  if (input.actionPressed && world.phase === PHASE.title) {
    world.startGame();
  }

  if (!paused) {
    world.update(dt, input);
    playQueuedSounds(world.drainSounds());
  }
  renderer.draw(world, paused);
  input.endFrame();
  requestAnimationFrame(frame);
}

// Posed screenshot mode: render one deterministic frame and stop.
const { shot, seed } = readShotParams();
if (shot) {
  const posed = buildShotWorld(shot, seed);
  renderer.draw(posed, false);
  // Signal to screenshot tooling that the frame is painted and ready.
  window.__shotReady = true;
  document.title = `Neon Breaker — ${shot} shot`;
} else {
  requestAnimationFrame(frame);
}
