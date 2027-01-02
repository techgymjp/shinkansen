// 列車・建物・名所などの3Dモデル (すべてプロシージャル生成)
import * as THREE from '../vendor/three.module.min.js';

const texCache = new Map();
function canvasTex(key, w, h, draw, opts = {}) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  texCache.set(key, t);
  return t;
}
export { canvasTex };

// ---------- 新幹線 (架空の高速車両) ----------
export const CAR_LEN = 25;
export const NOSE_LEN = 10.5;
const CAR_W = 3.38;
const CAR_H = 3.6;
const CAR_BOTTOM = 0.55;

function carTexture(lead) {
  return canvasTex('car' + (lead ? 'L' : 'M'), 1024, 160, (g, w, h) => {
    const y = (m) => h - (m / (CAR_H + 0.2)) * h; // 高さ(m) → px
    g.fillStyle = '#f3f5f7';
    g.fillRect(0, 0, w, h);
    // 窓帯の下の青帯
    g.fillStyle = '#0b3c9c';
    g.fillRect(0, y(1.55), w, y(1.25) - y(1.55));
    g.fillStyle = '#1d5fd1';
    g.fillRect(0, y(1.12), w, y(1.04) - y(1.12));
    // 床下
    g.fillStyle = '#9aa3ab';
    g.fillRect(0, y(0.35), w, h - y(0.35));
    const px = (m) => (m / CAR_LEN) * w;
    const start = lead ? NOSE_LEN + 2.5 : 2.2;
    // 客室窓
    g.fillStyle = '#1b2330';
    for (let m = start; m < CAR_LEN - 2.5; m += 1.04) {
      g.fillRect(px(m), y(2.75), px(0.66), y(2.05) - y(2.75));
    }
    // ドア
    g.strokeStyle = '#b9c0c8';
    g.lineWidth = 2;
    for (const m of [lead ? NOSE_LEN + 0.6 : 0.6, CAR_LEN - 1.6]) {
      g.strokeRect(px(m), y(3.0), px(0.95), y(0.7) - y(3.0));
    }
    if (lead) {
      // 運転台窓
      g.fillStyle = '#0d141c';
      g.beginPath();
      g.moveTo(px(4.2), y(2.2));
      g.lineTo(px(8.6), y(3.25));
      g.lineTo(px(9.8), y(3.2));
      g.lineTo(px(9.6), y(2.2));
      g.closePath();
      g.fill();
    }
  });
}

