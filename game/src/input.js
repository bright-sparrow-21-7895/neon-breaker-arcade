/**
 * Neon Breaker — keyboard and mouse input.
 *
 * One small class owns every control: the arrow keys and A/D slide the
 * paddle, Space serves the ball (or fires the laser), P pauses, R restarts
 * after game over, M mutes, and the mouse steers the paddle directly.
 * The game reads plain flags from here; this module never moves anything.
 */
export class Input {
  /**
   * @param {HTMLCanvasElement} canvas - The game canvas, for mouse tracking.
   */
  constructor(canvas) {
    this.canvas = canvas;
    /** Keys currently held down, by KeyboardEvent.code. */
    this.keys = new Set();
    /** Mouse x position in canvas pixels, or null before the first move. */
    this.mouseX = null;
    /** True for one frame after a click or a Space press. */
    this.actionPressed = false;
    /** True for one frame after a click anywhere on the canvas. */
    this.clicked = false;
    /** True for one frame after P was pressed. */
    this.pausePressed = false;
    /** True for one frame after R was pressed. */
    this.restartPressed = false;
    /** True for one frame after M was pressed. */
    this.mutePressed = false;

    window.addEventListener('keydown', (event) => this.onKeyDown(event));
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    canvas.addEventListener('mousemove', (event) => this.onMouseMove(event));
    canvas.addEventListener('mousedown', (event) => this.onMouseDown(event));
    window.addEventListener('blur', () => this.keys.clear());
  }

  /**
   * Handle a key press: track held keys and raise one-frame edge flags.
   * @param {KeyboardEvent} event - The key event.
   */
  onKeyDown(event) {
    if (['ArrowLeft', 'ArrowRight', 'Space', 'Enter'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) {
      if (event.code === 'Space' || event.code === 'Enter') this.actionPressed = true;
      if (event.code === 'KeyP') this.pausePressed = true;
      if (event.code === 'KeyR') this.restartPressed = true;
      if (event.code === 'KeyM') this.mutePressed = true;
    }
    this.keys.add(event.code);
  }

  /**
   * Track the mouse in canvas coordinates. Once the mouse has moved, the
   * paddle follows it directly; the keys still work before the first move.
   * @param {MouseEvent} event - The mouse event.
   */
  onMouseMove(event) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseX = ((event.clientX - rect.left) / rect.width) * this.canvas.width;
  }

  /**
   * A mouse press counts as an action (serve / fire) and a click.
   * @param {MouseEvent} event - The mouse event.
   */
  onMouseDown(event) {
    this.onMouseMove(event);
    this.actionPressed = true;
    this.clicked = true;
  }

  /** -1 when moving left, +1 when moving right, 0 when still. */
  get moveDirection() {
    const left = this.keys.has('ArrowLeft') || this.keys.has('KeyA');
    const right = this.keys.has('ArrowRight') || this.keys.has('KeyD');
    return (right ? 1 : 0) - (left ? 1 : 0);
  }

  /** Clear the one-frame flags at the end of each frame. */
  endFrame() {
    this.actionPressed = false;
    this.clicked = false;
    this.pausePressed = false;
    this.restartPressed = false;
    this.mutePressed = false;
  }
}
