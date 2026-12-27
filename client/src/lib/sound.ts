// Lightweight Web Audio API festive sound synthesizer (works offline, zero audio files)

class FestiveSoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    delay = 0,
    type: OscillatorType = 'sine',
    volume = 0.12
  ) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  playJoin() {
    this.playTone(587.33, 0.25, 0, 'triangle', 0.11); // D5
    this.playTone(880.0, 0.35, 0.09, 'sine', 0.12); // A5
  }

  playCardSubmit() {
    this.playTone(523.25, 0.18, 0, 'sine', 0.09); // C5
    this.playTone(659.25, 0.22, 0.07, 'sine', 0.09); // E5
  }

  playReveal() {
    const notes = [440, 554.37, 659.25, 880]; // A major shimmer
    notes.forEach((n, i) => this.playTone(n, 0.45, i * 0.08, 'triangle', 0.11));
  }

  playScore() {
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C major arpeggio
    notes.forEach((n, i) => this.playTone(n, 0.5, i * 0.09, 'sine', 0.12));
  }

  playHop(stepIndex = 0) {
    const pitch = 440 + Math.min(stepIndex, 10) * 42;
    this.playTone(pitch, 0.14, 0, 'triangle', 0.11);
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => this.playTone(n, 0.8, i * 0.11, 'triangle', 0.14));
  }
}

export const sound = new FestiveSoundEngine();
