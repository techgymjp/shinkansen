// 暴走新幹線 — メイン
import * as THREE from '../vendor/three.module.min.js';
import {
  sample, trackHeight, tunnelAt, waterAt, STATIONS, LANDMARKS, RIVER_LIST, TUNNEL_LIST,
  TOTAL_KM, nextStation, overview, riverNear,
} from './route.js';
import { WATER } from './scenery-data.js';
import { World, LANE_OFF, RAIL_Y } from './world.js';
import { Traffic, CROSS_WINDOW, TRAIN_KM } from './trains.js';
import { Sound } from './audio.js';
import { Explosion } from './effects.js';
import { canvasTex, FACADE_U } from './models.js';
import { choice, ENV, saveChoice, resolveEnv, skyParams, palette } from './environment.js';
import { isNative, onBackButton, exitApp, shareNative, canShareNative } from './native.js';
import { Ads } from './ads.js';
import { t, apply as applyLang, setLang, onLangChange, nameOf, stationName, altName, getLang, LANGS } from './i18n.js';

const MAX_KMH = 603;
const $ = (id) => document.getElementById(id);

// ---------------- three.js 基本設定 ----------------
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const SKY = new THREE.Color(0xb3cde6);
const DARK = new THREE.Color(0x050505);
scene.background = SKY.clone();
scene.fog = new THREE.FogExp2(SKY.clone(), 0.00011);
const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 90000);
const hemi = new THREE.HemisphereLight(0xdfeeff, 0x5b6b45, 1.6);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff3dd, 2.2);
scene.add(sun);
scene.add(sun.target);

// 空 (グラデーションの球) と雲
const skyGeo = new THREE.SphereGeometry(80000, 32, 16);
{
  const col = [];
  const p = skyGeo.attributes.position;
  const top = new THREE.Color(0x3d78c4), hor = new THREE.Color(0xc9dcee), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 80000;
    c.copy(hor).lerp(top, Math.min(1, Math.max(0, y * 2.2)));
    col.push(c.r, c.g, c.b);
  }
  skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
}
// 時間帯と天気で空の色を塗り直す
function paintSky(topHex, horHex, gray) {
  const p = skyGeo.attributes.position, col = skyGeo.attributes.color;
  const top = new THREE.Color(topHex), hor = new THREE.Color(horHex), c = new THREE.Color();
  const g = new THREE.Color(0x9aa3ab).multiplyScalar(0.35 + 0.65 * top.getHSL({}).l * 1.6);
  top.lerp(g, gray); hor.lerp(g.clone().multiplyScalar(1.15), gray);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 80000;
    c.copy(hor).lerp(top, Math.min(1, Math.max(0, y * 2.2)));
    col.setXYZ(i, c.r, c.g, c.b);
  }
  col.needsUpdate = true;
  return hor;
}
const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
sky.renderOrder = -10;
scene.add(sky);
const cloudTex = canvasTex('cloud', 256, 128, (g, w, h) => {
  for (let i = 0; i < 14; i++) {
    const x = 40 + Math.random() * 176, y = 50 + Math.random() * 40, r = 20 + Math.random() * 30;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  }
});
const clouds = new THREE.Group();
for (let i = 0; i < 60; i++) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, fog: false, depthWrite: false, transparent: true, opacity: 0.85 }));
  const a = Math.random() * Math.PI * 2, r = 25000 + Math.random() * 30000;
  s.position.set(Math.cos(a) * r, 2500 + Math.random() * 4000, Math.sin(a) * r);
  const sc = 6000 + Math.random() * 9000;
  s.scale.set(sc, sc / 2, 1);
  clouds.add(s);
}
scene.add(clouds);
// 夜の星
const stars = (() => {
  const v = [];
  for (let i = 0; i < 900; i++) {
    const a = Math.random() * Math.PI * 2, e = Math.asin(0.08 + Math.random() * 0.92);
    v.push(Math.cos(a) * Math.cos(e) * 70000, Math.sin(e) * 70000, Math.sin(a) * Math.cos(e) * 70000);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, depthWrite: false }));
  m.renderOrder = -9;
  m.visible = false;
  return m;
})();
scene.add(stars);
// 雨と雪: カメラのまわりの箱の中で降らせ続ける
const PRECIP_N = 1800, PRECIP_R = 120, PRECIP_H = 70;
const precipPos = new Float32Array(PRECIP_N * 6);
for (let i = 0; i < PRECIP_N; i++) {
  const x = (Math.random() - 0.5) * 2 * PRECIP_R, y = Math.random() * PRECIP_H, z = (Math.random() - 0.5) * 2 * PRECIP_R;
  precipPos.set([x, y, z, x, y, z], i * 6);
}
const precipGeo = new THREE.BufferGeometry();
precipGeo.setAttribute('position', new THREE.BufferAttribute(precipPos, 3));
const rain = new THREE.LineSegments(precipGeo, new THREE.LineBasicMaterial({ color: 0xc8d4e0, transparent: true, opacity: 0.45, fog: false }));
const snowFall = new THREE.Points(precipGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.35, transparent: true, opacity: 0.9, fog: false }));
rain.frustumCulled = snowFall.frustumCulled = false;
rain.visible = snowFall.visible = false;
scene.add(rain, snowFall);
const precipOrigin = new THREE.Vector3();
function updatePrecip(dt, tunnel) {
  const on = ENV.weather === 'rain' || ENV.weather === 'snow';
  rain.visible = on && ENV.weather === 'rain' && tunnel < 0.5;
  snowFall.visible = on && ENV.weather === 'snow' && tunnel < 0.5;
  if (!rain.visible && !snowFall.visible) return;
  const isRain = rain.visible;
  // カメラの移動ぶんだけ粒をずらし、箱の外に出た粒は反対側へ戻す
  const dx = camera.position.x - precipOrigin.x, dz = camera.position.z - precipOrigin.z;
  precipOrigin.copy(camera.position);
  const fall = (isRain ? 28 : 2.2) * dt;
  // 列車が走る向きの速さで雨筋を斜めにする
  const vx = -dx / Math.max(dt, 1e-3), vz = -dz / Math.max(dt, 1e-3);
  const len = isRain ? 0.05 : 0;
  for (let i = 0; i < PRECIP_N; i++) {
    const k = i * 6;
    let x = precipPos[k] - dx, y = precipPos[k + 1] - fall, z = precipPos[k + 2] - dz;
    if (!isRain) { x += Math.sin(y * 0.3 + i) * 0.02; }
    if (y < -20) y += PRECIP_H;
    if (x > PRECIP_R) x -= 2 * PRECIP_R; else if (x < -PRECIP_R) x += 2 * PRECIP_R;
    if (z > PRECIP_R) z -= 2 * PRECIP_R; else if (z < -PRECIP_R) z += 2 * PRECIP_R;
    precipPos[k] = x; precipPos[k + 1] = y; precipPos[k + 2] = z;
    precipPos[k + 3] = x - vx * len; precipPos[k + 4] = y + (isRain ? 1.4 : 0); precipPos[k + 5] = z - vz * len;
  }
  precipGeo.attributes.position.needsUpdate = true;
  rain.position.set(camera.position.x, camera.position.y - 20, camera.position.z);
  snowFall.position.copy(rain.position);
}
// 景色の設定を空・光・霧・雲に反映する (出発のたび)
const envLight = { fog: 0.00011, hemi: 1.6, sun: 2.2, sunDir: new THREE.Vector3(3000, 6000, 4000) };
function applyEnv() {
  resolveEnv();
  const sp = skyParams();
  const hor = paintSky(sp.top, sp.hor, sp.gray);
  SKY.copy(hor);
  hemi.color.set(sp.hemiSky).lerp(new THREE.Color(0xc0c6cc), sp.gray * 0.6);
  hemi.groundColor.set(ENV.weather === 'snow' ? 0xa0a8b0 : 0x5b6b45);
  envLight.hemi = sp.hemiI * (0.75 + 0.25 * sp.dim) * (ENV.weather === 'snow' ? 1.1 : 1);
  envLight.sun = sp.sunI * sp.dim * (sp.gray > 0.5 ? 0.45 : 1);
  sun.color.set(sp.sun);
  envLight.sunDir.set(sp.sunDir[0], sp.sunDir[1], sp.sunDir[2]).normalize().multiplyScalar(8000);
  envLight.fog = 0.00011 * sp.fog * (ENV.time === 'night' ? 1.3 : 1);
  const cc = new THREE.Color(0xffffff);
  if (ENV.time === 'evening') cc.set(0xffc49a);
  if (ENV.time === 'night') cc.set(0x2a3048);
  if (sp.gray > 0.5) cc.lerp(new THREE.Color(ENV.time === 'night' ? 0x1c2030 : 0xa8adb2), 0.6);
  clouds.children.forEach((c, i) => {
    c.visible = i < sp.cloudN;
    c.material.opacity = sp.cloud;
    c.material.color.copy(cc);
  });
  envLight.stars = ENV.time === 'night' && ENV.weather === 'clear';
  FACADE_U.uNight.value = sp.night;
  farGround.material.color.set(palette().ground[1]);
  precipOrigin.copy(camera.position);
}
// 遠方の地面 (チャンクの外側)
const farGround = new THREE.Mesh(new THREE.CircleGeometry(85000, 48), new THREE.MeshLambertMaterial({ color: 0x6d8a55 }));
farGround.rotation.x = -Math.PI / 2;
farGround.position.y = -1.2;
scene.add(farGround);