// 断面 (スーパー楕円) を長手方向に掃引して車体を作る。
// 車体の前方は +Z。lead=true のとき前端が流線形のノーズになる。
function carGeometry(lead) {
  const ringN = 32;
  const NOSE_RINGS = 24;
  const zs = [];
  if (lead) {
    for (let i = 0; i <= NOSE_RINGS; i++) zs.push(CAR_LEN / 2 - NOSE_LEN + (NOSE_LEN * i) / NOSE_RINGS);
  }
  const bodyEnd = lead ? CAR_LEN / 2 - NOSE_LEN : CAR_LEN / 2;
  const bodyZs = [-CAR_LEN / 2, -CAR_LEN / 2 + 0.4, bodyEnd - 0.4, bodyEnd];
  const all = [...bodyZs, ...zs.slice(1)];
  const pos = [], uv = [], col = [], idx = [];
  const WHITE_UV = [0.995, 0.96]; // テクスチャの白い部分
  const cWhite = new THREE.Color(0xffffff), cBlue = new THREE.Color(0x0b3c9c), cBlue2 = new THREE.Color(0x1d5fd1);
  const cGlass = new THREE.Color(0x0d141c), cGray = new THREE.Color(0x9aa3ab), cLight = new THREE.Color(0xfff6d0);
  const rings = [];
  for (let r = 0; r < all.length; r++) {
    const z = all[r];
    let hw = CAR_W / 2, top = CAR_H, bottom = CAR_BOTTOM, n = 5, u = -1;
    if (z < -CAR_LEN / 2 + 0.4 || (!lead && z > CAR_LEN / 2 - 0.4)) { hw *= 0.96; top -= 0.08; }
    if (lead && z > bodyEnd) {
      u = (z - bodyEnd) / NOSE_LEN; // 0..1 (先端が1)
      hw = (CAR_W / 2) * Math.sqrt(Math.max(0.02, 1 - u ** 2.6)) * (1 - 0.12 * u);
      top = bottom + (CAR_H - bottom) * Math.max(0.13, 1 - u ** 0.9 * 0.87);
      if (u > 0.99) { hw *= 0.5; top = bottom + 0.5; }
      n = 3.0;
    }
    const cy = (top + bottom) / 2, hh = (top - bottom) / 2;
    rings.push({ z, hw, top, bottom });
    for (let k = 0; k <= ringN; k++) {
      const a = (k / ringN) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      const x = hw * Math.sign(c) * Math.abs(c) ** (2 / n);
      const y = cy + hh * Math.sign(s) * Math.abs(s) ** (2 / (s < 0 ? 8 : n));
      pos.push(x, y, z);
      if (u < 0) {
        uv.push((CAR_LEN / 2 - z) / CAR_LEN, y / (CAR_H + 0.2));
        col.push(1, 1, 1);
      } else {
        // ノーズは頂点色で塗る: 側面の青帯、運転台の窓、前照灯
        uv.push(...WHITE_UV);
        let cc = cWhite;
        const side = Math.abs(x) > hw * 0.6 && s > -0.6;
        const stripeY = 1.25 + 0.3 - u * 0.55;
        if (side && y > stripeY - 0.3 && y < stripeY) cc = cBlue;
        else if (side && y > stripeY - 0.42 && y < stripeY - 0.36) cc = cBlue2;
        if (u > 0.22 && u < 0.62 && s > 0.35 && Math.abs(x) < hw * 0.92) cc = cGlass;
        if (u > 0.8 && u < 0.93 && s < 0.2 && s > -0.5 && Math.abs(x) > hw * 0.3 && Math.abs(x) < hw * 0.75) cc = cLight;
        col.push(cc.r, cc.g, cc.b);
      }
    }
  }
  for (let r = 0; r < all.length - 1; r++) {
    for (let k = 0; k < ringN; k++) {
      const a = r * (ringN + 1) + k, b = a + ringN + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  // 端面をふさぐ (貫通路側はグレー)
  const cap = (r, flip, color) => {
    const base = pos.length / 3;
    const rg = rings[r];
    pos.push(0, (rg.top + rg.bottom) / 2, rg.z);
    uv.push(...WHITE_UV);
    col.push(color.r, color.g, color.b);
    for (let k = 0; k <= ringN; k++) {
      const o = (r * (ringN + 1) + k) * 3;
      pos.push(pos[o], pos[o + 1], pos[o + 2]);
      uv.push(...WHITE_UV);
      col.push(color.r, color.g, color.b);
    }
    for (let k = 0; k < ringN; k++) {
      const a = base + 1 + k;
      if (flip) idx.push(base, a, a + 1); else idx.push(base, a + 1, a);
    }
  };
  cap(0, false, cGray);
  cap(all.length - 1, true, lead ? cWhite : cGray);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

let carGeoLead, carGeoMid, carMatLead, carMatMid, bogieGeo, bogieMat, pantoGeo;
function ensureCarAssets() {
  if (carGeoLead) return;
  carGeoLead = carGeometry(true);
  carGeoMid = carGeometry(false);
  carMatLead = new THREE.MeshPhongMaterial({ map: carTexture(true), vertexColors: true, shininess: 60, specular: 0x666666 });
  carMatMid = new THREE.MeshPhongMaterial({ map: carTexture(false), vertexColors: true, shininess: 60, specular: 0x666666 });
  bogieGeo = new THREE.BoxGeometry(2.3, 0.5, 2.8);
  bogieMat = new THREE.MeshLambertMaterial({ color: 0x30343a });
  pantoGeo = new THREE.BoxGeometry(1.6, 0.5, 0.25);
}

const glowTex = () => canvasTex('glow', 128, 128, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.2, 'rgba(255,255,240,0.8)');
  gr.addColorStop(1, 'rgba(255,255,200,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
});
export { glowTex };

// 1両分のメッシュ。kind: 'lead' | 'mid' | 'tail' (tail はノーズが後ろ向き)
export function makeCar(kind) {
  ensureCarAssets();
  const grp = new THREE.Group();
  const lead = kind !== 'mid';
  const body = new THREE.Mesh(lead ? carGeoLead : carGeoMid, lead ? carMatLead : carMatMid);
  if (kind === 'tail') body.rotation.y = Math.PI;
  grp.add(body);
  // 台車: 先頭車はノーズの下を避けて客室寄りに置く
  const zs = kind === 'lead' ? [-CAR_LEN / 2 + 3, 0.5] : kind === 'tail' ? [-0.5, CAR_LEN / 2 - 3] : [-CAR_LEN / 2 + 3, CAR_LEN / 2 - 3];
  for (const z of zs) {
    const b = new THREE.Mesh(bogieGeo, bogieMat);
    b.position.set(0, 0.32, z);
    grp.add(b);
  }
  return grp;
}

// 編成 (16両)。返り値の cars[i] を外部から線路に沿って配置する。
export function makeTrain(oncoming) {
  const grp = new THREE.Group();
  const cars = [];
  for (let i = 0; i < 16; i++) {
    const car = makeCar(i === 0 ? 'lead' : i === 15 ? 'tail' : 'mid');
    if ((i === 4 || i === 12)) {
      const p = new THREE.Mesh(pantoGeo, bogieMat);
      p.position.set(0, CAR_H + 0.3, 0);
      car.add(p);
    }
    grp.add(car);
    cars.push(car);
  }
  // 前照灯 / 尾灯
  const mk = (color, size) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false,
    }));
    s.scale.set(size, size, 1);
    return s;
  };
  const head = mk(0xfff6d0, 4);
  head.position.set(0, 1.2, CAR_LEN / 2 + 0.1);
  cars[0].add(head);
  const tail = mk(0xff2020, 3);
  tail.position.set(0, 1.2, -CAR_LEN / 2 - 0.1);
  cars[15].add(tail);
  grp.userData = { cars, head, tail, oncoming };
  return grp;
}

