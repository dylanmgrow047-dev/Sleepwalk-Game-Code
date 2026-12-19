import type { EntityType, GameScene } from './types';

class HorrorAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private windNode: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private droneOsc: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private started = false;
  private muted = false;
  private volume = 0.7;
  private lastHeartbeat = 0;
  private lastAmbientEvent = 0;
  private lastEntityCue: Record<string, number> = {};
  private currentScene: GameScene = 'apartment';

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.25;
      this.ambientGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public init() {
    const ctx = this.ensureContext();
    if (!ctx || this.started || !this.ambientGain) return;
    this.started = true;

    // Create looping brown/pink noise buffer for wind & room tone
    const bufferSize = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.5;
    }

    const wind = ctx.createBufferSource();
    wind.buffer = buffer;
    wind.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 240;
    filter.Q.value = 1.2;

    wind.connect(filter);
    filter.connect(this.ambientGain);
    wind.start();

    this.windNode = wind;
    this.windFilter = filter;

    // Sub-bass terror drone
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 46;
    const dGain = ctx.createGain();
    dGain.gain.value = 0.0;
    osc.connect(dGain);
    dGain.connect(this.masterGain!);
    osc.start();

    this.droneOsc = osc;
    this.droneGain = dGain;
  }

  public setSettings(muted: boolean, volume: number) {
    this.muted = muted;
    this.volume = volume;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : volume, this.ctx.currentTime, 0.05);
    }
  }

  public updateAmbient(scene: GameScene, terror: number, nowMs: number) {
    if (!this.started || !this.ctx || !this.windFilter || !this.ambientGain || !this.droneGain) return;
    this.currentScene = scene;
    const t = this.ctx.currentTime;

    if (scene === 'apartment') {
      this.windFilter.frequency.setTargetAtTime(140, t, 0.4);
      this.ambientGain.gain.setTargetAtTime(0.12, t, 0.4);
      this.droneGain.gain.setTargetAtTime(0.0, t, 0.4);
      return;
    }

    // Dream 1 soundscape shifts with Terror
    const terrorNorm = Math.max(0, Math.min(1, terror / 100));
    this.windFilter.frequency.setTargetAtTime(220 + terrorNorm * 420, t, 0.3);
    this.ambientGain.gain.setTargetAtTime(0.18 + terrorNorm * 0.28, t, 0.3);
    this.droneGain.gain.setTargetAtTime(terrorNorm > 0.35 ? (terrorNorm - 0.35) * 0.35 : 0, t, 0.3);
    if (this.droneOsc) {
      this.droneOsc.frequency.setTargetAtTime(46 - terrorNorm * 10, t, 0.5);
    }

    // Heartbeat above 30% terror
    if (terror > 30) {
      const interval = Math.max(340, 1150 - terror * 7.5);
      if (nowMs - this.lastHeartbeat > interval) {
        this.lastHeartbeat = nowMs;
        this.playHeartbeat(0.1 + terrorNorm * 0.35);
      }
    }

    // Occasional distant monastery bell or eerie creak
    if (nowMs - this.lastAmbientEvent > 11000 + Math.random() * 14000) {
      this.lastAmbientEvent = nowMs;
      if (Math.random() < 0.55) {
        this.playDistantBell(terrorNorm);
      } else {
        this.playCreak();
      }
    }
  }

  private playHeartbeat(gainAmt: number) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const beat = (offset: number, freq: number, amp: number) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.14);
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(amp, now + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.18);
    };
    beat(0, 65, gainAmt);
    beat(0.18, 55, gainAmt * 0.7);
  }

  private playDistantBell(terrorNorm: number) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const base = terrorNorm > 0.5 ? 185 : 220;
    [1, 2.02, 3.01].forEach((mult, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.value = base * mult;
      const amp = 0.05 / (idx + 1);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(amp, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 3.8);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 4.0);
    });
  }

  private playCreak() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.linearRampToValueAtTime(62, now + 0.45);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.04, now + 0.1);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.55);
  }

  public playFootstep(sprinting: boolean, crouching: boolean, onCloud: boolean) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = onCloud ? 70 : this.currentScene === 'apartment' ? 115 : 140;
    osc.frequency.setValueAtTime(baseFreq + Math.random() * 25, now);
    osc.frequency.exponentialRampToValueAtTime(35, now + 0.07);
    const amp = crouching ? 0.025 : sprinting ? 0.11 : 0.06;
    g.gain.setValueAtTime(amp, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playPickup(isEgg: boolean) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const notes = isEgg ? [392, 523.25, 659.25] : [440, 587.33];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.001, now + i * 0.07);
      g.gain.linearRampToValueAtTime(0.12, now + i * 0.07 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.65);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.7);
    });
  }

  public playMouthFeed() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    // Wet crunch + eerie choir chord
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.4);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.46);

    [220, 261.63, 329.63].forEach((f) => {
      const o2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      o2.type = 'triangle';
      o2.frequency.value = f;
      g2.gain.setValueAtTime(0.001, now + 0.2);
      g2.gain.linearRampToValueAtTime(0.08, now + 0.35);
      g2.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
      o2.connect(g2);
      g2.connect(this.masterGain!);
      o2.start(now + 0.2);
      o2.stop(now + 1.9);
    });
  }

  public playDoorUnlock() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.55);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 400;
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  public playJumpscare() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    [138, 146, 311, 587].forEach((freq) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.65, now + 0.6);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 0.7);
    });
  }

  public playFall() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.8);
    g.gain.setValueAtTime(0.15, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.9);
  }

  public playEntityCue(id: string, type: EntityType, distance: number, nowMs: number) {
    if (distance > 22) return;
    const cooldown = type === 'eye_spider' ? 900 : type === 'stone_statue' ? 1400 : 2200;
    if (nowMs - (this.lastEntityCue[id] ?? 0) < cooldown) return;
    this.lastEntityCue[id] = nowMs;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const vol = Math.max(0.02, (1 - distance / 22) * 0.16);

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    if (type === 'eye_spider') {
      // Rapid scratching clicks
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(680 + Math.random() * 240, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.09);
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.12);
    } else if (type === 'stone_statue') {
      // Stone cracking
      osc.type = 'square';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.18);
      g.gain.setValueAtTime(vol * 1.2, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.22);
    } else if (type === 'black_slug') {
      // Low wet drone
      osc.type = 'sine';
      osc.frequency.setValueAtTime(68, now);
      osc.frequency.linearRampToValueAtTime(52, now + 0.55);
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.62);
    } else {
      // Cloud Man / Hollow Monk eerie whisper tone
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240 + Math.random() * 80, now);
      osc.frequency.linearRampToValueAtTime(160, now + 0.45);
      g.gain.setValueAtTime(vol * 0.7, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.52);
    }
  }
}

export const audioEngine = new HorrorAudioEngine();