const world = new World(scene);
const traffic = new Traffic(scene, world);
const sound = new Sound();

// ---------------- ゲーム状態 ----------------
const P = {
  km: 0, v: 0, lat: LANE_OFF, accel: false, pending: null, changing: null,
  booms: 0, time: 0, passed: 0, maxV: 0,
};
let state = 'title'; // title | loading | countdown | run | crash | finish | pause
let view = 'front';
let course = { from: 0, to: STATIONS.length - 1, startKm: 0, goalKm: TOTAL_KM };
let timeScale = 1;
let explosions = [];
let crashT = 0, crashPos = new THREE.Vector3();
let countT = 0;
let lastKm = 0;
let announced = new Set();
let tunnelFactor = 0;
let wasInTunnel = false;
let warnCool = 0;
let resumed = false;
let autosaveT = 0;

// ---------------- タイトル画面 ----------------
const selFrom = $('sel-from'), selTo = $('sel-to');
STATIONS.forEach((s, i) => {
  selFrom.add(new Option('', i));
  selTo.add(new Option('', i));
});
function labelStations() {
  STATIONS.forEach((s, i) => {
    const label = t('station.opt', { name: stationName(s), km: s.km.toFixed(1) });
    selFrom.options[i].text = label;
    selTo.options[i].text = label;
  });
}
selFrom.value = 0;
selTo.value = STATIONS.length - 1;
// 記録は2部門: タイム部門 (大爆発1回につき +3分) と 無事故部門 (大爆発0回のみ)
const PENALTY_SEC = 180;
const totalTime = () => P.time + P.booms * PENALTY_SEC;
const recordKey = (cat) => `bousou2:${selFrom.value}-${selTo.value}:x${$('sel-scale').value}:${cat}`;
function readRecord(cat) {
  try { return JSON.parse(localStorage.getItem(recordKey(cat)) || 'null'); } catch { return null; }
}
function loadBest() {
  const tr = readRecord('time'), c = readRecord('clean');
  const parts = [];
  if (tr) parts.push(t('best.time', { t: fmtTime(tr.time), n: tr.booms }));
  if (c) parts.push(t('best.clean', { t: fmtTime(c.time) }));
  $('best').textContent = parts.length ? t('best.prefix') + parts.join('　') : '';
}
for (const el of [selFrom, selTo, $('sel-scale')]) el.addEventListener('change', loadBest);
loadBest();

function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

$('btn-start').addEventListener('click', () => startGame());
$('btn-continue').addEventListener('click', continueGame);
// 一時停止メニューからタイトルへ戻るときも全画面広告を挟む (アプリのみ)
$('btn-save').addEventListener('click', async () => {
  saveGame();
  await Ads.showInterstitial();
  toTitle();
});
// 結果画面の「もう一度」で毎回、全画面広告を挟む (アプリのみ)
$('btn-again').addEventListener('click', async () => {
  await Ads.showInterstitial();
  $('result').hidden = true;
  startGame();
});
// 結果画面の「タイトルへ」でも全画面広告を挟む (アプリのみ)
$('btn-title').addEventListener('click', async () => {
  await Ads.showInterstitial();
  toTitle();
});
$('btn-quit').addEventListener('click', async () => {
  clearSave();
  await Ads.showInterstitial();
  toTitle();
});
$('btn-resume').addEventListener('click', togglePause);
// BGM の選曲 (自動 → 疾走 → 和風 → 夜行 → なし)。押すとその場で試し聴きできる
const BGM_MODES = ['auto', 'express', 'wafu', 'night', 'off'];
const BGM_KEY = 'bousou_bgm';
try { const v = localStorage.getItem(BGM_KEY); if (BGM_MODES.includes(v)) sound.setBgmMode(v); } catch {}
const showBgm = () => { $('btn-bgm').textContent = t('bgm.label', { name: t('bgm.' + sound.bgmMode) }); };
showBgm();
onLangChange(showBgm);
$('btn-bgm').addEventListener('click', () => {
  sound.init();
  const mode = BGM_MODES[(BGM_MODES.indexOf(sound.bgmMode) + 1) % BGM_MODES.length];
  sound.bgmStop();
  sound.setBgmMode(mode);
  if (!['auto', 'off'].includes(mode)) sound.bgmStart(); // 試し聴き
  try { localStorage.setItem(BGM_KEY, mode); } catch {}
  showBgm();
});
$('btn-pause').addEventListener('click', togglePause);
$('btn-mute').addEventListener('click', toggleMute);

// ---------------- 操作説明・はじめての運転・選択リスト ----------------
const TUTORIAL_KEY = 'bousou2:tutorial';
function tutorialSeen() {
  try { return localStorage.getItem(TUTORIAL_KEY) === '1'; } catch { return false; }
}
function closeTutorial() {
  $('tutorial').hidden = true;
  try { localStorage.setItem(TUTORIAL_KEY, '1'); } catch {}
}
$('btn-tut-ok').addEventListener('click', closeTutorial);
function closeOverlays() {
  $('controls').hidden = true;
  $('picker').hidden = true;
}
$('btn-controls').addEventListener('click', () => { $('controls').hidden = false; });
$('btn-pcontrols').addEventListener('click', () => { $('controls').hidden = false; });
$('btn-ctl-close').addEventListener('click', closeOverlays);
$('btn-picker-close').addEventListener('click', closeOverlays);
for (const id of ['controls', 'picker']) $(id).addEventListener('click', (e) => { if (e.target === $(id)) closeOverlays(); });

