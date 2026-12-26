class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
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

  public announce(text: string): void {
    if (this.muted) return;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.rate = 0.94;
        utter.pitch = 0.78;
        utter.volume = 0.98;
        const voices = window.speechSynthesis.getVoices();
        const engMale = voices.find(
          (v) => v.lang.startsWith('en') && /male|david|mark|daniel|alex|george/i.test(v.name)
        );
        if (engMale) utter.voice = engMale;
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore speech synthesis errors on restricted browsers
      }
    }
  }

  /**
   * Plays a loud stadium crowd roar + multi-voice echoing chant of the fighter's name!
   */
  public playCrowdNameChant(chantWord: string): void {
    if (this.muted) return;
    this.playCrowdCheer();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const pitches = [0.7, 1.05, 0.85];
        pitches.forEach((pitch, idx) => {
          window.setTimeout(() => {
            if (this.muted) return;
            const u = new SpeechSynthesisUtterance(`${chantWord}! ${chantWord}! ${chantWord}!`);
            u.rate = 1.08;
            u.pitch = pitch;
            u.volume = 0.92;
            window.speechSynthesis.speak(u);
          }, 1600 + idx * 550);
        });
      } catch {
        // noop
      }
    }
  }

  public stopAnnounce(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // noop
      }
    }
  }

  public playWalkoutDrum(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.22;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(95, t);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.25);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.32, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    }
  }

  public playWhoosh(pitch = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.14);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420 * pitch, now);
    filter.frequency.exponentialRampToValueAtTime(1100 * pitch, now + 0.08);
    filter.Q.value = 1.6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);
  }

  public playHit(heavy = false, blocked = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = blocked ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(blocked ? 130 : heavy ? 145 : 185, now);
    osc.frequency.exponentialRampToValueAtTime(blocked ? 55 : 36, now + (heavy ? 0.19 : 0.12));

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(blocked ? 0.22 : heavy ? 0.55 : 0.34, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.21 : 0.13));
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);

    const len = Math.floor(ctx.sampleRate * (heavy ? 0.12 : 0.07));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = blocked ? 650 : heavy ? 2200 : 1500;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(blocked ? 0.15 : heavy ? 0.42 : 0.25, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.12 : 0.07));
    src.connect(filter).connect(nGain).connect(ctx.destination);
    src.start(now);
  }

  public playParry(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [680, 1020].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.02);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.18, now + idx * 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.02);
      osc.stop(now + 0.26);
    });
  }

  public playBell(rings = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    for (let r = 0; r < rings; r++) {
      const start = ctx.currentTime + r * 0.24;
      [880, 1320, 1765].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.22 / (i + 1), start);
        gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.85);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.9);
      });
    }
  }

  public playCrowdCheer(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 1.25);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      ch[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.linearRampToValueAtTime(1020, now + 0.55);
    filter.Q.value = 0.75;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.28);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
  }

  public playUiClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.04);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }
}

export const sfx = new SoundEngine();