// ---------- 建物・名所 ----------
const M = {};
function mat(color, opts = {}) {
  const k = color + JSON.stringify(opts);
  if (!M[k]) M[k] = new THREE.MeshLambertMaterial({ color, ...opts });
  return M[k];
}
export { mat };

// 寄棟屋根 (四角錐台)
function hipRoof(w, d, h, color, overhang = 1.25) {
  const g = new THREE.CylinderGeometry(0.15, Math.SQRT1_2, 1, 4, 1);
  g.rotateY(Math.PI / 4);
  const m = new THREE.Mesh(g, mat(color));
  m.scale.set(w * overhang, h, d * overhang);
  return m;
}

// 五重塔
export function makePagoda(height = 55) {
  const grp = new THREE.Group();
  const s = height / 55;
  let y = 0;
  const base = new THREE.Mesh(new THREE.BoxGeometry(16 * s, 1.5 * s, 16 * s), mat(0x9a948a));
  base.position.y = 0.75 * s;
  grp.add(base);
  y = 1.5 * s;
  for (let i = 0; i < 5; i++) {
    const w = (11 - i * 1.2) * s;
    const h = 4.6 * s;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mat(i % 2 ? 0x7a3b22 : 0x8a4428));
    body.position.y = y + h / 2;
    grp.add(body);
    const roof = hipRoof(w * 1.55, w * 1.55, 2.0 * s, 0x2e3236, 1.0);
    roof.position.y = y + h + 1.0 * s;
    grp.add(roof);
    y += h + 2.0 * s;
  }
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.35 * s, 0.5 * s, 12 * s, 6), mat(0x8a7a3a));
  spire.position.y = y + 6 * s;
  grp.add(spire);
  for (let i = 0; i < 9; i++) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.1 * s, 1.1 * s, 0.3 * s, 8), mat(0x8a7a3a));
    ring.position.y = y + 1.5 * s + i * 1.0 * s;
    grp.add(ring);
  }
  return grp;
}