// 出発駅・到着駅・速度は、ブラウザ標準のリストの代わりにゲームの画面で選ぶ
// (select は値の入れ物として残し、見た目はボタンとリストにする)
const pickers = [];
// 選択リストを開く。items: [{ label, on, pick }]
function openPicker(title, items, back) {
  const list = $('picker-list');
  list.innerHTML = '';
  $('picker-title').textContent = title;
  for (const it of items) {
    const item = document.createElement('button');
    item.type = 'button';
    item.textContent = it.label;
    if (it.on) item.className = 'on';
    item.addEventListener('click', () => {
      it.pick();
      closeOverlays();
      syncPickers();
      if (back) back.focus();
    });
    list.append(item);
  }
  $('picker').hidden = false;
  const on = list.querySelector('.on');
  if (on) { on.scrollIntoView({ block: 'center' }); on.focus(); }
}
document.querySelectorAll('#title .form select').forEach((sel) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'pick';
  sel.after(btn);
  sel.classList.add('nsel');
  const title = sel.closest('label').querySelector('span');
  btn.addEventListener('click', () => {
    openPicker(title.textContent, [...sel.options].map((o) => ({
      label: o.text,
      on: o.value === sel.value,
      pick: () => { sel.value = o.value; sel.dispatchEvent(new Event('change')); },
    })), btn);
  });
  pickers.push([sel, btn]);
});
// 表示言語 (15 言語)
$('btn-lang').addEventListener('click', () => {
  openPicker(t('title.lang'), LANGS.map(([code, label]) => ({ label, on: code === getLang(), pick: () => setLang(code) })), $('btn-lang'));
});
// 景色 (季節・時間帯・天気) の選択。端末に保存する
for (const [id, k] of [['sel-season', 'season'], ['sel-tod', 'time'], ['sel-weather', 'weather']]) {
  const sel = $(id);
  sel.value = choice[k];
  if (sel.selectedIndex < 0) sel.value = 'auto';
  sel.addEventListener('change', () => { choice[k] = sel.value; saveChoice(); });
}
function syncPickers() {
  for (const [sel, btn] of pickers) {
    const o = sel.options[sel.selectedIndex];
    const text = o ? o.text : '';
    if (btn.textContent !== text) btn.textContent = text;
  }
}
syncPickers();
setInterval(syncPickers, 300); // 言語の切り替えや「続きから」で中身が変わったとき

function toTitle() {
  state = 'title';
  sound.bgmStop();
  for (const id of ['result', 'pause', 'crash', 'countdown', 'controls', 'tutorial', 'picker']) $(id).hidden = true;
  $('hud').hidden = true;
  $('touch').hidden = true;
  $('title').hidden = false;
  loadBest();
  showContinue();
  Ads.showBanner();
}

// ---------------- 中断セーブ ----------------
// セーブは1つだけ。続きから再開すると消える (危ない場面の前のセーブ・ロードのやり直しを防ぐ)
const SAVE_KEY = 'bousou2:save';
const PLAYING = ['run', 'countdown', 'crash', 'pause', 'loading'];
function readSave() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch { return null; }
}
function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch {}
}
function saveGame() {
  if (!PLAYING.includes(state) || DBG.run) return;
  const data = {
    v: 1, from: course.from, to: course.to, scale: timeScale, voice: sound.voice,
    km: P.km, time: P.time, booms: P.booms, passed: P.passed, maxV: P.maxV, savedAt: Date.now(),
  };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch {}
}
function showContinue() {
  const d = readSave();
  $('btn-continue').hidden = !d;
  if (!d) return;
  const near = STATIONS.reduce((a, b) => (Math.abs(b.km - d.km) < Math.abs(a.km - d.km) ? b : a));
  $('continue-info').textContent =
    t('cont.info', { from: stationName(STATIONS[d.from]), to: stationName(STATIONS[d.to]), near: stationName(near), km: d.km.toFixed(1), t: fmtTime(d.time + d.booms * PENALTY_SEC) });
}
function continueGame() {
  const d = readSave();
  if (!d) { showContinue(); return; }
  clearSave();
  selFrom.value = d.from;
  selTo.value = d.to;
  $('sel-scale').value = d.scale;
  $('chk-voice').checked = d.voice !== false;
  startGame(d);
}
window.addEventListener('pagehide', saveGame);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    saveGame();
    // 別アプリに切り替えたら自動で一時停止し、音も止める
    if (['run', 'countdown', 'crash'].includes(state) && !Ads.showing) togglePause();
    sound.suspend();
  } else if (!Ads.showing) {
    sound.resume();
  }
});
showContinue();

function startGame(resume) {
  closeAdOffer();
  Ads.hideBanner();
  let from = +selFrom.value, to = +selTo.value;
  if (to <= from) {
    if (from === STATIONS.length - 1) { from = 0; }
    to = STATIONS.length - 1;
    selFrom.value = from; selTo.value = to;
  }
  timeScale = +$('sel-scale').value;
  course = { from, to, startKm: STATIONS[from].km, goalKm: STATIONS[to].km };
  sound.init();
  sound.voice = $('chk-voice').checked;
  sound.bgmReset();
  Object.assign(P, { km: isNaN(DBG.start) ? course.startKm : DBG.start, v: DBG.speed, lat: LANE_OFF, accel: false, pending: null, changing: null, booms: 0, time: 0, passed: 0, maxV: 0, rewardUsed: false });
  // 続きから: 位置と記録を戻し、速度0から再出発 (周りの列車は配置し直す)
  if (resume) Object.assign(P, { km: resume.km, v: 0, booms: resume.booms, time: resume.time, passed: resume.passed, maxV: resume.maxV });
  resumed = !!resume;
  lastKm = P.km;
  announced = new Set();
  for (const e of explosions) e.dispose();
  explosions = [];
  applyEnv();
  world.clear();
  const s = sample(P.km);
  world.setOrigin(s.x, s.z);
  traffic.setPlayer(P);
  traffic.reset(P.km, course.goalKm);
  $('hud-course').textContent = `${stationName(STATIONS[from])} → ${stationName(STATIONS[to])}`;
  $('title').hidden = true;
  $('loading').textContent = '';
  state = 'loading';
  setView('front');
}

// ---------------- 入力 ----------------
const keys = new Set();
window.addEventListener('keydown', (e) => {
  // 説明や選択の画面が開いているときは、閉じる操作だけ受け付ける
  if (!$('tutorial').hidden) {
    if (['Enter', 'Space', 'Escape'].includes(e.code)) { closeTutorial(); e.preventDefault(); }
    return;
  }
  if (!$('picker').hidden || !$('controls').hidden) {
    if (e.code === 'Escape') { closeOverlays(); e.preventDefault(); }
    return;
  }
  if (e.repeat && !['ArrowUp', 'KeyW', 'Space'].includes(e.code)) return;
  keys.add(e.code);
  switch (e.code) {
    case 'ArrowRight': case 'KeyD': requestLane(-1); break;
    case 'ArrowLeft': case 'KeyA': requestLane(1); break;
    case 'KeyZ': setView('left'); break;
    case 'KeyX': setView('front'); break;
    case 'KeyC': setView('right'); break;
    case 'KeyV': setView(view === 'front' ? 'left' : view === 'left' ? 'right' : 'front'); break;
    case 'KeyH': sound.horn(); break;
    case 'KeyM': toggleMute(); break;
    case 'KeyP': case 'Escape': togglePause(); break;
    case 'Enter': if (state === 'title' && !(document.activeElement && document.activeElement.closest('button'))) startGame(); break;
  }
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());
let touchAccel = false;
const tAccel = $('t-accel');
tAccel.addEventListener('pointerdown', (e) => { touchAccel = true; tAccel.classList.add('on'); e.preventDefault(); });
for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) tAccel.addEventListener(ev, () => { touchAccel = false; tAccel.classList.remove('on'); });
$('t-left').addEventListener('pointerdown', (e) => { requestLane(1); e.preventDefault(); });
$('t-right').addEventListener('pointerdown', (e) => { requestLane(-1); e.preventDefault(); });
document.querySelectorAll('#viewtabs button').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
// 撮影・確認用: ?start=km&speed=km/h で途中から走る (記録は残さない)。Web 版だけ
const DBG = { start: NaN, speed: 0, run: false };
// web-only:start
{
  const q = new URLSearchParams(location.search);
  DBG.start = parseFloat(q.get('start'));
  DBG.speed = +(q.get('speed') || 0);
  DBG.run = q.has('start') || q.has('speed');
}
// web-only:end
const isTouch = matchMedia('(pointer: coarse)').matches || isNative;
document.body.classList.toggle('touchmode', isTouch);

