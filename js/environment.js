// 景色の設定 (季節・時間帯・天気)。タイトル画面で選び、出発のたびに決まる。
// 「おまかせ」は出発のたびにランダムに選ぶ。選んだ値は端末に保存する
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const TIMES = ['morning', 'day', 'evening', 'night'];
export const WEATHERS = ['clear', 'cloudy', 'rain', 'snow'];
const KEY = 'bousou2:env';

// 選択 (auto を含む) と、実際に使う値
export const choice = { season: 'auto', time: 'auto', weather: 'auto' };
export const ENV = { season: 'spring', time: 'day', weather: 'clear' };
try { Object.assign(choice, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* 保存不可 */ }

export function saveChoice() {
  try { localStorage.setItem(KEY, JSON.stringify(choice)); } catch (e) { /* 保存不可 */ }
}
// 「おまかせ」を実際の値に決める。雪は冬だけ、雨は冬以外 (冬の「雨」は雪にする)
export function resolveEnv() {
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  ENV.season = choice.season === 'auto' ? pick(SEASONS) : choice.season;
  ENV.time = choice.time === 'auto' ? pick(['morning', 'day', 'day', 'evening', 'night']) : choice.time;
  if (choice.weather === 'auto') {
    const r = Math.random();
    ENV.weather = r < 0.55 ? 'clear' : r < 0.8 ? 'cloudy' : ENV.season === 'winter' ? 'snow' : 'rain';
  } else ENV.weather = choice.weather;
  return ENV;
}

// 木・田畑・地面・山の色 (季節と雪)
export function palette() {
  const snow = ENV.weather === 'snow';
  const s = ENV.season;
  const P = {
    spring: {
      trees: [0xf4b6c8, 0xf7c9d6, 0xeeaec2, 0x6fae4f, 0x7fbe5c, 0x5f9d45, 0xf4b6c8, 0x8cc66a],
      fields: [0x7fa7b9, 0x8fb4c2, 0x78b04c, 0x8ec25a, 0xa9cc6a, 0x7a6a4a, 0x93bf5e, 0x6fa3b5],
      ground: [0x7fae4f, 0x8ab957, 0x96c060, 0xa3c46a], hill: 0x5f8f4c, far: 0x6a8a70,
      paddy: [0x7fa7b9, 0x8fb4c2, 0x86aebc, 0x7ea896, 0x93b8c4], farm: [0x7fa85a, 0x8c6e50, 0x94b860, 0x7a5f45], levee: 0x7fae4f,
    },
    summer: {
      trees: [0x2e5a2a, 0x3a6b30, 0x2a4f26, 0x47703a, 0x356a2c],
      fields: [0x5f9a3a, 0x6aa443, 0x7cad4a, 0x8fb653, 0xb9b45a, 0xc9b766, 0x7a6a4a, 0x5a8f6a],
      ground: [0x6f9a45, 0x7aa64c, 0x86ad55, 0x93b05a], hill: 0x46683f, far: 0x5b7360,
      paddy: [0x5f9a3a, 0x6aa443, 0x74ab47, 0x66a040, 0x7cad4a], farm: [0x5e9a3c, 0x7a5f45, 0x6aa443, 0x8a6a4a], levee: 0x6f9a45,
    },
    autumn: {
      trees: [0xc0392b, 0xd35400, 0xe67e22, 0xe1b12c, 0xb5651d, 0x9b3d2a, 0x6f7f3a, 0xd9a13b],
      fields: [0xd4b45a, 0xc9a24a, 0xdcc06a, 0x9c7e4f, 0xb89a5c, 0x7a6a4a, 0xcfb25e, 0xa88b56],
      ground: [0x8d9a52, 0x9aa25a, 0xa69f5c, 0x93935a], hill: 0x8a6a3a, far: 0x7a6e58,
      paddy: [0xd8b652, 0xcfa845, 0xe0c060, 0xc99f45, 0xa88b56], farm: [0x8c6e50, 0xb89a5c, 0x7a9a4a, 0x7a5f45], levee: 0x9a9a55,
    },
    winter: {
      trees: [0x2f4a33, 0x6b5a48, 0x5e5044, 0x3a5238, 0x7a6a58],
      fields: [0x8b7d5c, 0x9a8a6a, 0x7f7458, 0xa39678, 0x6f6a55, 0x8f8466],
      ground: [0x8a8a68, 0x949270, 0x9c9878, 0x85856a], hill: 0x5d6550, far: 0x6b7068,
      paddy: [0x9a8a6a, 0x8f8062, 0xa39476, 0x85775a], farm: [0x7a5f45, 0x6f5a44, 0x5f8a4a, 0x86694c], levee: 0x8a8060,
    },
  }[s];
  if (snow) {
    P.trees = [0xdfe6ea, 0xcfd8de, 0x55685a, 0xe8edf0];
    P.fields = [0xe9eef3, 0xdfe6ec, 0xf2f5f8];
    P.ground = [0xe9eef3, 0xe1e7ed, 0xedf1f5, 0xe4eaef];
    P.hill = 0xe2e8ee; P.far = 0xc8d0d8;
    P.paddy = [0xeef2f6, 0xe4eaef]; P.farm = [0xe9eef3, 0xdde4ea]; P.levee = 0xf2f5f8;
  }
  P.snow = snow;
  return P;
}

// 空・光・霧 (時間帯と天気)
export function skyParams() {
  const T = {
    morning: { top: 0x5b8fd6, hor: 0xf4d8bf, sun: 0xffd9a8, sunI: 1.7, hemiSky: 0xf0e4d8, hemiI: 1.35, sunDir: [-0.6, 0.35, 0.7], night: 0 },
    day: { top: 0x3d78c4, hor: 0xc9dcee, sun: 0xfff3dd, sunI: 2.2, hemiSky: 0xdfeeff, hemiI: 1.6, sunDir: [0.4, 0.8, 0.5], night: 0 },
    evening: { top: 0x3f4f92, hor: 0xf59a55, sun: 0xff9a55, sunI: 1.6, hemiSky: 0xffc7a0, hemiI: 1.05, sunDir: [0.7, 0.18, -0.6], night: 0.45 },
    night: { top: 0x040818, hor: 0x1a2440, sun: 0x8da0d8, sunI: 0.35, hemiSky: 0x3a4a78, hemiI: 0.4, sunDir: [0.3, 0.7, 0.4], night: 1 },
  }[ENV.time];
  const W = {
    clear: { gray: 0, fog: 1, cloud: 0.85, cloudN: 26, dim: 1 },
    cloudy: { gray: 0.65, fog: 2.2, cloud: 0.95, cloudN: 60, dim: 0.7 },
    rain: { gray: 0.8, fog: 3.5, cloud: 1, cloudN: 60, dim: 0.55 },
    snow: { gray: 0.75, fog: 3.2, cloud: 1, cloudN: 60, dim: 0.65 },
  }[ENV.weather];
  return { ...T, ...W };
}