// 寺の本堂 + 山門
export function makeTemple(scale = 1) {
  const grp = new THREE.Group();
  const s = scale;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(30 * s, 1.2 * s, 22 * s), mat(0xa8a296));
  plinth.position.y = 0.6 * s;
  grp.add(plinth);
  const hall = new THREE.Mesh(new THREE.BoxGeometry(22 * s, 8 * s, 15 * s), mat(0x8b5a35));
  hall.position.y = 5.2 * s;
  grp.add(hall);
  const roof = hipRoof(24 * s, 17 * s, 9 * s, 0x33383d, 1.35);
  roof.position.y = 13.5 * s;
  grp.add(roof);
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(14 * s, 0.9 * s, 0.9 * s), mat(0x2a2e33));
  ridge.position.y = 17.6 * s;
  grp.add(ridge);
  // 山門
  const gate = new THREE.Group();
  for (const x of [-4, 4]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1 * s, 7 * s, 1 * s), mat(0x9c3a1f));
    p.position.set(x * s, 3.5 * s, 0);
    gate.add(p);
  }
  const groof = hipRoof(10 * s, 4 * s, 3 * s, 0x33383d, 1.3);
  groof.position.y = 8.2 * s;
  gate.add(groof);
  gate.position.set(0, 0, 26 * s);
  grp.add(gate);
  // 境内の木
  for (const [x, z] of [[-18, -6], [18, -4], [-14, 16], [15, 18], [-22, 8]]) {
    const t = new THREE.Mesh(new THREE.SphereGeometry(4 * s, 7, 5), mat(0x2f5d2a));
    t.position.set(x * s, 6 * s, z * s);
    t.scale.y = 1.3;
    grp.add(t);
  }
  return grp;
}

// 天守閣
export function makeCastle(scale = 1, black = false) {
  const grp = new THREE.Group();
  const s = scale;
  const stone = new THREE.Mesh(new THREE.CylinderGeometry(15 * s, 21 * s, 12 * s, 4, 1), mat(0x8c867a));
  stone.rotation.y = Math.PI / 4;
  stone.position.y = 6 * s;
  grp.add(stone);
  let y = 12 * s;
  const wall = black ? 0x2a2a2a : 0xf4f2ec;
  for (let i = 0; i < 5; i++) {
    const w = (19 - i * 3) * s, d = (15 - i * 2.4) * s, h = 5 * s;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(wall));
    body.position.y = y + h / 2;
    grp.add(body);
    const roof = hipRoof(w, d, 2.6 * s, 0x3d4a52, 1.28);
    roof.position.y = y + h + 1.1 * s;
    grp.add(roof);
    if (i % 2 === 0) {
      const gable = new THREE.Mesh(new THREE.ConeGeometry(2.6 * s, 2.4 * s, 3), mat(0x3d4a52));
      gable.rotation.x = Math.PI / 2;
      gable.position.set(0, y + h + 0.6 * s, d / 2 + 0.8 * s);
      grp.add(gable);
    }
    y += h + 1.6 * s;
  }
  for (const x of [-2.6, 2.6]) {
    const sh = new THREE.Mesh(new THREE.BoxGeometry(0.6 * s, 1.4 * s, 0.6 * s), mat(0xd4af37, { emissive: 0x3a2a00 }));
    sh.position.set(x * s, y + 0.4 * s, 0);
    grp.add(sh);
  }
  return grp;
}