// 戻るボタン (アプリ): プレイ中は一時停止、一時停止中は再開、タイトルや結果画面ではアプリを終了
onBackButton(() => {
  if (Ads.showing) return;
  if (adOffer) { declineAd(); return; }
  if (['run', 'countdown', 'crash', 'pause'].includes(state)) togglePause();
  else if (state === 'title' || state === 'finish') exitApp();
});

// 広告表示中はゲームの音を止める
Ads.setHooks({
  suspend: () => sound.suspend(),
  resume: () => sound.resume(),
  // バナーの高さだけ画面の下に余白を取り、ボタンと重ならないようにする
  bannerHeight: (h) => document.documentElement.style.setProperty('--banner-h', `${h}px`),
});
Ads.showBanner(); // 起動時はタイトル画面

// タイトル画面のビルド番号と「広告の設定」(EU など同意が必要な地域のみ)
$('build-info').textContent = window.APP_VERSION && window.APP_VERSION !== 'dev' ? window.APP_VERSION + '｜' : '';
Ads.initDone.then(() => { $('ad-privacy').hidden = !Ads.privacyOptionsRequired; });
$('ad-privacy-link').addEventListener('click', (e) => { e.preventDefault(); Ads.showPrivacyOptions(); });

function setView(v) {
  view = v;
  $('frame').className = v;
  document.querySelectorAll('#viewtabs button').forEach((b) => b.classList.toggle('on', b.dataset.view === v));
  camera.fov = v === 'front' ? 62 : 52;
  camera.updateProjectionMatrix();
}
function toggleMute() {
  sound.setMuted(!sound.muted);
  $('btn-mute').textContent = sound.muted ? '🔇' : '🔊';
  if (sound.muted) sound.stopVoice();
}
let pausedFrom = null;
function togglePause() {
  if (state === 'pause') { state = pausedFrom; $('pause').hidden = true; $('controls').hidden = true; if (state !== 'countdown') sound.bgmStart(); }
  else if (['run', 'countdown', 'crash'].includes(state)) { pausedFrom = state; state = 'pause'; $('pause').hidden = false; sound.update(0, false, 0); sound.bgmStop(); }
}

// 移った先で避けられない衝突になる切り替えは受け付けない
// (指令所は、先行列車の最後尾に近づいてから移る前提で対向列車を出しているため、早めに移ると間に合わないことがある)
const SAFE_AFTER_CROSS = 1.5; // 移り終えてから対向列車とすれ違うまでに必要な距離 (km)
function laneBlocked(c, toSign) {
  const vs = Math.max(P.v, 1) / 3600; // km/s
  const endKm = c.km + c.len;
  for (const tr of traffic.trains) {
    if (Math.sign(tr.lane) !== toSign) continue;
    if (tr.dir < 0) {
      const tv = tr.held ? 0 : -tr.v; // km/s (対向列車の v は負)
      const tail = tr.s + TRAIN_KM;
      if (tail < P.km - 0.02) continue; // もうすれ違った
      if (tr.s >= P.km) {
        const meetKm = P.km + vs * (tr.s - P.km) / (vs + tv);
        if (meetKm < endKm + SAFE_AFTER_CROSS) return 'onc';
      } else {
        // いま横ですれ違っている最中
        const clearKm = P.km + vs * (tail - P.km) / (vs + tv);
        if (clearKm > c.km - 0.05) return 'onc';
      }
    } else {
      // 渡っている間に、同じ向きの列車と横に並ぶ
      for (let i = 0; i <= 4; i++) {
        const x = P.km + (endKm - P.km) * i / 4;
        const tt = (x - P.km) / vs;
        const head = tr.s + (tr.held ? 0 : tr.v) * tt;
        if (x >= head - TRAIN_KM - 0.05 && x <= head + 0.05) return 'side';
      }
    }
  }
  return null;
}

const laneSign = () => (P.changing ? P.changing.toSign : P.pending ? P.pending.toSign : Math.sign(P.lat));
function requestLane(toSign) {
  if (state !== 'run') return;
  if (laneSign() === toSign || P.changing || P.pending) return;
  const c = traffic.nextCrossover(P.km);
  const d = c ? c.km - P.km : 99;
  if (!c || d > CROSS_WINDOW) {
    flashAlert(d < 0.6 ? t('alert.early') : t('alert.noPoint'), false, 700);
    sound.beep();
    return;
  }
  if (d < -0.06) { flashAlert(t('alert.late'), false, 700); return; }
  const block = laneBlocked(c, toSign);
  if (block) {
    flashAlert(t(block === 'onc' ? 'alert.onc' : 'alert.side'), false, 1200);
    sound.warn();
    return;
  }
  P.pending = { c, toSign };
  flashAlert(toSign < 0 ? t('alert.toUp') : t('alert.toDown'), true, 900);
}

// ---------------- HUD ----------------
let alertTimer = 0;
function flashAlert(text, good, ms = 1200) {
  const a = $('alert');
  a.textContent = text;
  a.className = 'show' + (good ? ' good' : '');
  alertTimer = ms / 1000;
}
let telopTimer = 0;
function telop(sub, main, en) {
  const tel = $('telop');
  $('telop-sub').textContent = sub;
  $('telop-main').textContent = main;
  $('telop-en').textContent = en || '';
  tel.className = '';
  void tel.offsetWidth;
  tel.className = 'show';
  telopTimer = 3.8;
}
const annQueue = [];
let annTimer = 0;
function announce(text, voice) {
  annQueue.push({ text, voice });
}

const speedo = $('speedo').getContext('2d');
function drawSpeedo(v, accel) {
  const g = speedo, W = 360, cx = W / 2, cy = W / 2, R = 160;
  g.clearRect(0, 0, W, W);
  g.fillStyle = 'rgba(10,16,24,0.82)';
  g.beginPath(); g.arc(cx, cy, R + 14, 0, Math.PI * 2); g.fill();
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25, vmax = 650;
  const ang = (x) => a0 + (a1 - a0) * (x / vmax);
  g.lineWidth = 10;
  g.strokeStyle = '#26303b';
  g.beginPath(); g.arc(cx, cy, R - 8, a0, a1); g.stroke();
  g.strokeStyle = '#ff3b2f';
  g.beginPath(); g.arc(cx, cy, R - 8, ang(MAX_KMH), a1); g.stroke();
  g.strokeStyle = '#ffb020';
  g.beginPath(); g.arc(cx, cy, R - 8, a0, ang(v)); g.stroke();
  g.fillStyle = '#cfd8e3';
  g.font = '20px DotGothic16, monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let x = 0; x <= vmax; x += 25) {
    const a = ang(x), big = x % 100 === 0;
    g.strokeStyle = big ? '#fff' : '#7c8896';
    g.lineWidth = big ? 3 : 1.5;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * (R - 22), cy + Math.sin(a) * (R - 22));
    g.lineTo(cx + Math.cos(a) * (R - (big ? 40 : 30)), cy + Math.sin(a) * (R - (big ? 40 : 30)));
    g.stroke();
    if (big) g.fillText(String(x), cx + Math.cos(a) * (R - 60), cy + Math.sin(a) * (R - 60));
  }
  // 先行列車 300km/h マーク
  const an = ang(300);
  g.fillStyle = '#7fe0ff';
  g.beginPath(); g.arc(cx + Math.cos(an) * (R + 4), cy + Math.sin(an) * (R + 4), 5, 0, Math.PI * 2); g.fill();
  const a = ang(v);
  g.strokeStyle = accel ? '#ff5a3a' : '#ffffff';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(cx - Math.cos(a) * 16, cy - Math.sin(a) * 16);
  g.lineTo(cx + Math.cos(a) * (R - 26), cy + Math.sin(a) * (R - 26));
  g.stroke();
  g.fillStyle = '#444';
  g.beginPath(); g.arc(cx, cy, 10, 0, Math.PI * 2); g.fill();
}

