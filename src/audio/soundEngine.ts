class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private ambientGain: GainNode | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;

  public unlock() {
    if (this.muted) return;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (this.ctx && !this.ambientSource) {
      this.startAmbientLoop(this.ctx);
    }
  }

  private startAmbientLoop(ctx: AudioContext) {
    try {
      const dur = 2.6;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.024 * w) / 1.024;
        data[i] = last * 2.1;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;

      const gain = ctx.createGain();
      gain.gain.value = this.muted ? 0 : 0.022;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();

      this.ambientSource = src;
      this.ambientGain = gain;
    } catch {
      // Ignore Web Audio ambient restrictions
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(this.muted ? 0 : 0.022, this.ctx.currentTime, 0.08);
    }
    if (!this.muted) this.unlock();
    return this.muted;
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    gainVal: number,
  ) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playTilePlace(isRoad: boolean) {
    if (isRoad) {
      this.playTone(170, 95, 0.14, 'triangle', 0.16);
      this.playTone(340, 260, 0.09, 'square', 0.05);
    } else {
      this.playTone(210, 320, 0.14, 'sine', 0.14);
    }
  }

  public playBuild() {
    this.playTone(260, 440, 0.12, 'triangle', 0.14);
    this.playTone(520, 660, 0.11, 'sine', 0.09);
  }

  public playShot(kind: 'ballista' | 'mortar' | 'frost' | 'tesla') {
    if (kind === 'ballista') {
      this.playTone(540, 220, 0.07, 'triangle', 0.05);
    } else if (kind === 'mortar') {
      this.playTone(150, 48, 0.18, 'sawtooth', 0.1);
    } else if (kind === 'frost') {
      this.playTone(760, 420, 0.14, 'sine', 0.06);
    } else {
      this.playTone(980, 310, 0.11, 'sawtooth', 0.05);
    }
  }

  public playKill(isBoss = false) {
    if (isBoss) {
      this.playTone(220, 45, 0.45, 'sawtooth', 0.18);
      this.playTone(660, 990, 0.28, 'triangle', 0.12);
    } else {
      this.playTone(460, 690, 0.09, 'sine', 0.06);
    }
  }

  public playWaveHorn() {
    this.playTone(196, 293, 0.28, 'sawtooth', 0.12);
    setTimeout(() => this.playTone(293, 392, 0.35, 'triangle', 0.11), 110);
  }

  public playRelic() {
    this.playTone(440, 660, 0.16, 'sine', 0.12);
    setTimeout(() => this.playTone(660, 880, 0.22, 'triangle', 0.11), 90);
  }

  public playOverdrive() {
    this.playTone(320, 65, 0.42, 'sawtooth', 0.2);
    this.playTone(880, 220, 0.28, 'square', 0.08);
  }

  public playHitBastion() {
    this.playTone(120, 45, 0.25, 'sawtooth', 0.18);
  }

  public playComboChime(feverMult: number) {
    const notes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const idx = Math.min(notes.length - 1, Math.max(0, Math.round((feverMult - 1) * 2.5)));
    this.playTone(notes[idx], notes[idx] * 1.02, 0.2, 'sine', 0.06);
  }
}

export const soundEngine = new SoundEngine();