// 前方後円墳 (長さ length m)。+Z 側が前方部
export function makeKofun(length = 300) {
  const grp = new THREE.Group();
  const s = length / 300;
  // 周濠
  const moatShape = new THREE.Shape();
  moatShape.absarc(0, -40 * s, 115 * s, 0, Math.PI * 2, false);
  const moat1 = new THREE.Mesh(new THREE.CircleGeometry(118 * s, 40), mat(0x3d6f86));
  moat1.rotation.x = -Math.PI / 2;
  moat1.position.set(0, 0.3, -45 * s);
  grp.add(moat1);
  const moat2 = new THREE.Mesh(new THREE.PlaneGeometry(200 * s, 170 * s), mat(0x3d6f86));
  moat2.rotation.x = -Math.PI / 2;
  moat2.position.set(0, 0.32, 75 * s);
  grp.add(moat2);
  // 後円部
  const round = new THREE.Mesh(new THREE.SphereGeometry(95 * s, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x2f5a2a));
  round.scale.y = 0.3;
  round.position.set(0, 0, -45 * s);
  grp.add(round);
  // 前方部 (台形)
  const g = new THREE.CylinderGeometry(70 * s, 100 * s, 22 * s, 4, 1);
  g.rotateY(Math.PI / 4);
  const front = new THREE.Mesh(g, mat(0x2f5a2a));
  front.scale.set(1.25, 1, 1.2);
  front.position.set(0, 11 * s, 75 * s);
  grp.add(front);
  // 墳丘の木々
  const tg = new THREE.SphereGeometry(7 * s, 6, 4);
  const tm = mat(0x24481f);
  const trees = new THREE.InstancedMesh(tg, tm, 90);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 90; i++) {
    let x, z, y;
    if (i < 55) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 85 * s;
      x = Math.cos(a) * r; z = -45 * s + Math.sin(a) * r;
      y = 28.5 * s * Math.sqrt(Math.max(0, 1 - (r / (95 * s)) ** 2));
    } else {
      x = (Math.random() - 0.5) * 140 * s; z = 30 * s + Math.random() * 100 * s;
      y = 20 * s;
    }
    m4.makeTranslation(x, y + 3 * s, z);
    trees.setMatrixAt(i, m4);
  }
  grp.add(trees);
  return grp;
}

// 富士山 (実寸: 標高3776m)
export function makeFuji() {
  const pts = [];
  const H = 3776, R = 19000;
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const r = R * (1 - t) ** 1.9 + 380 * (1 - t);
    pts.push(new THREE.Vector2(Math.max(r, t < 1 ? 350 : 0), H * t));
  }
  pts.push(new THREE.Vector2(0, H - 30));
  const g = new THREE.LatheGeometry(pts, 64);
  const col = [];
  const p = g.attributes.position;
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const ang = Math.atan2(p.getZ(i), p.getX(i));
    const snowLine = 2500 + Math.sin(ang * 9) * 260 + Math.sin(ang * 23) * 120;
    if (y > snowLine) c.set(0xf6f9ff);
    else c.set(0x5d6f8c).lerp(new THREE.Color(0x6f8a72), Math.max(0, 1 - y / 1200));
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, fog: false }));
}

// 一般の山 (ギザギザの円錐)
export function makeMountain(height, radius, seed = 1, color = 0x41603c, fog = true) {
  const g = new THREE.ConeGeometry(radius, height, 14, 5, true);
  const p = g.attributes.position;
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const cache = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = p.getX(i).toFixed(1) + ',' + p.getY(i).toFixed(1) + ',' + p.getZ(i).toFixed(1);
    let j = cache.get(key);
    if (!j) { j = [(rnd() - 0.5) * radius * 0.25, (rnd() - 0.5) * height * 0.15]; cache.set(key, j); }
    const top = p.getY(i) > height / 2 - 1;
    p.setX(i, p.getX(i) + (top ? 0 : j[0]));
    p.setZ(i, p.getZ(i) + (top ? 0 : j[0] * 0.7));
    p.setY(i, p.getY(i) + (top ? 0 : j[1]) + height / 2);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, flatShading: true, fog }));
  return m;
}

