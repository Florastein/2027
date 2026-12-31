// Web Audio API synthesizer for horological ticks, finale tones, and midnight chime.

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = false;

  public setEnabled(next: boolean): void {
    this.enabled = next;
    if (next) {
      this.ensureContext();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public unlock(): void {
    if (this.enabled) {
      this.ensureContext();
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  // Subtle mechanical watch escapement tick for final 60s
  public playTick(accent = false): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1180 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(accent ? 320 : 240, now + 0.045);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(accent ? 0.06 : 0.03, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  // Resonant warm bell tone for the final 10 seconds countdown
  public playCountdownPulse(secondsLeft: number): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Gently ascend in musical pitch as zero approaches
    const baseFreq = secondsLeft <= 3 ? 523.25 : 440; // C5 or A4
    const harmonic = secondsLeft === 1 ? 1.5 : 1.0;

    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();
    const overtoneGain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq * harmonic, now);

    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(baseFreq * harmonic * 2, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.1, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);

    overtoneGain.gain.setValueAtTime(0.0001, now);
    overtoneGain.gain.linearRampToValueAtTime(0.025, now + 0.008);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

    osc.connect(gain);
    overtone.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 0.78);
    overtone.stop(now + 0.4);
  }

  // Grand shimmering champagne chord chime when 2027 arrives
  public playMidnightChime(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Warm C major 9 arpeggiated bell chord
    const notes = [261.63, 329.63, 392.0, 493.88, 587.33, 659.25, 783.99, 1046.5];

    notes.forEach((freq, i) => {
      const start = now + i * 0.085;
      const duration = 3.2 - i * 0.14;

      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      const otGain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(freq * 2, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.075, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(duration, 1.4));

      otGain.gain.setValueAtTime(0.0001, start);
      otGain.gain.linearRampToValueAtTime(0.016, start + 0.015);
      otGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.9);

      osc.connect(gain);
      overtone.connect(otGain);
      otGain.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      overtone.start(start);
      osc.stop(start + Math.max(duration, 1.5) + 0.05);
      overtone.stop(start + 1.0);
    });
  }

  // Soft muffled aerial burst when a firework explodes
  public playFireworkBurst(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.28);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.24));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + 0.26);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.27);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }
}

export const soundEngine = new SoundEngine();