// ミニマップ (実際の路線形状)
const mm = $('minimap').getContext('2d');
const ov = overview(2);
let mmT = null;
const mmBg = document.createElement('canvas');
mmBg.width = 320; mmBg.height = 220;
{
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (const [x, z] of ov) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
  const sc = Math.min(296 / (maxX - minX), 180 / (maxZ - minZ));
  const ox = 12 + (296 - (maxX - minX) * sc) / 2, oz = 26 + (180 - (maxZ - minZ) * sc) / 2;
  mmT = (x, z) => [ox + (x - minX) * sc, oz + (z - minZ) * sc];
  const g = mmBg.getContext('2d');
  g.lineWidth = 3;
  g.strokeStyle = '#3c6fd8';
  g.beginPath();
  ov.forEach(([x, z], i) => { const [px, py] = mmT(x, z); i ? g.lineTo(px, py) : g.moveTo(px, py); });
  g.stroke();
  g.fillStyle = '#fff';
  for (const s of STATIONS) {
    const p = sample(s.km);
    const [px, py] = mmT(p.x, p.z);
    g.beginPath(); g.arc(px, py, 2.2, 0, Math.PI * 2); g.fill();
  }
}
// ミニマップの主要駅名 (言語を切り替えたら描き直す)
const mmBase = document.createElement('canvas');
mmBase.width = 320; mmBase.height = 220;
mmBase.getContext('2d').drawImage(mmBg, 0, 0);
function labelMinimap() {
  const g = mmBg.getContext('2d');
  g.clearRect(0, 0, 320, 220);
  g.drawImage(mmBase, 0, 0);
  g.font = 'bold 13px sans-serif';
  g.fillStyle = '#cfd8e3';
  for (const n of ['東京', '名古屋', '新大阪', '広島', '博多']) {
    const s = STATIONS.find((x) => x.name === n);
    const p = sample(s.km);
    const [px, py] = mmT(p.x, p.z);
    const label = stationName(s);
    const w = g.measureText(label).width;
    const x = Math.min(320 - w - 2, Math.max(2, px - w / 2));
    g.fillText(label, x, py + (n === '東京' || n === '名古屋' ? -8 : 16));
  }
}
function drawMinimap() {
  mm.clearRect(0, 0, 320, 220);
  mm.drawImage(mmBg, 0, 0);
  const p = sample(P.km);
  const [px, py] = mmT(p.x, p.z);
  mm.fillStyle = '#ff3b2f';
  mm.beginPath(); mm.arc(px, py, 6, 0, Math.PI * 2); mm.fill();
  mm.strokeStyle = '#fff'; mm.lineWidth = 2; mm.stroke();
  // 進捗バー
  const t = (P.km - course.startKm) / (course.goalKm - course.startKm);
  mm.fillStyle = '#26303b';
  mm.fillRect(12, 8, 296, 8);
  mm.fillStyle = '#ffb020';
  mm.fillRect(12, 8, 296 * Math.max(0, Math.min(1, t)), 8);
}

const laneTrains = $('lane-trains'), lanePoints = $('lane-points'), laneMe = $('lane-me');
function updateHud() {
  $('hud-speed').textContent = Math.round(P.v);
  $('hud-notch').textContent = P.accel ? 'P5' : 'N';
  $('hud-dist').textContent = (P.km - course.startKm).toFixed(1);
  $('hud-remain').textContent = Math.max(0, course.goalKm - P.km).toFixed(1);
  const ns = nextStation(P.km);
  sound.bgmAt(ns);
  if (ns) { $('hud-next').textContent = stationName(ns); $('hud-nextd').textContent = (ns.km - P.km).toFixed(1) + 'km'; }
  $('hud-time').textContent = fmtTime(totalTime());
  $('hud-pen').textContent = P.booms ? t('hud.pen', { n: P.booms * 3 }) : '';
  const clock = 6 * 3600 + P.time;
  $('hud-clock').textContent = `${String(Math.floor(clock / 3600) % 24).padStart(2, '0')}:${String(Math.floor(clock / 60) % 60).padStart(2, '0')}`;
  $('hud-boom').textContent = P.booms;
  drawSpeedo(P.v, P.accel && P.v < MAX_KMH);
  drawMinimap();

  // ポイント情報
  const c = traffic.nextCrossover(P.km);
  const arrow = $('pb-arrow');
  if (c) {
    const d = c.km - P.km;
    $('pb-dist').textContent = d > 0 ? `${Math.round(d * 1000)}m` : t('hud.passing');
    arrow.textContent = laneSign() > 0 ? '▶' : '◀';
    arrow.className = d <= CROSS_WINDOW && d > -0.06 ? 'go' : d < 0.6 ? 'near' : '';
    $('pb-bar').firstElementChild.style.width = `${Math.max(0, Math.min(100, (1 - d / 1.2) * 100))}%`;
  }
  // 自分の線路上の列車
  const ln = traffic.nearestOnLane(P.km, Math.sign(P.lat) || 1);
  const pt = $('pb-train');
  if (ln && ln.dist < 6) {
    const onc = ln.train.dir < 0;
    pt.innerHTML = onc ? `<span class="danger">${t('hud.onc', { d: ln.dist.toFixed(1) })}</span>` : t('hud.ahead', { d: ln.dist.toFixed(1) });
  } else pt.textContent = '';

  // 線路図
  const x = 32 + (LANE_OFF - P.lat) / (2 * LANE_OFF) * 56;
  laneMe.setAttribute('x', x - 10);
  let svg = '';
  for (const t of traffic.trains) {
    const tail = t.dir > 0 ? t.s - 0.4 : t.s;
    const d = tail - P.km;
    if (d < -0.5 || d > 3.2) continue;
    const y0 = 110 - (d / 3) * 110;
    const h = (0.4 / 3) * 110;
    const tx = t.lane > 0 ? 22 : 78;
    svg += `<rect x="${tx}" y="${(y0 - h).toFixed(1)}" width="20" height="${h.toFixed(1)}" rx="4" fill="${t.dir > 0 ? '#e8eef5' : '#ff4a3a'}"/>`;
  }
  laneTrains.innerHTML = svg;
  let ps = '';
  for (const cc of traffic.crossovers) {
    const d = cc.km - P.km;
    if (d < -0.3 || d > 3) continue;
    const y = 110 - (d / 3) * 110;
    ps += `<path d="M32 ${y.toFixed(1)} L88 ${(y - 7).toFixed(1)} M88 ${y.toFixed(1)} L32 ${(y - 7).toFixed(1)}" stroke="#ffd23a" stroke-width="3"/>`;
  }
  lanePoints.innerHTML = ps;
}

// 駅名テロップ・車掌放送・警告が重ならないよう、表示中のものの下に順に並べる
function stackMessages() {
  const band = $('telop').className === 'show' ? $('telop').firstElementChild.getBoundingClientRect() : null;
  let bottom = band ? band.bottom : 0;
  for (const id of ['announce', 'alert']) {
    const el = $(id);
    el.style.top = '';
    if (!el.classList.contains('show')) continue;
    const r = el.getBoundingClientRect();
    const hudTop = $('hud').getBoundingClientRect().top;
    if (bottom && r.top < bottom + 8) el.style.top = `${bottom + 8 - hudTop}px`;
    bottom = Math.max(bottom, el.getBoundingClientRect().bottom);
  }
}

