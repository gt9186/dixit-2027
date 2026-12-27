// Web Audio API festive sound effects + gentle light-mood family background music

class FestiveSoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;
  public musicPlaying = false;
  private musicTimer: number | null = null;
  private musicStep = 0;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
    volume = 0.12,
    ignoreMute = false
  ) {
    if (this.muted && !ignoreMute) return;
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.06);
  }

  /** Gentle, warm storybook music-box / kalimba background loop */
  startMusic() {
    if (this.musicPlaying) return;
    const ctx = this.getContext();
    if (!ctx) return;
    this.musicPlaying = true;

    // Cheerful C-major pentatonic / F-major / G-major lullaby-whimsy pattern
    const melody = [
      523.25, 659.25, 783.99, 659.25, // C5 E5 G5 E5
      587.33, 698.46, 880.0, 698.46,  // D5 F5 A5 F5
      523.25, 659.25, 783.99, 1046.5, // C5 E5 G5 C6
      783.99, 659.25, 587.33, 0,      // G5 E5 D5 rest
      440.0, 523.25, 659.25, 523.25,  // A4 C5 E5 C5
      349.23, 440.0, 523.25, 659.25,  // F4 A4 C5 E5
      392.0, 493.88, 587.33, 783.99,  // G4 B4 D5 G5
      659.25, 587.33, 523.25, 0,      // E5 D5 C5 rest
    ];
    const bass = [
      261.63, 261.63, 174.61, 174.61, // C4, F3
      220.0, 174.61, 196.0, 261.63,   // A3, F3, G3, C4
    ];

    const tick = () => {
      if (!this.musicPlaying) return;
      const note = melody[this.musicStep % melody.length];
      if (note > 0) {
        this.playTone(note, 0.72, 0, 'sine', 0.04, true);
        this.playTone(note * 2, 0.35, 0, 'triangle', 0.012, true);
      }
      if (this.musicStep % 4 === 0) {
        const bNote = bass[(this.musicStep / 4) % bass.length];
        this.playTone(bNote, 1.8, 0, 'triangle', 0.032, true);
      }
      this.musicStep += 1;
    };

    tick();
    this.musicTimer = window.setInterval(tick, 480);
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  toggleMusic(): boolean {
    if (this.musicPlaying) {
      this.stopMusic();
    } else {
      this.startMusic();
    }
    return this.musicPlaying;
  }

  playJoin() {
    this.playTone(587.33, 0.25, 0, 'triangle', 0.12);
    this.playTone(880.0, 0.35, 0.09, 'sine', 0.13);
  }

  playCardSubmit() {
    this.playTone(523.25, 0.18, 0, 'sine', 0.1);
    this.playTone(659.25, 0.22, 0.07, 'sine', 0.1);
  }

  playReveal() {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, i) => this.playTone(n, 0.45, i * 0.08, 'triangle', 0.11));
  }

  playScore() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.playTone(n, 0.5, i * 0.09, 'sine', 0.12));
  }

  playHop(stepIndex = 0) {
    const pitch = 440 + Math.min(stepIndex, 10) * 42;
    this.playTone(pitch, 0.16, 0, 'triangle', 0.13);
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => this.playTone(n, 0.85, i * 0.11, 'triangle', 0.15));
  }
}

export const sound = new FestiveSoundEngine();