// 東京タワー
export function makeTokyoTower() {
  const grp = new THREE.Group();
  const segs = [[0, 80, 45, 18], [80, 150, 18, 9], [150, 250, 9, 3], [250, 333, 3, 0.6]];
  let i = 0;
  for (const [y0, y1, r0, r1] of segs) {
    const n = Math.max(2, Math.round((y1 - y0) / 20));
    for (let k = 0; k < n; k++) {
      const a = y0 + ((y1 - y0) * k) / n, b = y0 + ((y1 - y0) * (k + 1)) / n;
      const ra = r0 + ((r1 - r0) * k) / n, rb = r0 + ((r1 - r0) * (k + 1)) / n;
      const g = new THREE.CylinderGeometry(rb, ra, b - a, 4, 1, true);
      g.rotateY(Math.PI / 4);
      const m = new THREE.Mesh(g, mat(i++ % 2 ? 0xffffff : 0xe8431f, { side: THREE.DoubleSide, wireframe: k % 2 === 0 && y0 < 150 }));
      m.position.y = (a + b) / 2;
      grp.add(m);
    }
  }
  for (const [y, w] of [[150, 24], [250, 12]]) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(w, 8, w), mat(0xdddddd));
    d.position.y = y;
    grp.add(d);
  }
  return grp;
}

export function makeKyotoTower() {
  const grp = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(70, 31, 40), mat(0xd8d8d0));
  b.position.y = 15.5;
  grp.add(b);
  const t = new THREE.Mesh(new THREE.CylinderGeometry(4, 7, 60, 16), mat(0xf6f6f6));
  t.position.y = 61;
  grp.add(t);
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(9, 8, 10, 16), mat(0xf0f0f0));
  deck.position.y = 95;
  grp.add(deck);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1, 3, 25, 12), mat(0xe33b2e));
  top.position.y = 112;
  grp.add(top);
  return grp;
}

export function makeHighrise(h = 296) {
  const grp = new THREE.Group();
  const tex = buildingTex();
  const m = new THREE.Mesh(new THREE.BoxGeometry(60, h, 60), new THREE.MeshLambertMaterial({ color: 0xc8ccd2, map: tex }));
  m.position.y = h / 2;
  grp.add(m);
  return grp;
}

// 名所の橋・鳥居
export function makeTorii(s = 1) {
  const g = new THREE.Group();
  const red = mat(0xd2391f);
  for (const x of [-4, 4]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.5 * s, 0.6 * s, 9 * s, 8), red);
    p.position.set(x * s, 4.5 * s, 0);
    g.add(p);
  }
  const k = new THREE.Mesh(new THREE.BoxGeometry(12 * s, 0.9 * s, 1 * s), mat(0x222222));
  k.position.y = 9.2 * s;
  g.add(k);
  const n = new THREE.Mesh(new THREE.BoxGeometry(10 * s, 0.6 * s, 0.7 * s), red);
  n.position.y = 7.6 * s;
  g.add(n);
  return g;
}

// 窓模様のビルテクスチャ
export function buildingTex() {
  return canvasTex('bld', 128, 256, (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    for (let y = 6; y < h; y += 14) {
      for (let x = 6; x < w; x += 16) {
        const v = 60 + Math.floor(Math.random() * 60);
        g.fillStyle = `rgb(${v},${v + 10},${v + 25})`;
        g.fillRect(x, y, 10, 8);
      }
    }
  }, { repeat: true });
}

export function signTex(text, sub, bg = '#ffffff', fg = '#111111') {
  return canvasTex('sign:' + text + sub + bg, 512, 160, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#0b3c9c';
    g.fillRect(0, h - 26, w, 10);
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.font = 'bold 72px "Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic",sans-serif';
    g.fillText(text, w / 2, 82);
    g.font = '28px sans-serif';
    g.fillText(sub, w / 2, 122);
  });
}

