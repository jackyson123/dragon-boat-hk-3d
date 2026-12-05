/**
 * Every sound is synthesised with the Web Audio API: the big drum, paddle
 * splashes, the wooden tick, gongs, gold chimes and a harbour ambience bed.
 * No audio files, and one mute flag silences the lot.
 */

type Ctx = AudioContext;

export class DragonSound {
  private ctx: Ctx | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambienceSource: AudioBufferSourceNode | null = null;
  private muted: boolean;

  constructor(muted: boolean) {
    this.muted = muted;
  }

  /** Must be called from a user gesture the first time. */
  resume(): void {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.62;
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this.makeNoise(this.ctx);
      this.startAmbience();
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.62, this.ctx.currentTime, 0.03);
    }
  }

  private makeNoise(ctx: Ctx): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = 0.94 * last + 0.06 * white;
      data[i] = last * 2.6;
    }
    return buffer;
  }

  private startAmbience(): void {
    if (!this.ctx || !this.master || !this.noiseBuffer) return;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 520;
    filter.Q.value = 0.5;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.12;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start();
    this.ambienceSource = source;
  }

  private noise(duration: number, frequency: number, gainValue: number, type: BiquadFilterType = "bandpass"): void {
    if (!this.ctx || !this.master || !this.noiseBuffer || this.muted) return;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = 0.8;
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainValue, now + duration * 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(now);
    source.stop(now + duration + 0.05);
  }

  private tone(
    frequency: number,
    duration: number,
    gainValue = 0.14,
    type: OscillatorType = "sine",
    delay = 0,
    glideTo?: number,
  ): void {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, now + duration * 0.85);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainValue, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  /** The big drum: heard on every beat, loudest on an accent. */
  beat(accent = false): void {
    this.tone(accent ? 96 : 82, accent ? 0.34 : 0.24, accent ? 0.42 : 0.22, "sine", 0, 46);
    this.noise(0.1, 1600, accent ? 0.1 : 0.05, "bandpass");
    if (accent) this.tone(220, 0.09, 0.05, "triangle");
  }

  stroke(perfect: boolean): void {
    this.noise(0.24, perfect ? 2400 : 1700, perfect ? 0.13 : 0.08, "highpass");
    this.tone(perfect ? 520 : 380, 0.09, 0.05, "triangle");
  }

  miss(): void {
    this.tone(190, 0.16, 0.07, "triangle", 0, 140);
  }

  collect(): void {
    [784, 1046, 1318].forEach((frequency, index) => {
      this.tone(frequency, 0.3, 0.07, "sine", index * 0.05);
    });
  }

  hazard(): void {
    this.noise(0.5, 320, 0.32, "lowpass");
    this.tone(96, 0.4, 0.16, "triangle", 0, 60);
  }

  fever(): void {
    [392, 523, 659, 784, 1046].forEach((frequency, index) => {
      this.tone(frequency, 0.45, 0.1, "sine", index * 0.07);
    });
    this.noise(0.6, 900, 0.12, "bandpass");
  }

  countdown(final: boolean): void {
    this.tone(final ? 880 : 620, final ? 0.3 : 0.14, 0.1, "sine");
  }

  finish(place: number): void {
    if (place === 1) {
      [523, 659, 784, 1046, 1318].forEach((frequency, index) => {
        this.tone(frequency, 0.7, 0.12, "sine", index * 0.11);
      });
    }
    this.noise(1.6, 1200, 0.22, "bandpass");
    this.tone(64, 1.6, 0.3, "sine", 0, 44);
    this.noise(2.2, 2600, 0.1, "highpass");
  }

  ui(): void {
    this.tone(720, 0.07, 0.05, "sine");
  }

  dispose(): void {
    this.ambienceSource?.stop();
    void this.ctx?.close();
    this.ctx = null;
    this.master = null;
    this.ambienceSource = null;
  }
}
