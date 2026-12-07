// WebAudio による走行音・効果音 (すべて合成)
export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.7;
    this.master.connect(ctx.destination);

    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b = 0.97 * b + 0.03 * w; // ブラウンノイズ寄り
      d[i] = w * 0.5 + b * 3;
    }
    this.noiseBuf = buf;
    const noise = () => {
      const s = ctx.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      s.start();
      return s;
    };
    // 転動音
    this.roll = ctx.createBiquadFilter();
    this.roll.type = 'lowpass';
    this.rollGain = ctx.createGain();
    this.rollGain.gain.value = 0;
    noise().connect(this.roll).connect(this.rollGain).connect(this.master);
    // 風切り音
    this.wind = ctx.createBiquadFilter();
    this.wind.type = 'bandpass';
    this.wind.Q.value = 0.6;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    noise().connect(this.wind).connect(this.windGain).connect(this.master);
    // モーター (VVVFインバータ風)
    this.motorGain = ctx.createGain();
    this.motorGain.gain.value = 0;
    const mf = ctx.createBiquadFilter();
    mf.type = 'bandpass';
    mf.frequency.value = 900;
    mf.Q.value = 0.8;
    this.motorGain.connect(this.master);
    mf.connect(this.motorGain);
    this.motors = [1, 1.5, 2.02].map((k, i) => {
      const o = ctx.createOscillator();
      o.type = i === 0 ? 'sawtooth' : 'square';
      const g = ctx.createGain();
      g.gain.value = i === 0 ? 0.5 : 0.12;
      o.connect(g).connect(mf);
      o.start();
      return { o, k };
    });
    this.tunnel = 0;
  }

  // ---------------- BGM (運転中だけ流す。音量は全体の消音に従う) ----------------
  // 4 小節 (Am - F - C - G) をくり返す、走行音の邪魔にならない程度の軽い曲
  bgmStart() {
    if (!this.ctx || this.bgmTimer) return;
    const ctx = this.ctx;
    if (!this.bgmGain) {
      this.bgmGain = ctx.createGain();
      this.bgmGain.gain.value = 0;
      this.bgmGain.connect(this.master);
    }
    this.bgmGain.gain.cancelScheduledValues(ctx.currentTime);
    this.bgmGain.gain.setTargetAtTime(0.5, ctx.currentTime, 0.6);
    this.bgmStep = 0;
    this.bgmNext = ctx.currentTime + 0.1;
    this.bgmTimer = setInterval(() => this._bgmSchedule(), 50);
  }
  bgmStop() {
    if (!this.bgmTimer) return;
    clearInterval(this.bgmTimer);
    this.bgmTimer = null;
    this.bgmGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
  }
  _bgmSchedule() {
    const ctx = this.ctx;
    if (ctx.state !== 'running') { this.bgmNext = ctx.currentTime + 0.1; return; }
    const step = 60 / 150 / 4; // 16 分音符 (テンポ 150)
    if (this.bgmNext < ctx.currentTime) this.bgmNext = ctx.currentTime + 0.05;
    while (this.bgmNext < ctx.currentTime + 0.3) {
      this._bgmTick(this.bgmStep, this.bgmNext);
      this.bgmNext += step;
      this.bgmStep = (this.bgmStep + 1) % 64;
    }
  }
  _bgmTick(i, t) {
    const CHORDS = [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62]]; // [ベース, 和音]
    const [root, ...tones] = CHORDS[Math.floor(i / 16)];
    const b = i % 16;
    if (b % 2 === 0) this._bgmNote('triangle', root + (b % 4 === 2 ? 12 : 0), t, 0.16, 0.18);
    const arp = [0, 1, 2, 1][b % 4] + (b >= 8 ? 1 : 0);
    this._bgmNote('square', tones[arp % 3] + 12 * (arp > 2 ? 2 : 1), t, 0.1, 0.035);
    if (b === 0 || b === 8) this._bgmKick(t);
    if (b % 4 === 2) this._bgmHat(t);
  }
  _bgmNote(type, midi, t, dur, gain) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.bgmGain);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  _bgmKick(t) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.3, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g).connect(this.bgmGain);
    o.start(t);
    o.stop(t + 0.18);
  }
  _bgmHat(t) {
    const ctx = this.ctx;
    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    s.connect(f).connect(g).connect(this.bgmGain);
    s.start(t, Math.random());
    s.stop(t + 0.05);
  }

  // 別アプリへの切り替えや広告の表示中は音を止める
  suspend() {
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend();
    this.stopVoice();
  }
  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.7, this.ctx.currentTime, 0.05);
  }

  // speed: km/h, accel: 力行中か, tunnel: 0..1
  update(speed, accel, tunnel) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const v = speed / 600;
    this.roll.frequency.setTargetAtTime(180 + v * 900 + tunnel * 300, t, 0.1);
    this.rollGain.gain.setTargetAtTime(Math.min(1, v * 1.2) * (0.25 + tunnel * 0.35), t, 0.1);
    this.wind.frequency.setTargetAtTime(500 + v * 2500, t, 0.1);
    this.windGain.gain.setTargetAtTime(v * v * (0.18 + tunnel * 0.25), t, 0.1);
    // VVVF: 低速域では音階的に上昇
    const f = speed < 60 ? 220 + speed * 18 : 60 + speed * 2.4;
    for (const m of this.motors) m.o.frequency.setTargetAtTime(f * m.k, t, 0.05);
    this.motorGain.gain.setTargetAtTime((accel ? 0.05 : 0.012) * Math.min(1, speed / 20 + 0.2) * (speed > 0.5 ? 1 : 0), t, 0.15);
  }

  _burst(dur, freq, q, gain, type = 'lowpass', sweepTo) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.15, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.master);
    s.start(t, Math.random());
    s.stop(t + dur + 0.1);
  }

  passBy() { this._burst(1.6, 2500, 0.7, 0.9, 'bandpass', 400); }
  tunnelIn() { this._burst(0.8, 300, 0.5, 1.2, 'lowpass', 120); }
  clack() {
    for (let i = 0; i < 2; i++) setTimeout(() => this._burst(0.12, 1800, 1.5, 0.6, 'bandpass'), i * 90);
  }

  explosion() {
    if (!this.ctx) return;
    this._burst(3.5, 1200, 0.3, 2.5, 'lowpass', 60);
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(90, t);
    o.frequency.exponentialRampToValueAtTime(25, t + 1.5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(1.4, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 2.1);
  }

  tone(freqs, dur = 0.5, type = 'sine', gain = 0.25, gap = 0.28) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    freqs.forEach((f, i) => {
      const t = ctx.currentTime + i * gap;
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(this.master);
      o.start(t);
      o.stop(t + dur + 0.05);
    });
  }
  chime() { this.tone([784, 659, 523, 659, 784, 1046], 0.6, 'sine', 0.18, 0.22); }
  beep() { this.tone([1200], 0.08, 'square', 0.08); }
  warn() { this.tone([880, 880], 0.12, 'square', 0.1, 0.16); }
  horn() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    for (const f of [466, 587]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1600;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.05);
      g.gain.setValueAtTime(0.12, t + 0.9);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
      o.connect(lp).connect(g).connect(this.master);
      o.start(t);
      o.stop(t + 1.2);
    }
  }

  // 車内放送 (音声合成)
  // アプリの WebView (Android) はブラウザの音声合成に対応していないので、アプリでは端末の読み上げ機能 (TTS) を使う
  get nativeTts() {
    const cap = window.Capacitor;
    return cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins ? cap.Plugins.TextToSpeech : null;
  }

  say(text, lang = 'ja-JP') {
    if (this.muted || !this.voice) return;
    const tts = this.nativeTts;
    if (tts) {
      tts.stop().catch(() => {}).finally(() => {
        tts.speak({ text, lang, rate: 1.05, pitch: 1.0, volume: 1.0, category: 'ambient' }).catch(() => {});
      });
      return;
    }
    if (!window.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = 1.05;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }

  stopVoice() {
    const tts = this.nativeTts;
    if (tts) tts.stop().catch(() => {});
    if (window.speechSynthesis) speechSynthesis.cancel();
  }
}
