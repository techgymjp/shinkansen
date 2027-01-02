// 暴走新幹線 BGM 3曲。外部音源なし・WebAudio だけで鳴らす。
// メロディーは「音名:長さ(16分音符の数)」を1小節ずつ。- は休み。
const A1 = ['A4:3 C5:3 E5:4 D5:2 C5:2 D5:2', 'C5:6 A4:2 F4:4 A4:4', 'B4:3 D5:3 G5:4 F5:2 E5:2 D5:2', 'E5:8 B4:4 D5:4',
  'A4:3 C5:3 E5:4 D5:2 E5:2 G5:2', 'A5:6 G5:2 F5:4 C5:4', 'D5:3 G5:3 D5:2 B4:4 C5:2 D5:2', 'E5:8 G#4:4 B4:4'];
const B1 = ['A5:4 A5:2 G5:2 F5:4 C5:4', 'B5:4 B5:2 A5:2 G5:4 D5:4', 'C6:6 B5:2 A5:4 E5:4', 'A5:8 -:2 E5:2 G5:2 A5:2',
  'A5:4 A5:2 G5:2 F5:4 A5:4', 'B5:4 D6:4 B5:4 G5:4', 'C6:6 B5:2 G5:4 E5:4', 'G#5:4 B5:4 E5:8'];
const A2 = ['D5:4 G5:2 A5:2 Bb5:4 A5:4', 'G5:6 A5:2 G5:4 D5:4', 'Eb5:4 G5:4 Bb5:2 A5:2 G5:4', 'A5:8 D5:4 -:4',
  'D6:4 Bb5:2 A5:2 G5:4 A5:4', 'Eb5:4 G5:4 Eb5:2 D5:2 C5:4', 'D5:4 Eb5:2 D5:2 A4:4 D5:4', 'D5:12 -:4'];
const B2 = ['Bb5:12 A5:4', 'G5:10 A5:2 G5:4', 'D6:8 Bb5:4 A5:4', 'A5:12 -:4',
  'G5:8 Bb5:8', 'C6:6 Bb5:2 G5:8', 'A5:4 Bb5:2 A5:2 G5:4 Eb5:4', 'D5:12 -:4'];
const A3 = ['A4:6 C5:2 E5:8', 'D5:6 B4:2 G4:8', 'F4:4 A4:4 C5:6 D5:2', 'E5:12 -:4',
  'A5:6 G5:2 E5:4 C5:4', 'D5:6 E5:2 B4:8', 'C5:4 D5:4 F5:4 A5:4', 'G5:12 -:4'];
const B3 = ['C6:8 B5:4 A5:4', 'G5:10 E5:2 D5:4', 'E5:4 F5:4 A5:8', 'B4:8 D5:8',
  'E5:8 C5:4 A4:4', 'G4:8 B4:8', 'D5:4 F5:4 A5:4 C6:4', 'B5:12 -:4'];

