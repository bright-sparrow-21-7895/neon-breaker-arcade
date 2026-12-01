/**
 * Neon Breaker — synthesized sound effects.
 *
 * Every sound in the game is built with the Web Audio API at run time:
 * short oscillator blips and filtered noise bursts, so the game ships no
 * audio files at all. The first user gesture creates the audio context
 * (browsers require that); until then the class silently does nothing.
 * Press M to mute, and the mute state is kept on the instance.
 */
export class SoundFX {
  constructor() {
    /** @type {AudioContext|null} */
    this.context = null;
    /** @type {GainNode|null} */
    this.master = null;
    this.muted = false;
  }

  /**
   * Create (or resume) the audio context. Call from a user gesture.
   */
  unlock() {
    if (!this.context) {
      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      this.context = new AudioContextClass();
      this.master = this.context.createGain();
      this.master.gain.value = 0.16;
      this.master.connect(this.context.destination);
    }
    if (this.context.state === 'suspended') {
      this.context.resume().catch(() => {});
    }
  }

  /** Flip the mute flag. */
  toggleMute() {
    return this.setMuted(!this.muted);
  }

  /**
   * Set the mute flag explicitly.
   * @param {boolean} muted - True to silence all sounds.
   * @returns {boolean} The new mute state.
   */
  setMuted(muted) {
    this.muted = muted;
    return this.muted;
  }

  /**
   * Play one oscillator blip.
   * @param {number} fromHz - Starting frequency.
   * @param {number} toHz - Frequency the note slides to.
   * @param {number} seconds - Length of the blip.
   * @param {OscillatorType} [wave='square'] - Oscillator waveform.
   * @param {number} [volume=1] - Relative loudness.
   */
  blip(fromHz, toHz, seconds, wave = 'square', volume = 1) {
    if (!this.context || !this.master || this.muted) return;
    const now = this.context.currentTime;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(fromHz, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, toHz), now + seconds);
    gain.gain.setValueAtTime(0.9 * volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  /**
   * Play a short burst of filtered noise (impacts, explosions).
   * Note: the noise buffer uses Math.random on purpose — it is sound only,
   * never gameplay, so it cannot make two runs of the game differ.
   * @param {number} seconds - Length of the burst.
   * @param {number} [frequency=1200] - Low-pass cutoff in Hz.
   * @param {number} [volume=1] - Relative loudness.
   */
  noise(seconds, frequency = 1200, volume = 1) {
    if (!this.context || !this.master || this.muted) return;
    const now = this.context.currentTime;
    const length = Math.max(1, Math.floor(this.context.sampleRate * seconds));
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = frequency;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0.8 * volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(now);
  }

  /** Ball bounced off the paddle: a short rising chirp. */
  paddle() {
    this.blip(320, 520, 0.07, 'square', 0.7);
  }

  /** Ball bounced off a wall: a soft tick. */
  wall() {
    this.blip(220, 180, 0.05, 'triangle', 0.5);
  }

  /**
   * A brick broke: pitch rises with the current combo.
   * @param {number} combo - Current combo multiplier (1-5).
   */
  brick(combo) {
    const base = 440 + combo * 90;
    this.blip(base, base * 1.6, 0.09, 'square', 0.8);
    this.noise(0.06, 2400, 0.4);
  }

  /** A brick took a hit but survived: a dull thud. */
  brickHit() {
    this.blip(180, 120, 0.08, 'sawtooth', 0.6);
  }

  /** The ball was served: a quick upward sweep. */
  launch() {
    this.blip(240, 720, 0.12, 'sine', 0.7);
  }

  /** A power-up capsule was caught: a two-note chime. */
  powerup() {
    this.blip(660, 660, 0.07, 'sine', 0.8);
    window.setTimeout(() => this.blip(990, 990, 0.1, 'sine', 0.8), 70);
  }

  /** A laser bolt fired: a sharp zap. */
  laser() {
    this.blip(1400, 300, 0.1, 'sawtooth', 0.5);
  }

  /** A life was lost: a falling tone. */
  loseLife() {
    this.blip(420, 90, 0.45, 'sawtooth', 0.9);
    this.noise(0.25, 900, 0.5);
  }

  /** A wave was cleared: a rising three-note arpeggio. */
  waveClear() {
    [523, 659, 784].forEach((freq, index) => {
      window.setTimeout(() => this.blip(freq, freq, 0.14, 'triangle', 0.9), index * 110);
    });
  }

  /** Game over: a slow descending phrase. */
  gameOver() {
    [392, 330, 262, 196].forEach((freq, index) => {
      window.setTimeout(() => this.blip(freq, freq * 0.94, 0.28, 'triangle', 0.9), index * 220);
    });
  }
}
