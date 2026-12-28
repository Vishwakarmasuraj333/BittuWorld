/**
 * Procedural Web Audio synthesizer for CITY LIFE 3D:
 * RPM-scaled engine hum, car horn, tire brake/drift screech, footsteps,
 * jumps, collisions, rain ambience, mission chimes, and cash pickup!
 */
class CityAudio {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private rainNode: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private muted = false;
  private sfxVol = 0.72;

  private ensure(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.connect(this.ctx.destination);
      this.applyVol();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensure();
  }

  public setPrefs(sfxVol: number, muted: boolean) {
    this.sfxVol = Math.max(0, Math.min(1, sfxVol));
    this.muted = muted;
    this.applyVol();
  }

  private applyVol() {
    if (!this.ctx || !this.sfxGain) return;
    this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : this.sfxVol * 0.5, this.ctx.currentTime, 0.04);
    if (this.muted) {
      this.engineGain?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      this.rainGain?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
    }
  }

  public updateEngine(active: boolean, speedRatio: number, isBike = false) {
    if (!active || this.muted) {
      if (this.engineGain && this.ctx) {
        this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      return;
    }
    const ctx = this.ensure();
    if (!ctx || !this.sfxGain) return;
    if (!this.engineOsc) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 60;
      filter.type = 'lowpass';
      filter.frequency.value = 280;
      g.gain.value = 0;
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      osc.start();
      this.engineOsc = osc;
      this.engineGain = g;
    }
    const t = ctx.currentTime;
    const base = isBike ? 92 : 52;
    const span = isBike ? 210 : 135;
    const freq = base + Math.min(1, Math.max(0, speedRatio)) * span;
    this.engineOsc.type = isBike ? 'triangle' : 'sawtooth';
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
    this.engineGain?.gain.setTargetAtTime((isBike ? 0.16 : 0.14) + speedRatio * 0.12, t, 0.08);
  }

  public playThunder() {
    const ctx = this.ensure();
    if (!ctx || this.muted || !this.sfxGain) return;
    const now = ctx.currentTime;
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * 1.4);
    const buf = ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sr * 0.42));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(520, now);
    f.frequency.exponentialRampToValueAtTime(90, now + 1.2);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.38);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
  }

  public setRain(active: boolean) {
    if (!active || this.muted) {
      if (this.rainGain && this.ctx) {
        this.rainGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
      }
      return;
    }
    const ctx = this.ensure();
    if (!ctx || !this.sfxGain) return;
    if (!this.rainNode) {
      const sr = ctx.sampleRate;
      const buf = ctx.createBuffer(1, sr * 2, sr);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        const w = Math.random() * 2 - 1;
        data[i] = (last + 0.04 * w) / 1.04;
        last = data[i];
        data[i] *= 2.2;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1400;
      const g = ctx.createGain();
      g.gain.value = 0;
      src.connect(f);
      f.connect(g);
      g.connect(this.sfxGain);
      src.start();
      this.rainNode = src;
      this.rainGain = g;
    }
    this.rainGain?.gain.setTargetAtTime(0.22, ctx.currentTime, 0.3);
  }

  private tone(freq: number, endFreq: number, dur: number, type: OscillatorType, vol: number, delay = 0) {
    const ctx = this.ensure();
    if (!ctx || this.muted || !this.sfxGain) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freq), now);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public playHorn() {
    this.tone(392, 392, 0.28, 'sawtooth', 0.2);
    this.tone(493.88, 493.88, 0.28, 'sawtooth', 0.16);
  }

  public playBrakeScreech() {
    this.tone(920, 640, 0.16, 'triangle', 0.09);
  }

  public playCrash(heavy = false) {
    this.tone(heavy ? 130 : 190, 42, heavy ? 0.34 : 0.2, 'sawtooth', heavy ? 0.32 : 0.2);
  }

  public playFootstep() {
    this.tone(105 + Math.random() * 25, 58, 0.045, 'triangle', 0.06);
  }

  public playJump() {
    this.tone(190, 420, 0.14, 'triangle', 0.18);
  }

  public playDoor() {
    this.tone(210, 90, 0.12, 'triangle', 0.22);
    this.tone(140, 75, 0.1, 'sine', 0.18, 0.06);
  }

  public playCash() {
    this.tone(880, 1175, 0.12, 'sine', 0.22);
    this.tone(1319, 1568, 0.18, 'triangle', 0.2, 0.06);
  }

  public playMissionComplete() {
    [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => {
      this.tone(n, n, 0.25, 'triangle', 0.24, i * 0.08);
    });
  }

  public playCheckpoint() {
    this.tone(587.33, 880, 0.16, 'sine', 0.22);
  }
}

export const cityAudio = new CityAudio();