// ---------------- 沿線案内 (車掌放送) ----------------
const EVENTS = [];
const plainName = (n) => n.replace(/[（(].*?[）)]/, '').trim();
const voiceLang = () => t('voice.lang');
for (const s of STATIONS) {
  EVENTS.push({ km: s.km - 2.0, key: 'near:' + s.name, st: s, fn: () => announce(t('ann.near', { st: stationName(s) }), t('voice.near', { kana: s.kana, name: stationName(s) })) });
}
for (const l of LANDMARKS) {
  if (l.type === 'river') continue;
  if (l.type === 'lake') {
    EVENTS.push({ km: l.km - 1.2, key: 'lm:' + l.name, fn: () => announce(t('ann.lake', { name: nameOf(l.name) }), t('voice.lake', { name: plainName(nameOf(l.name)) })) });
    continue;
  }
  const side = l.off > 0 ? 'L' : 'R';
  const lead = l.type === 'fuji' ? 22 : l.type === 'mountain' || l.type === 'mountaincastle' ? 4 : 0.9;
  EVENTS.push({ km: l.km - lead, key: 'lm:' + l.name, fn: () => announce(t('ann.see', { side: t('side.' + side), name: nameOf(l.name) }), t('voice.see', { side: t('side.' + side), name: plainName(nameOf(l.name)) })) });
}
for (const w of WATER) {
  EVENTS.push({ km: w[0] + 0.3, key: 'w:' + w[3], fn: () => announce(t('ann.water', { side: t('side.' + w[2]), name: nameOf(w[3]) }), null) });
}
for (const r of RIVER_LIST) {
  EVENTS.push({ km: r.km - r.len / 2 - 0.05, key: 'r:' + r.name, fn: () => announce(t('ann.bridge', { name: nameOf(r.name), m: Math.round(r.len * 1000).toLocaleString() }) + (r.truss ? t('ann.truss') : ''), null) });
}
for (const tn of TUNNEL_LIST) {
  if (!tn.name) continue;
  EVENTS.push({ km: tn.a - 0.02, key: 't:' + tn.name, fn: () => announce(t('ann.tunnel', { name: nameOf(tn.name), m: Math.round((tn.b - tn.a) * 1000).toLocaleString() }), null) });
}
EVENTS.sort((a, b) => a.km - b.km);

function checkEvents(prev, cur) {
  for (const e of EVENTS) {
    if (e.km > cur) break;
    if (e.km > prev && !announced.has(e.key)) {
      announced.add(e.key);
      if (e.st && (e.st.km <= course.startKm || e.st.km > course.goalKm)) continue;
      e.fn();
    }
  }
  // 駅通過テロップ
  for (const s of STATIONS) {
    if (s.km > prev && s.km <= cur && s.km > course.startKm && s.km < course.goalKm) {
      telop(t('telop.pass', { km: s.km.toFixed(1), clock: $('hud-clock').textContent }), stationName(s), altName(s));
      sound.chime();
    }
  }
}

// ---------------- 更新 ----------------
const tmp = { };
function accelRate(v) { return Math.max(3.5, 24 - v * 0.034); } // km/h/s
// アクセルを離すと惰行でゆっくり減速する (ブレーキはない)
function coastRate(v) { return 1.5 + v * 0.006; } // km/h/s

function stepRun(dt) {
  P.accel = keys.has('ArrowUp') || keys.has('KeyW') || keys.has('Space') || touchAccel;
  if (P.accel) P.v = Math.min(MAX_KMH, P.v + accelRate(P.v) * dt);
  else P.v = Math.max(0, P.v - coastRate(P.v) * dt);
  P.maxV = Math.max(P.maxV, P.v);
  const prev = P.km;
  P.km = Math.min(course.goalKm + 0.5, P.km + (P.v / 3600) * dt);
  P.time += dt;

  // 線路切替
  if (P.pending && P.km >= P.pending.c.km) {
    const c = P.pending.c;
    P.changing = { from: P.lat, toSign: P.pending.toSign, a: P.km, b: Math.max(P.km + 0.08, c.km + c.len) };
    P.pending = null;
    sound.clack();
  }
  if (P.pending && P.km > P.pending.c.km + P.pending.c.len) P.pending = null;
  if (P.changing) {
    const ch = P.changing;
    const t = Math.min(1, (P.km - ch.a) / (ch.b - ch.a));
    const s = t * t * (3 - 2 * t);
    P.lat = ch.from + (ch.toSign * LANE_OFF - ch.from) * s;
    if (t >= 1) { P.lat = ch.toSign * LANE_OFF; P.changing = null; sound.clack(); }
  }
  traffic.update(dt, P.km);
  if (!P.changing && !P.pending) traffic.ensureEscape(P.km, P.v, P.lat);
  for (const e of traffic.passEvents(P.km, P.lat)) {
    sound.passBy();
    if (e === 'same') P.passed++;
  }
  const hit = traffic.collide(P.km, P.lat);
  if (hit) { crash(hit); return; }
  checkEvents(prev, P.km);
  if (P.km >= course.goalKm) finish();
}

function crash(train) {
  state = 'crash';
  crashT = 0;
  P.booms++;
  // 接近警告は消す (大爆発の文字の後ろで点滅しないように)
  $('alert').className = '';
  alertTimer = 0;
  saveGame(); // 大破を記録してから保存 (閉じて読み込み直しても大破は消えない)
  const s = sample(P.km);
  const h = trackHeight(P.km);
  crashPos.set(s.x + s.lx * P.lat - world.origin.x, h + RAIL_Y, s.z + s.lz * P.lat - world.origin.z);
  explosions.push(new Explosion(scene, crashPos, new THREE.Vector3(s.tx, 0, s.tz)));
  traffic.remove(train);
  traffic.clearAround(P.km);
  sound.explosion();
  $('crash').hidden = false;
  $('crash-sub').textContent = t('crash.sub', { n: P.booms, v: Math.round(P.v) });
  $('flash').style.transition = 'none';
  $('flash').style.opacity = 1;
  requestAnimationFrame(() => { $('flash').style.transition = 'opacity 1.5s'; $('flash').style.opacity = 0; });
  P.v = 0;
  P.accel = false;
  P.pending = null;
  P.changing = null;
  sound.stopVoice();
}

// 大破のあと、広告を見れば 300km/h から再出発できる (アプリのみ・1 回の運転で 1 回)
let adOffer = null;
function offerAd() {
  if (!Ads.available || P.rewardUsed) return false;
  adOffer = { t: 10, waiting: false };
  $('crash').hidden = true;
  $('ac-note').textContent = '';
  $('ac-count').textContent = '10';
  $('ac-watch').disabled = false;
  $('adcont').hidden = false;
  return true;
}
function tickAdOffer(dt) {
  if (adOffer.waiting) return;
  adOffer.t -= dt;
  $('ac-count').textContent = String(Math.max(0, Math.ceil(adOffer.t)));
  if (adOffer.t <= 0) declineAd();
}
function closeAdOffer() {
  adOffer = null;
  $('adcont').hidden = true;
}
function declineAd() {
  closeAdOffer();
  respawn();
}
$('ac-skip').addEventListener('click', () => { if (adOffer && !adOffer.waiting) declineAd(); });
$('ac-watch').addEventListener('click', async () => {
  if (!adOffer || adOffer.waiting) return;
  adOffer.waiting = true;
  $('ac-watch').disabled = true;
  $('ac-note').textContent = t('ac.loading');
  const r = await Ads.showRewarded();
  if (r === 'rewarded') {
    P.rewardUsed = true;
    closeAdOffer();
    respawn(300);
  } else {
    adOffer.waiting = false;
    $('ac-watch').disabled = r === 'unavailable';
    $('ac-note').textContent = r === 'unavailable' ? t('ac.fail') : t('ac.skipped');
  }
});