// ---------------- 建物の外壁 (窓を実寸で描く) ----------------
// インスタンスごとの大きさから実寸 (m) の座標を出し、階の高さ・窓の幅で窓を描く。
// 建物が大きくても窓が伸びず、屋上には窓を描かない。遠くでは細かい模様をならして、ちらつきを抑える。
// aStyle: 0 窓が並ぶビル / 1 横長の窓のオフィス / 2 ベランダのあるマンション / 3 ガラス張りの高層ビル / 4 住宅
// 夜の窓明かり (0〜1)。外壁の全マテリアルで共有する
export const FACADE_U = { uNight: { value: 0 } };
export function facadeMaterial() {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = FACADE_U.uNight;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aStyle;\nvarying vec3 vFac;\nvarying float vStyle;\nvarying float vTop;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec3 fsc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
#else
  vec3 fsc = vec3(1.0);
#endif
  vec3 flp = position * fsc;
  if (normal.y > 0.5) vFac = vec3(flp.x, flp.z, 1.0);
  else if (abs(normal.x) > 0.5) vFac = vec3(flp.z * sign(normal.x) + fsc.z * 0.5, flp.y, 0.0);
  else vFac = vec3(-flp.x * sign(normal.z) + fsc.x * 0.5, flp.y, 0.0);
  vStyle = aStyle;
  vTop = fsc.y;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vFac;
varying float vStyle;
varying float vTop;
uniform float uNight;
float fHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  vec3 fLit = vec3(0.0);
  {
    vec3 wall = diffuseColor.rgb;
    float sty = floor(vStyle + 0.5); // 補間の誤差で乱数がずれないよう整数にする
    int st = int(sty);
    if (vFac.z > 0.5) {
      // 屋上: 外壁より暗い防水面
      diffuseColor.rgb = wall * 0.62 + vec3(0.04);
    } else {
      float floorH = st == 5 ? 2.8 : st == 4 ? 2.9 : (st == 2 ? 3.0 : 3.6);
      float bay = st == 5 ? 1.82 : st == 4 ? 3.6 : (st == 2 ? 3.6 : (st == 3 ? 1.6 : 3.0));
      vec2 cell = vec2(vFac.x / bay, vFac.y / floorH);
      vec2 f = fract(cell);
      vec2 id = floor(cell);
      float h = fHash(id + sty * 13.0);
      float hc = fHash(vec2(7.0, id.y) + sty);
      vec3 glass = mix(vec3(0.13, 0.17, 0.23), vec3(0.42, 0.52, 0.63), h * 0.7);
      vec3 col = wall;
      float win = 0.0;
      if (st == 0) {
        win = step(0.18, f.x) * step(f.x, 0.82) * step(0.28, f.y) * step(f.y, 0.82);
      } else if (st == 1) {
        win = step(0.3, f.y) * step(f.y, 0.86) * (1.0 - step(0.965, f.x));
        glass = mix(vec3(0.2, 0.27, 0.34), vec3(0.5, 0.62, 0.72), hc * 0.6 + vFac.y / max(vTop, 1.0) * 0.3);
      } else if (st == 2) {
        // ベランダの手すり (明るい帯) と、奥の窓
        float rail = step(f.y, 0.3);
        win = step(0.32, f.y) * step(f.y, 0.92) * step(0.08, f.x) * step(f.x, 0.92);
        col = mix(wall, wall * 1.08 + vec3(0.03), rail);
        glass = mix(vec3(0.18, 0.2, 0.24), vec3(0.35, 0.4, 0.46), h);
      } else if (st == 3) {
        // ガラスのカーテンウォール。上ほど空を映して明るい
        float t = clamp(vFac.y / max(vTop, 1.0), 0.0, 1.0);
        col = mix(vec3(0.24, 0.32, 0.42), vec3(0.55, 0.68, 0.82), t) * (0.92 + 0.12 * hc);
        win = (1.0 - step(0.93, f.x)) * (1.0 - step(0.95, f.y));
        glass = col;
        col = wall * 0.9;
      } else if (st == 5) {
        // 昔ながらの日本家屋: 白い漆喰、焦げ茶の柱と梁、下は板張り (腰板)、窓は障子
        vec3 wood = vec3(0.24, 0.16, 0.1) * (0.9 + 0.2 * hc);
        float post = 1.0 - step(0.08, f.x) * step(f.x, 0.92);
        float beam = 1.0 - step(0.06, f.y) * step(f.y, 0.95);
        float koshi = step(f.y, 0.32);
        col = mix(wall, wood * 1.25 + vec3(0.03) * step(0.5, fract(vFac.y * 5.0)), koshi);
        col = mix(col, wood, max(post, beam));
        win = step(0.55, h) * step(0.12, f.x) * step(f.x, 0.88) * step(0.36, f.y) * step(f.y, 0.88);
        // 障子の桟
        vec2 g = fract(vec2(f.x * 4.0, f.y * 5.0));
        float kumiko = 1.0 - step(0.1, g.x) * step(0.1, g.y);
        glass = mix(vec3(0.9, 0.86, 0.74), wood * 1.4, kumiko * 0.8);
      } else {
        // 住宅: 窓はまばら
        win = step(0.22, f.x) * step(f.x, 0.78) * step(0.32, f.y) * step(f.y, 0.8) * step(0.35, h);
        glass = vec3(0.22, 0.25, 0.28);
      }
      // 1 階は店やエントランスで暗め (住宅以外)
      if (st < 4 && vFac.y < floorH) { glass = vec3(0.18, 0.19, 0.2); col = wall * 0.8; }
      vec3 pat = mix(col, glass, win);
      // 屋上の縁 (パラペット)
      pat *= 1.0 - 0.12 * step(vTop - 0.7, vFac.y);
      // 遠くでは平均の色にする (模様のちらつき防止)
      vec2 fw = fwidth(cell);
      float far = clamp(max(fw.x, fw.y) * 1.6 - 0.35, 0.0, 1.0);
      vec3 avg = st == 5 ? mix(wall, vec3(0.3, 0.2, 0.13), 0.4) : st == 3 ? mix(col, glass, 0.85) : mix(col, glass, st == 4 ? 0.12 : 0.38);
      diffuseColor.rgb = mix(pat, avg, far);
      // 夜: 一部の窓に明かりをともす
      if (uNight > 0.0) {
        float on = step(0.45, fHash(id * 1.7 + sty)) * win;
        vec3 lamp = st == 5 ? vec3(1.0, 0.78, 0.45) : mix(vec3(1.0, 0.82, 0.5), vec3(0.85, 0.92, 1.0), step(0.7, h));
        fLit = lamp * mix(on, (st >= 4 ? 0.1 : 0.3), far) * uNight * 0.9;
      }
    }
  }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance += fLit;`);
  };
  m.customProgramCacheKey = () => 'facade-v4';
  return m;
}

// 切妻屋根 (幅 1・奥行き 1・高さ 1、底面が y=0、棟は z 方向)
export function gableRoofGeometry() {
  const p = [
    // 左の斜面
    -0.5, 0, -0.5, 0, 1, -0.5, 0, 1, 0.5, -0.5, 0, -0.5, 0, 1, 0.5, -0.5, 0, 0.5,
    // 右の斜面
    0.5, 0, 0.5, 0, 1, 0.5, 0, 1, -0.5, 0.5, 0, 0.5, 0, 1, -0.5, 0.5, 0, -0.5,
    // 妻 (三角)
    -0.5, 0, 0.5, 0, 1, 0.5, 0.5, 0, 0.5,
    0.5, 0, -0.5, 0, 1, -0.5, -0.5, 0, -0.5,
  ];
  // 外から見て反時計回りになるよう、各三角形の 2 点目と 3 点目を入れ替える
  for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) [p[i + 3 + k], p[i + 6 + k]] = [p[i + 6 + k], p[i + 3 + k]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}

// 寄棟屋根 (幅 1・奥行き 1・高さ 1、底面 y=0、棟は z 方向で長さ 0.5)。軒の出は大きさで決める
export function hipRoofGeometry(ridge = 0.25) {
  const A = [-0.5, 0, -0.5], B = [0.5, 0, -0.5], C = [0.5, 0, 0.5], D = [-0.5, 0, 0.5];
  const R1 = [0, 1, -ridge], R2 = [0, 1, ridge];
  const tris = [[D, C, R2], [B, A, R1], [A, D, R2], [A, R2, R1], [C, B, R1], [C, R1, R2], [A, B, C], [A, C, D]];
  const p = [];
  for (let [a, b, c] of tris) {
    // 外向きになるよう並びをそろえる (底面は下向き)
    const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const cen = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3 - 0.3, (a[2] + b[2] + c[2]) / 3];
    if (n[0] * cen[0] + n[1] * cen[1] + n[2] * cen[2] < 0) [b, c] = [c, b];
    p.push(...a, ...b, ...c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}
