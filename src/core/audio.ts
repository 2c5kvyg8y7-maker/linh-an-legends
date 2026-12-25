/**
 * Procedural Web Audio engine for LINH AN: Legends of Dai Viet.
 * Properly unlocks on first mobile tap/click and layers dynamic pentatonic percussion
 * scaled by combo flow.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private beatTimer = 0;
  private beatStep = 0;
  // Vietnamese pentatonic (D minor / Bắc-Nam feel): D4, F4, G4, A4, C5, D5
  private readonly pentatonic = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33];

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.42;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.ctx.currentTime, 0.03);
    }
    return this.muted;
  }

  private createNoiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    const len = this.ctx.sampleRate * 0.5;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  /** Deep resonant Dong Son Bronze Drum (Trong Dong) boom + metallic ring. */
  public playBronzeDrum(intensity = 1): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;

    // Low membrane boom
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(128, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.72);
    gain.gain.setValueAtTime(0.95 * intensity, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.35);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 1.4);

    // Metallic bronze overtone shimmer
    [224, 336, 512].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const over = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      over.type = idx === 0 ? 'sine' : 'triangle';
      over.frequency.setValueAtTime(freq, t);
      over.frequency.exponentialRampToValueAtTime(freq * 0.96, t + 0.9);
      og.gain.setValueAtTime((0.18 / (idx + 1)) * intensity, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.95 - idx * 0.12);
      over.connect(og);
      og.connect(this.masterGain);
      over.start(t);
      over.stop(t + 1.0);
    });
  }

  public playBambooClack(pitch = 1): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(240 * pitch, t + 0.08);
    gain.gain.setValueAtTime(0.45, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.12);

    this.playFilteredNoise(0.08, 1200 * pitch, 0.25);
  }

  public playCrossbowTwang(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(145, t + 0.14);
    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, t);
    filter.frequency.exponentialRampToValueAtTime(480, t + 0.14);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.17);
  }

  public playSwordSlash(high = false): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    this.playFilteredNoise(0.14, high ? 2800 : 1850, 0.34);
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(high ? 980 : 620, t);
    osc.frequency.exponentialRampToValueAtTime(180, t + 0.12);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  public playStoneSlam(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(36, t + 0.36);
    gain.gain.setValueAtTime(0.8, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.44);
    this.playFilteredNoise(0.26, 420, 0.48);
  }

  public playHit(heavy = false): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = heavy ? 'square' : 'triangle';
    osc.frequency.setValueAtTime(heavy ? 180 : 280, t);
    osc.frequency.exponentialRampToValueAtTime(65, t + 0.09);
    gain.gain.setValueAtTime(heavy ? 0.34 : 0.24, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.12);
    this.playFilteredNoise(0.06, heavy ? 900 : 1500, 0.18);
  }

  public playJump(double = false): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(double ? 290 : 185, t);
    osc.frequency.exponentialRampToValueAtTime(double ? 520 : 340, t + 0.11);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  public playDash(): void {
    this.playFilteredNoise(0.18, 950, 0.32);
  }

  public playGrapple(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(920, t + 0.22);
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  public playStanceSwitch(stanceIdx: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const freq = this.pentatonic[stanceIdx % this.pentatonic.length] ?? 392;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.25, t + 0.09);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.19);
  }

  public playVictory(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    this.playBronzeDrum(1.1);
    const notes = [293.66, 392.0, 440.0, 587.33];
    notes.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = this.ctx.currentTime + i * 0.14;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.26, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  public playJarBreak(): void {
    this.playFilteredNoise(0.11, 2200, 0.25);
    this.playBambooClack(1.55);
  }

  /** Dynamic pentatonic percussion that intensifies with combo flow. */
  public tickMusic(dt: number, combo: number, active: boolean): void {
    if (!active || !this.ctx || !this.masterGain || this.muted) return;
    const tempo = combo >= 8 ? 0.21 : combo >= 4 ? 0.26 : 0.34;
    this.beatTimer += dt;
    if (this.beatTimer < tempo) return;
    this.beatTimer -= tempo;

    const step = this.beatStep % 8;
    this.beatStep += 1;

    // Gentle low war drum pulse
    if (step === 0 || (combo >= 4 && step === 4) || (combo >= 10 && step === 6)) {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(step === 0 ? 96 : 118, t);
      osc.frequency.exponentialRampToValueAtTime(48, t + 0.14);
      gain.gain.setValueAtTime(combo >= 6 ? 0.22 : 0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.19);
    }

    // Woodblock / bamboo clack on off-beats when flow is up
    if (combo >= 2 && (step === 2 || step === 6 || (combo >= 8 && step % 2 === 1))) {
      this.playFilteredNoise(0.035, 1650 + (step % 3) * 240, combo >= 8 ? 0.09 : 0.05);
    }

    // Dan bau / pentatonic pluck shimmer on higher combos
    if (combo >= 5 && (step === 0 || step === 3 || step === 5)) {
      const note = this.pentatonic[(this.beatStep + step) % this.pentatonic.length] ?? 440;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note, t);
      gain.gain.setValueAtTime(0.055, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.26);
    }
  }

  private playFilteredNoise(duration: number, freq: number, volume: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, t);
    filter.Q.value = 1.2;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(t);
    src.stop(t + duration + 0.02);
  }
}