function respawn(speed = 0) {
  P.lat = LANE_OFF;
  P.v = speed;
  traffic.clearAround(P.km);
  $('crash').hidden = true;
  state = 'countdown';
  countT = 2.2;
  $('countdown').hidden = false;
  $('countdown').textContent = t('cd.restart');
}

function finish() {
  state = 'finish';
  sound.bgmStop();
  clearSave();
  P.km = course.goalKm;
  const st = STATIONS[course.to];
  telop(t('telop.arrive', { t: fmtTime(totalTime()), n: P.booms }), t('telop.arriveMain', { st: stationName(st) }), altName(st));
  sound.chime();
  sound.say(t('voice.arrive', { kana: st.kana, name: stationName(st) }), voiceLang());
  const debugRun = DBG.run;
  const total = totalTime();
  const recT = readRecord('time'), recC = readRecord('clean');
  const newT = !debugRun && (!recT || total < recT.time);
  const newC = !debugRun && P.booms === 0 && (!recC || P.time < recC.time);
  try {
    if (newT) localStorage.setItem(recordKey('time'), JSON.stringify({ time: total, booms: P.booms }));
    if (newC) localStorage.setItem(recordKey('clean'), JSON.stringify({ time: P.time }));
  } catch {}
  setTimeout(() => {
    $('res-title').textContent = t('res.title', { st: stationName(st) });
    $('res-course').textContent = t('res.courseV', { from: stationName(STATIONS[course.from]), to: stationName(st), km: (course.goalKm - course.startKm).toFixed(1) });
    $('res-run').textContent = fmtTime(P.time);
    $('res-boom').textContent = t('res.boomV', { n: P.booms, p: fmtTime(P.booms * PENALTY_SEC) });
    $('res-time').textContent = fmtTime(total);
    $('res-pass').textContent = t('res.passV', { n: P.passed });
    $('res-max').textContent = `${Math.round(P.maxV)} km/h`;
    const lines = [];
    lines.push(newT ? t('res.newTime') : recT ? t('res.recTime', { t: fmtTime(recT.time) }) : '');
    if (P.booms === 0) lines.push(newC ? t('res.newClean') : recC ? t('res.recClean', { t: fmtTime(recC.time) }) : '');
    else lines.push(t('res.cleanNote'));
    $('res-record').innerHTML = lines.filter(Boolean).map((l) => `<div>${l}</div>`).join('');
    setupShare(stationName(st), total);
    $('result').hidden = false;
    Ads.showBanner();
    $('hud').hidden = true;
    $('touch').hidden = true;
  }, 2500);
}

// ---------------- 結果のシェア ----------------
// シェアで共有する URL: Web 版のゲーム (GitHub Pages)
const SHARE_URL = 'https://techgymjp.github.io/shinkansen/';
let shareText = '';
function setupShare(goalName, total) {
  const from = stationName(STATIONS[course.from]);
  const boom = P.booms === 0 ? t('share.boomZero') : t('share.boomN', { n: P.booms });
  shareText = t('share.text', { from, to: goalName, km: (course.goalKm - course.startKm).toFixed(1), t: fmtTime(total), boom, v: Math.round(P.maxV) });
  // web-only:start
  const txt = encodeURIComponent(shareText), u = encodeURIComponent(SHARE_URL);
  $('share-x').href = `https://twitter.com/intent/tweet?text=${txt}&url=${u}`;
  $('share-line').href = `https://social-plugins.line.me/lineit/share?url=${u}&text=${txt}`;
  $('share-fb').href = `https://www.facebook.com/sharer/sharer.php?u=${u}`;
  for (const id of ['share-x', 'share-line', 'share-fb']) $(id).hidden = isNative;
  // web-only:end
  $('share-text').value = `${shareText} ${SHARE_URL}`;
  // アプリでは端末の共有メニューを使う
  $('share-native').hidden = !canShareNative();
  $('share-native').textContent = isNative ? t('share.native') : t('share.other');
  $('share-copy').textContent = t('share.copy');
}
$('share-native').addEventListener('click', () => {
  shareNative({ title: t('share.appTitle'), text: shareText, url: SHARE_URL, dialogTitle: t('share.title') });
});
$('share-copy').addEventListener('click', () => {
  const text = $('share-text').value;
  const done = () => { $('share-copy').textContent = t('share.copied'); };
  const fallback = () => { $('share-text').select(); try { document.execCommand('copy'); done(); } catch { $('share-copy').textContent = t('share.selected'); } };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
  else fallback();
});

// ---------------- カメラ ----------------
const lookTarget = new THREE.Vector3();
let lookInit = false;
function updateCamera(dt) {
  const o = world.origin;
  if (state === 'crash') {
    const a = crashT * 0.35 + 0.6;
    const r = 70 + crashT * 12;
    camera.position.set(crashPos.x + Math.cos(a) * r, crashPos.y + 22 + crashT * 4, crashPos.z + Math.sin(a) * r);
    camera.lookAt(crashPos.x, crashPos.y + 6, crashPos.z);
    return;
  }
  const shake = Math.min(1, P.v / 600) * 0.03;
  if (view === 'front') {
    const ek = P.km - 0.008;
    const s = sample(ek);
    const h = trackHeight(ek);
    camera.position.set(s.x + s.lx * P.lat - o.x, h + RAIL_Y + 3.0 + (Math.random() - 0.5) * shake, s.z + s.lz * P.lat - o.z);
    const tk = P.km + 0.15;
    const t = sample(tk);
    const th = trackHeight(tk);
    let latT = P.lat;
    if (P.changing) latT = P.changing.toSign * LANE_OFF * 0.6 + P.lat * 0.4;
    const target = new THREE.Vector3(t.x + t.lx * latT - o.x, th + RAIL_Y + 1.8, t.z + t.lz * latT - o.z);
    if (!lookInit) { lookTarget.copy(target); lookInit = true; }
    lookTarget.lerp(target, Math.min(1, dt * 8));
    camera.lookAt(lookTarget);
  } else {
    const side = view === 'left' ? 1 : -1;
    const ek = P.km - 0.06;
    const s = sample(ek);
    const h = trackHeight(ek);
    camera.position.set(s.x + s.lx * (P.lat + side * 1.0) - o.x, h + RAIL_Y + 2.3 + (Math.random() - 0.5) * shake * 0.5, s.z + s.lz * (P.lat + side * 1.0) - o.z);
    const ang = 0.22;
    const dx = s.lx * side * Math.cos(ang) + s.tx * Math.sin(ang);
    const dz = s.lz * side * Math.cos(ang) + s.tz * Math.sin(ang);
    camera.lookAt(camera.position.x + dx * 100, camera.position.y - 6, camera.position.z + dz * 100);
    lookInit = false;
  }
}