export const TRACKS = {
  express: { title: 'Full Throttle', bpm: 150, level: 0.8, style: 'express', sections: [
    { chords: 'Am F G E', mel: null, drums: 1 },
    { chords: 'Am F G Em Am F G E', mel: A1, drums: 2 },
    { chords: 'F G Am Am F G C E', mel: B1, drums: 3 },
    { chords: 'F Em Dm E', mel: ['C5:8 A4:8', 'B4:8 G4:8', 'D5:6 E5:2 F5:8', 'E5:4 F5:4 G#5:4 B5:4'], drums: 0 },
    { chords: 'Am F G Em Am F G E', mel: A1, drums: 3, harm: true },
    { chords: 'F G Am Am F G C E', mel: B1, drums: 3, harm: true },
  ] },
  wafu: { title: 'Mount Fuji Line', bpm: 126, level: 0.72, style: 'wafu', sections: [
    { chords: 'Gm Eb Cm Dsus', mel: null, drums: 1 },
    { chords: 'Gm Gm Eb Dsus Gm Cm Dsus Dsus', mel: A2, lead: 'koto', drums: 2 },
    { chords: 'Eb Cm Gm Dsus Eb Cm Dsus Dsus', mel: B2, lead: 'flute', drums: 1 },
    { chords: 'Gm Eb Cm Dsus', mel: null, drums: 3 },
    { chords: 'Gm Gm Eb Dsus Gm Cm Dsus Dsus', mel: A2, lead: 'both', drums: 3 },
  ] },
  night: { title: 'Night Express', bpm: 92, level: 1, style: 'night', sections: [
    { chords: 'Fmaj7 Em7 Dm7 Cmaj7 Fmaj7 Em7 Dm7 G7', mel: A3, drums: 1 },
    { chords: 'Am7 Em7 Fmaj7 G7 Am7 Em7 Dm7 G7', mel: B3, drums: 2 },
    { chords: 'Fmaj7 Em7 Dm7 Cmaj7 Fmaj7 Em7 Dm7 G7', mel: A3, drums: 2, harm: true },
  ] },
};

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], sus: [0, 5, 7], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 7: [0, 4, 7, 10] };
const pc = (s) => PC[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0);
export const midi = (n) => pc(n) + 12 * (Number(n.slice(-1)) + 1);
export function parseChord(c) {
  const k = /^([A-G][#b]?)(.*)$/.exec(c);
  const r = (pc(k[1]) + 12) % 12;
  return { bass: r + (r < 4 ? 36 : 24) + 0, tones: QUAL[k[2]].map((q) => { let n = 60 + ((r + q) % 12); if (n > 67) n -= 12; return n; }).sort((a, b) => a - b), pcs: QUAL[k[2]].map((q) => (r + q) % 12) };
}

// 1曲を小節の配列へ展開する
export function compile(track) {
  const bars = [];
  for (const s of track.sections) {
    const cs = s.chords.split(' ');
    cs.forEach((c, i) => {
      const notes = [];
      if (s.mel) {
        let at = 0;
        for (const tok of s.mel[i].split(' ')) {
          const [n, l] = tok.split(':');
          if (n !== '-') notes.push({ at, n: midi(n), len: Number(l) });
          at += Number(l);
        }
        if (at !== 16) throw new Error(`小節の長さが16でない: ${s.mel[i]} = ${at}`);
      }
      bars.push({ ...s, chord: parseChord(c), name: c, notes, last: i === cs.length - 1 });
    });
  }
  return bars;
}

export class BgmPlayer {
  constructor(ctx, out, noiseBuf) { this.ctx = ctx; this.out = out; this.noise = noiseBuf; }
  load(id) { this.track = TRACKS[id]; this.bars = compile(this.track); this.len = this.bars.length * 16; this.step = 60 / this.track.bpm / 4; }

  // i 番目の16分音符を時刻 t に鳴らす
  tick(i, t) {
    const bar = this.bars[Math.floor(i / 16) % this.bars.length];
    this[this.track.style](bar, i % 16, t, this.step);
  }

  express(bar, b, t, s) {
    const { bass, tones } = bar.chord, d = bar.drums;
    if (d === 0) { if (b === 0) this.pad(tones, t, 16 * s, 0.05); if (b % 8 === 0) this.tone('triangle', bass + 12, t, 7 * s, 0.2); }
    else {
      if (b % 2 === 0) this.tone('sawtooth', bass + (b % 4 === 2 ? 24 : 12), t, 1.7 * s, 0.13, { lp: 900 });
      if (b === 0 && d > 1) this.pad(tones, t, 15 * s, 0.025);
      if (b % 4 === 0) this.kick(t, 0.38);
      if (b % 8 === 4 && d > 1) this.snare(t, 0.16);
      if (b % 4 === 2) this.hat(t, 0.07, 0.05);
      else if (d > 2 && b % 2 === 1) this.hat(t, 0.022, 0.025);
    }
    if (d < 2 || d > 2) this.tone('square', tones[[0, 1, 2, 1][b % 4]] + 12, t, 1.2 * s, d === 3 ? 0.018 : 0.04, { lp: 3500 });
    if (bar.last && d > 0 && b >= 12) this.snare(t, 0.06 + (b - 12) * 0.03);
    for (const n of bar.notes) if (n.at === b) {
      this.tone('sawtooth', n.n, t, n.len * s * 0.95, 0.085, { lp: 3200, vib: n.len >= 6 ? 5 : 0, hold: true });
      this.tone('square', n.n, t, n.len * s * 0.95, 0.035, { lp: 4000, det: 7, hold: true });
      if (bar.harm) this.tone('triangle', under(n.n, bar.chord), t, n.len * s * 0.9, 0.06, { hold: true });
    }
  }

  wafu(bar, b, t, s) {
    const { bass, tones } = bar.chord, d = bar.drums;
    if (b === 0 || b === 6 || b === 10) this.tone('triangle', bass + 12, t, 4 * s, 0.17);
    if (b % 2 === 0) { // 琴の分散和音
      const k = [0, 1, 2, 3, 2, 1, 2, 1][b / 2];
      this.pluck(k === 3 ? tones[0] + 12 : tones[k], t, bar.mel ? 0.05 : 0.1);
    }
    if (b === 0) this.pad(tones, t, 15 * s, 0.018);
    if (b === 0 || (d > 1 && b === 10)) this.taiko(t, 0.5);
    if (d > 1 && (b === 6 || b === 12)) this.taiko(t, 0.25, 1.5);
    if (d > 2 && (b === 3 || b === 14)) this.wood(t, 0.09);
    if (b % 4 === 2) this.hat(t, 0.035, 0.03);
    if (bar.last && b >= 12) this.taiko(t, 0.2 + (b - 12) * 0.07, 1.3);
    for (const n of bar.notes) if (n.at === b) {
      const L = n.len * s;
      if (bar.lead !== 'flute') this.pluck(n.n, t, 0.2);
      if (bar.lead !== 'koto') this.flute(n.n, t, L * 0.97, bar.lead === 'both' ? 0.07 : 0.14);
    }
  }

  night(bar, b, t0, s) {
    const t = t0 + (b % 2 ? s * 0.28 : 0), { bass, tones } = bar.chord, d = bar.drums; // 少しハネる
    if (b === 0 || b === 10) this.tone('triangle', bass + 12, t, (b ? 5 : 8) * s, 0.22);
    if (b === 7) this.tone('triangle', bass + 19, t, 2.5 * s, 0.12);
    if (b === 0 || b === 6) for (const n of tones) this.epiano(n, t, (b ? 8 : 5) * s, b ? 0.035 : 0.045);
    if (b === 0) this.pad(tones, t, 16 * s, 0.014);
    if (b === 0 || (d > 1 && b === 10)) this.kick(t, 0.26);
    if (b === 4 || b === 12) this.snare(t, d > 1 ? 0.06 : 0.035);
    if (b % 2 === 0) this.hat(t, b % 4 === 2 ? 0.03 : 0.016, 0.04);
    else if (d > 1 && b % 4 === 3) this.hat(t, 0.012, 0.03); // レールの継ぎ目のような刻み
    for (const n of bar.notes) if (n.at === b) {
      this.epiano(n.n, t, Math.max(n.len * s * 1.1, 0.5), 0.15);
      if (bar.harm) this.flute(under(n.n, bar.chord), t, n.len * s * 0.95, 0.05);
    }
  }

  // ---- 楽器 ----
  env(t, dur, gain, { a = 0.008, hold = false } = {}) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + a);
    if (hold && dur > a + 0.06) { g.gain.linearRampToValueAtTime(gain * 0.7, t + dur - 0.05); g.gain.linearRampToValueAtTime(0.0001, t + dur); }
    else g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, a + 0.02));
    g.connect(this.out);
    return g;
  }
  osc(type, n, t, end, dest, det = 0) {
    const o = this.ctx.createOscillator();
    o.type = type; o.frequency.value = 440 * 2 ** ((n - 69) / 12); o.detune.value = det;
    o.connect(dest); o.start(t); o.stop(end);
    return o;
  }
  tone(type, n, t, dur, gain, { lp = 0, det = 0, vib = 0, hold = false, a } = {}) {
    let dest = this.env(t, dur, gain, { hold, a });
    if (lp) { const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.connect(dest); dest = f; }
    const o = this.osc(type, n, t, t + dur + 0.03, dest, det);
    if (vib) this.vibrato(o, t, dur, vib);
  }
  vibrato(o, t, dur, depth) {
    const l = this.ctx.createOscillator(), g = this.ctx.createGain();
    l.frequency.value = 5.5; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(depth * 3, t + Math.min(0.5, dur));
    l.connect(g).connect(o.detune); l.start(t); l.stop(t + dur + 0.03);
  }
  pad(tones, t, dur, gain) { for (const n of tones) this.tone('sawtooth', n, t, dur, gain, { lp: 1100, hold: true, a: 0.12 }); }
  pluck(n, t, gain) {
    this.osc('triangle', n, t, t + 0.75, this.env(t, 0.7, gain, { a: 0.003 }));
    this.osc('sawtooth', n, t, t + 0.2, this.env(t, 0.16, gain * 0.35, { a: 0.002 }));
  }
  flute(n, t, dur, gain) {
    const a = Math.min(0.06, dur / 3);
    const o = this.osc('sine', n, t, t + dur + 0.03, this.env(t, dur, gain, { a, hold: true }));
    o.detune.setValueAtTime(-60, t); o.detune.linearRampToValueAtTime(0, t + a * 1.5); // 下からしゃくる
    if (dur > 0.5) this.vibrato(o, t, dur, 6);
    this.osc('triangle', n + 12, t, t + dur + 0.03, this.env(t, dur, gain * 0.15, { a, hold: true }));
    this.hiss(t, Math.min(dur, 0.15), gain * 0.12, 'bandpass', 2500);
  }
  epiano(n, t, dur, gain) {
    this.osc('sine', n, t, t + dur + 0.03, this.env(t, dur, gain));
    this.osc('triangle', n, t, t + dur + 0.03, this.env(t, dur * 0.8, gain * 0.4), 5);
    this.osc('sine', n + 24, t, t + 0.25, this.env(t, 0.2, gain * 0.2, { a: 0.002 }));
  }
  hiss(t, dur, gain, type, freq) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter();
    s.buffer = this.noise; f.type = type; f.frequency.value = freq;
    s.connect(f).connect(this.env(t, dur, gain, { a: 0.002 }));
    s.start(t, Math.random() * Math.max(0, this.noise.duration - dur - 0.1)); s.stop(t + dur + 0.02);
  }
  drop(t, f0, f1, dur, gain) {
    const o = this.ctx.createOscillator();
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.7);
    o.connect(this.env(t, dur, gain, { a: 0.002 })); o.start(t); o.stop(t + dur + 0.02);
  }
  kick(t, g) { this.drop(t, 150, 48, 0.17, g); }
  snare(t, g) { this.hiss(t, 0.13, g, 'highpass', 1800); this.drop(t, 230, 160, 0.08, g * 0.7); }
  hat(t, g, d) { this.hiss(t, d, g, 'highpass', 7000); }
  taiko(t, g, p = 1) { this.drop(t, 130 * p, 62 * p, 0.38, g); this.hiss(t, 0.05, g * 0.25, 'lowpass', 900); }
  wood(t, g) { this.drop(t, 1250, 1050, 0.05, g); }
}
// メロディーの下でいちばん近い和音の音（3半音以上離す）
function under(n, chord) { let m = n - 3; while (!chord.pcs.includes(((m % 12) + 12) % 12)) m--; return m; }
