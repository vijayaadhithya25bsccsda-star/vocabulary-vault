class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playTone(freq, duration = 0.12, type = "sine", volume = 0.12, delay = 0) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + duration);
  }

  playCorrect() {
    this.playTone(523.25, 0.1, "triangle", 0.14, 0);
    this.playTone(659.25, 0.14, "triangle", 0.14, 0.08);
  }

  playWrong() {
    this.playTone(220, 0.15, "sawtooth", 0.09, 0);
    this.playTone(175, 0.2, "sawtooth", 0.09, 0.1);
  }

  playUnlock() {
    this.playTone(440, 0.12, "triangle", 0.15, 0);
    this.playTone(554.37, 0.12, "triangle", 0.15, 0.1);
    this.playTone(659.25, 0.12, "triangle", 0.15, 0.2);
    this.playTone(880, 0.25, "triangle", 0.16, 0.3);
  }

  playChest() {
    this.playTone(587.33, 0.1, "sine", 0.15, 0);
    this.playTone(783.99, 0.1, "sine", 0.15, 0.09);
    this.playTone(1046.5, 0.28, "sine", 0.16, 0.18);
  }

  playStep() {
    this.playTone(120, 0.04, "sine", 0.03, 0);
  }
}

export const sound = new SoundEngine();