function updateEnvironment(dt) {
  const camKm = view === 'front' ? P.km - 0.008 : P.km - 0.06;
  const t = state === 'crash' ? null : tunnelAt(camKm);
  let target = 0;
  if (t) target = Math.min(1, Math.min(camKm - t.a, t.b - camKm) * 1000 / 25);
  tunnelFactor += (target - tunnelFactor) * Math.min(1, dt * 10);
  if (t && !wasInTunnel) sound.tunnelIn();
  wasInTunnel = !!t;
  scene.background.copy(SKY).lerp(DARK, tunnelFactor);
  scene.fog.color.copy(SKY).lerp(DARK, tunnelFactor);
  scene.fog.density = envLight.fog + tunnelFactor * 0.006;
  hemi.intensity = envLight.hemi * (1 - tunnelFactor * 0.75);
  sun.intensity = envLight.sun * (1 - tunnelFactor);
  sky.visible = clouds.visible = tunnelFactor < 0.6;
  stars.visible = envLight.stars && tunnelFactor < 0.6;
  stars.position.copy(camera.position);
  updatePrecip(dt, tunnelFactor);
  sky.position.copy(camera.position);
  farGround.position.set(camera.position.x, -1.2, camera.position.z);
  farGround.visible = tunnelFactor < 0.6;
  clouds.position.set(camera.position.x, 0, camera.position.z);
  sun.position.copy(camera.position).add(envLight.sunDir);
  sun.target.position.copy(camera.position);
  $('speedlines').style.opacity = view === 'front' && state === 'run' ? Math.max(0, (P.v - 380) / 223) * 0.9 : 0;
  // 大爆発のときはカメラが車外に出るので、運転台・客室の窓枠を外す
  const outside = state === 'crash' || (state === 'pause' && pausedFrom === 'crash');
  if ($('frame').hidden !== outside) $('frame').hidden = outside;
  document.body.classList.toggle('crashing', outside);
}

// ---------------- メインループ ----------------
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
let hudT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (state === 'title' || state === 'pause') {
    if (state === 'title') renderTitle(dt);
    renderer.render(scene, camera);
    return;
  }
  if (state === 'loading') {
    world.update(P.km, 6);
    const total = Math.ceil((8.5) / 0.5);
    const have = world.chunks.size;
    $('countdown').hidden = false;
    $('countdown').style.fontSize = '28px';
    $('countdown').textContent = t('cd.loading', { p: Math.min(100, Math.round((have / total) * 100)) });
    if (world.ready(P.km)) {
      $('countdown').style.fontSize = '';
      state = 'countdown';
      countT = 3.6;
      $('hud').hidden = false;
      $('touch').hidden = !isTouch;
      if (!resumed && !tutorialSeen()) $('tutorial').hidden = false;
      const st = STATIONS[course.from];
      if (resumed) {
        const near = STATIONS.reduce((a, b) => (Math.abs(b.km - P.km) < Math.abs(a.km - P.km) ? b : a));
        telop(t('telop.resume', { to: stationName(STATIONS[course.to]), km: P.km.toFixed(1) }), t('telop.resumeMain'), getLang() === 'ja' ? `near ${near.en}` : `${near.name}付近`);
        sound.say(t('voice.resume', { kana: STATIONS[course.to].kana, name: stationName(STATIONS[course.to]) }), voiceLang());
      } else {
        telop(t('telop.depart', { to: stationName(STATIONS[course.to]) }), t('telop.departMain', { st: stationName(st) }), altName(st));
        sound.say(t('voice.depart', { kana: STATIONS[course.to].kana, name: stationName(STATIONS[course.to]) }), voiceLang());
      }
    }
    updateCamera(dt);
    updateEnvironment(dt);
    renderer.render(scene, camera);
    return;
  }

  const simDt = dt * timeScale;
  if (state === 'countdown') {
    if (!$('tutorial').hidden) countT = Math.max(countT, 3.6); // 説明を読み終えるまで出発しない
    countT -= dt;
    const n = Math.ceil(countT - 0.6);
    $('countdown').textContent = $('countdown').textContent === t('cd.restart') && countT > 0.6 ? t('cd.restart') : n > 0 ? String(n) : t('cd.depart');
    if (countT <= 0) { $('countdown').hidden = true; state = 'run'; sound.bgmStart(); }
    traffic.update(simDt, P.km);
  } else if (state === 'run') {
    autosaveT += dt;
    if (autosaveT > 20) { autosaveT = 0; saveGame(); }
    const steps = Math.ceil(simDt / 0.04);
    for (let i = 0; i < steps && state === 'run'; i++) stepRun(simDt / steps);
  } else if (state === 'crash') {
    crashT += dt;
    traffic.update(simDt, P.km);
    if (adOffer) tickAdOffer(dt);
    else if (crashT > 4 && !offerAd()) respawn();
  } else if (state === 'finish') {
    P.v = Math.max(0, P.v - 120 * dt);
    traffic.update(simDt, P.km);
  }
  explosions = explosions.filter((e) => { const alive = e.update(dt); if (!alive) e.dispose(); return alive; });

  // 原点の付け替え (浮動小数点誤差対策)
  const sp = sample(P.km);
  if (state !== 'crash' && Math.hypot(sp.x - world.origin.x, sp.z - world.origin.z) > 2500 && !explosions.length) {
    world.setOrigin(sp.x, sp.z);
    traffic.reposition();
  }
  world.update(P.km, timeScale > 2 ? 2 : 1);
  updateCamera(dt);
  traffic._layout(P.km, camera.position);
  updateEnvironment(dt);
  sound.update(state === 'run' || state === 'finish' ? P.v : 0, P.accel && P.v < MAX_KMH, tunnelFactor);

  // 警告
  warnCool -= dt;
  if (state === 'run') {
    const ln = traffic.nearestOnLane(P.km, Math.sign(P.lat) || 1);
    if (ln && !P.changing) {
      const onc = ln.train.dir < 0;
      const closing = onc ? (P.v + 300) / 3600 : (P.v - 300) / 3600;
      const tti = closing > 0 ? ln.dist / closing : 99;
      if (tti < 9 && ln.dist < 4) {
        if (alertTimer <= 0) { $('alert').textContent = onc ? t('alert.onc') : t('alert.ahead'); $('alert').className = 'show'; }
        if (warnCool <= 0) { sound.warn(); warnCool = tti < 4 ? 0.4 : 1.0; }
      } else if (alertTimer <= 0) $('alert').className = '';
    } else if (alertTimer <= 0) $('alert').className = '';
  }
  if (alertTimer > 0) { alertTimer -= dt; if (alertTimer <= 0) $('alert').className = ''; }
  if (telopTimer > 0) { telopTimer -= dt; if (telopTimer <= 0) $('telop').className = 'hide'; }
  if (annTimer > 0) { annTimer -= dt; if (annTimer <= 0) $('announce').className = ''; }
  else if (annQueue.length) {
    const a = annQueue.shift();
    $('announce').textContent = '🎙 ' + a.text;
    $('announce').className = 'show';
    annTimer = 3.2;
    if (a.voice) sound.say(a.voice, voiceLang());
  }
  stackMessages();
  hudT -= dt;
  if (hudT <= 0 && !$('hud').hidden) { updateHud(); hudT = 1 / 20; }
  lastKm = P.km;
  renderer.render(scene, camera);
}

// タイトル画面の背景: 東京駅付近をゆっくり流す
let titleKm = 1.0;
function renderTitle(dt) {
  titleKm += dt * 0.02;
  if (titleKm > 6) titleKm = 1.0;
  P.km = titleKm;
  P.lat = LANE_OFF;
  const sp = sample(P.km);
  if (Math.hypot(sp.x - world.origin.x, sp.z - world.origin.z) > 2500 || world.chunks.size === 0) world.setOrigin(sp.x, sp.z);
  world.update(P.km, 2);
  view = 'front';
  updateCamera(dt);
  updateEnvironment(dt);
}

// 表示言語
// 加速ボタンの文字が丸からはみ出さないよう、長い言語では小さくする
function fitAccelLabel() {
  const b = $('t-accel');
  const n = b.textContent.trim().length;
  if (n <= 4) b.style.removeProperty('font-size');
  else b.style.setProperty('font-size', n <= 6 ? '17px' : n <= 8 ? '14px' : '12px', 'important');
}
function refreshLang() {
  applyLang();
  fitAccelLabel();
  labelStations();
  labelMinimap();
  loadBest();
  showContinue();
}
onLangChange(refreshLang);
refreshLang();

// web-only:start
window.__dbg = { P, traffic, world, camera, get state() { return state; } };
// web-only:end
requestAnimationFrame(frame);
