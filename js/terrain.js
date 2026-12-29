// アイランドの地形 (マイクラ版と同じデータ・同じ計算)。1ブロック=1
// 地形データ: 1マス=4ブロック、2000x2000マス。x=(経度-50)*80, z=(緯度-50)*80
const N = 2000, CELL = 4, HALF = 4000;
export const SEA = 62, FLOOR = -60;
export const SPAWN = { x: 114, y: 65, z: 2730 }; // 南の浜 (緯度84.1 経度51.4)
export const ARK_BIOME = ["ocean", "river", "beach", "grassland", "jungle", "redwood", "swamp", "snow", "volcano", "mountain"];
export const BIOME_JA = { ocean: "海", river: "川", beach: "浜", grassland: "草原", jungle: "ジャングル", redwood: "レッドウッド", swamp: "沼地", snow: "雪山", volcano: "火山", mountain: "山" };

let MAP = null;
export async function loadMap(url) {
  const img = await new Promise((ok, ng) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ng; i.src = url; });
  const c = document.createElement("canvas"); c.width = N; c.height = N;
  const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, N, N).data;
  MAP = new Int16Array(N * N);
  for (let i = 0; i < N * N; i++) MAP[i] = d[i * 4] | (d[i * 4 + 1] << 8);
}
function cell(gx, gz) {
  if (gx < 0 || gz < 0 || gx >= N || gz >= N) return (FLOOR + 64) | (1 << 9);
  return MAP[gz * N + gx];
}
const H = (v) => (v & 511) - 64, W = (v) => (v >> 9) & 3, B = (v) => (v >> 11) & 15;
export function hash(x, z) {
  let h = (x * 374761393 + z * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function hash3(x, z, s) {
  let h = (x * 374761393 + z * 668265263 + s * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// なめらかな地形: 4mのマスの高さを、なめらかにつないだ面にする
export const VS = 1;
const hCache = new Map();
// 格子点 (1m おき) の高さ・水・バイオーム
function gridPt(ix, iz) {
  const key = ix * 100003 + iz;
  let r = hCache.get(key);
  if (r) return r;
  const fx = (ix + HALF) / CELL - 0.5, fz = (iz + HALF) / CELL - 0.5;
  const gx = Math.floor(fx), gz = Math.floor(fz), tx = fx - gx, tz = fz - gz;
  const C = [cell(gx, gz), cell(gx + 1, gz), cell(gx, gz + 1), cell(gx + 1, gz + 1)];
  const sx = tx * tx * (3 - 2 * tx), sz = tz * tz * (3 - 2 * tz);
  const Wt = [(1 - sx) * (1 - sz), sx * (1 - sz), (1 - sx) * sz, sx * sz];
  let h = 0, wl = -1e9, riv = 0;
  for (let k = 0; k < 4; k++) {
    h += H(C[k]) * Wt[k];
    const w = W(C[k]);
    if (w === 1 || H(C[k]) < SEA) wl = Math.max(wl, SEA);
    else if (w === 2) { wl = Math.max(wl, H(C[k]) + 2); riv += Wt[k]; }
  }
  // 小さなでこぼこ (2つの大きさ)
  const n1 = vnoise(ix / 9, iz / 9) - 0.5, n2 = vnoise(ix / 3.1 + 17, iz / 3.1) - 0.5;
  h += (n1 * 1.4 + n2 * 0.35) * (1 - riv);
  const near = cell(Math.round(fx + (hash(ix + 7, iz) - 0.5) * 1.6), Math.round(fz + (hash(ix, iz + 7) - 0.5) * 1.6));
  // 色を混ぜるためにまわりのバイオームの割合も持つ
  r = { g: Math.max(FLOOR + 1, h + 1), wl, biome: B(near), C, Wt, riv };
  if (hCache.size > 600000) hCache.clear();
  hCache.set(key, r);
  return r;
}
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}
// 地面の高さ (三角形と同じ分け方で)
export function groundY(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const a = gridPt(ix, iz).g, b = gridPt(ix + 1, iz).g, c = gridPt(ix, iz + 1).g, d = gridPt(ix + 1, iz + 1).g;
  if (fx + fz < 1) return a + (b - a) * fx + (c - a) * fz;
  return d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}
// 前と同じ形で返す: 地面の上 = h + 1、wl は水面の基準 (水面 = wl + 0.88)
export function sampleColumn(x, z) {
  const p = gridPt(Math.round(x), Math.round(z));
  return { h: groundY(x, z) - 1, wl: p.wl, biome: p.biome };
}
export function biomeAt(x, z) {
  if (Math.abs(x) > HALF || Math.abs(z) > HALF) return "ocean";
  return ARK_BIOME[gridPt(Math.round(x), Math.round(z)).biome] ?? "jungle";
}
export const latlon = (x, z) => [z / 80 + 50, x / 80 + 50];

// ---- ブロックの種類 (自前の16x16の絵) ----
export const BLK = { grass: 0, dirt: 1, sand: 2, gravel: 3, clay: 4, mud: 5, snow: 6, stone: 7, andesite: 8, basalt: 9, blackstone: 10, tuff: 11, coarse: 12, podzol: 13, moss: 14 };
// [上, 横, 下]
const FACES = [[0, 16, 1], [1, 1, 1], [2, 2, 2], [3, 3, 3], [4, 4, 4], [5, 5, 5], [6, 17, 1], [7, 7, 7], [8, 8, 8], [9, 9, 9], [10, 10, 10], [11, 11, 11], [12, 12, 12], [13, 18, 1], [14, 14, 14]];
export const WATER_TILE = 19;
export function surface(b, h, wl, steep, x, z) {
  const r = hash(x * 3 + 1, z * 3 + 2), K = BLK;
  if (wl > h) {
    if (b === 6) return [K.mud, K.dirt];
    if (wl - h > 12) return [r < 0.7 ? K.gravel : K.clay, K.gravel];
    return [r < 0.75 ? K.sand : K.gravel, K.sand];
  }
  if (b === 7) return [steep && r < 0.25 ? K.stone : K.snow, K.stone];
  if (b === 8) {
    if (h > 272) return [r < 0.5 ? K.basalt : K.blackstone, K.blackstone];
    if (h > 190 || steep) return [r < 0.55 ? K.tuff : r < 0.8 ? K.coarse : K.gravel, K.stone];
    return [r < 0.5 ? K.coarse : r < 0.75 ? K.grass : K.tuff, K.dirt];
  }
  if (h > 250) return [r < 0.75 ? K.snow : K.stone, K.stone];
  if (b === 9 && h > 130) return [r < 0.5 ? K.snow : K.stone, K.stone];
  if (steep) return [r < 0.7 ? K.stone : K.andesite, K.stone];
  switch (b) {
    case 2: return [K.sand, K.sand];
    case 4: return [r < 0.12 ? K.podzol : r < 0.18 ? K.moss : K.grass, K.dirt];
    case 5: return [r < 0.35 ? K.podzol : r < 0.5 ? K.coarse : K.grass, K.dirt];
    case 6: return [r < 0.45 ? K.mud : K.grass, K.mud];
    case 9: return [r < 0.5 ? K.stone : r < 0.75 ? K.andesite : K.gravel, K.stone];
    default: return [r < 0.05 ? K.coarse : K.grass, K.dirt];
  }
}

// 草の色 (バイオームで少し変える)
const GRASS_TINT = { 3: [124, 178, 74], 4: [72, 150, 52], 5: [96, 140, 70], 6: [100, 120, 60], 2: [150, 180, 90], 7: [140, 170, 150], 8: [120, 140, 80], 9: [110, 150, 90] };

// ---- 絵を作る (ブロック感のある 16x16) ----
export function makeAtlas() {
  const S = 16, T = 8, cv = document.createElement("canvas"); cv.width = cv.height = S * T;
  const x = cv.getContext("2d"), img = x.createImageData(S * T, S * T), d = img.data;
  const R = (i, px, py) => hash(px * 31 + i * 977, py * 17 + i * 131);
  const tile = (i, fn) => {
    const ox = (i % T) * S, oy = Math.floor(i / T) * S;
    for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
      const [r, g, b, a = 255] = fn(px, py, R(i, px, py));
      const o = ((oy + py) * S * T + ox + px) * 4; d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = a;
    }
  };
  const noisy = (c, k) => (px, py, r) => { const f = 1 + (r - 0.5) * k; return c.map((v) => Math.max(0, Math.min(255, v * f))); };
  tile(0, (px, py, r) => { const f = 0.85 + r * 0.3; return [255 * f, 255 * f, 255 * f]; });   // 草の上 (色は後で)
  tile(1, noisy([134, 96, 67], 0.35));     // 土
  tile(2, noisy([219, 207, 160], 0.18));   // 砂
  tile(3, (px, py, r) => { const v = r < 0.3 ? 105 : r < 0.6 ? 135 : 160; return [v, v - 4, v - 8]; });   // 砂利
  tile(4, noisy([160, 166, 179], 0.12));   // 粘土
  tile(5, noisy([70, 58, 52], 0.25));      // 泥
  tile(6, noisy([240, 246, 250], 0.06));   // 雪
  tile(7, (px, py, r) => { const v = 120 + (r - 0.5) * 34 + ((px + py * 3) % 7 === 0 ? -18 : 0); return [v, v, v]; });   // 石
  tile(8, noisy([136, 136, 138], 0.25));   // 安山岩
  tile(9, (px, py, r) => { const v = 70 + (r - 0.5) * 20 + (px % 4 === 0 ? -10 : 0); return [v, v, v + 4]; });   // 玄武岩
  tile(10, noisy([42, 36, 42], 0.35));     // 黒い岩
  tile(11, noisy([108, 110, 100], 0.3));   // 凝灰岩
  tile(12, (px, py, r) => r < 0.25 ? [96, 70, 50] : [120, 88, 60]);   // 荒い土
  tile(13, noisy([110, 80, 40], 0.3));     // ポドゾル
  tile(14, noisy([90, 120, 50], 0.25));    // コケ
  tile(16, (px, py, r) => { const edge = py < 3 + (hash(px, 9) * 2 | 0); return edge ? [255, 255, 255] : noisy([134, 96, 67], 0.35)(px, py, r); });   // 草の横 (上は色をつける)
  tile(17, (px, py, r) => py < 4 + (hash(px, 5) * 2 | 0) ? [242, 248, 252] : noisy([134, 96, 67], 0.35)(px, py, r));   // 雪の横
  tile(18, (px, py, r) => py < 3 ? [110, 80, 40] : noisy([134, 96, 67], 0.35)(px, py, r));   // ポドゾルの横
  tile(19, (px, py, r) => [40 + r * 20, 100 + r * 30, 200, 255]);   // 水
  x.putImageData(img, 0, 0);
  return cv;
}
const TS = 1 / 8;
const uvOf = (t) => [(t % 8) * TS, Math.floor(t / 8) * TS];

// ---- チャンクの頂点 (16x16) ----
// 草の色は頂点の明るさではなく別の絵にできないので、草だけ明るさを色に… → 簡単に: 草は別の“色つき”タイルを作る
let grassTiles = null;   // バイオーム → タイル番号
export function grassTileOf(biome) { return grassTiles?.[biome] ?? 0; }
export function tintAtlas(cv) {
  // 草の上(0)と横(16)を、バイオームごとの色で 20 番以降に作る
  const x = cv.getContext("2d"), S = 16;
  const src0 = x.getImageData(0, 0, S, S), src16 = x.getImageData(0, 2 * S, S, S);
  grassTiles = {}; let n = 20;
  for (const [b, col] of Object.entries(GRASS_TINT)) {
    for (const [src, isSide] of [[src0, false], [src16, true]]) {
      const im = new ImageData(new Uint8ClampedArray(src.data), S, S);
      for (let i = 0; i < S * S; i++) {
        const py = Math.floor(i / S);
        if (isSide && !(src.data[i * 4] > 250 && src.data[i * 4 + 1] > 250)) continue;
        if (isSide && py > 5) continue;
        const f = isSide ? 0.95 : src.data[i * 4] / 255;
        im.data[i * 4] = col[0] * f; im.data[i * 4 + 1] = col[1] * f; im.data[i * 4 + 2] = col[2] * f;
      }
      x.putImageData(im, (n % 8) * S, Math.floor(n / 8) * S);
      grassTiles[b + (isSide ? "s" : "")] = n++;
    }
  }
}

// ---- 地面の色 ----
const BCOL = {
  0: [0.76, 0.70, 0.52], 1: [0.62, 0.58, 0.46], 2: [0.86, 0.80, 0.60], 3: [0.42, 0.58, 0.24], 4: [0.24, 0.42, 0.14],
  5: [0.30, 0.36, 0.18], 6: [0.34, 0.36, 0.20], 7: [0.90, 0.92, 0.95], 8: [0.24, 0.22, 0.21], 9: [0.48, 0.47, 0.44],
};
const ROCK = [0.46, 0.43, 0.39], DIRT = [0.40, 0.31, 0.21], SAND = [0.84, 0.78, 0.58], WETSAND = [0.62, 0.56, 0.42];
function groundColor(p, ny, ix, iz) {
  // まわりのマスのバイオームを重みで混ぜる → 境目がなめらか
  let c = [0, 0, 0];
  for (let k = 0; k < 4; k++) { const bc = BCOL[B(p.C[k])] ?? BCOL[3]; for (let j = 0; j < 3; j++) c[j] += bc[j] * p.Wt[k]; }
  const n = vnoise(ix / 5.3, iz / 5.3), n2 = hash(ix, iz);
  c = c.map((v) => v * (0.9 + n * 0.18 + (n2 - 0.5) * 0.05));
  const y = p.g;
  if (y < p.wl + 1.0 && p.wl > -1e8) { const t = Math.min(1, (p.wl + 1.0 - y) / 1.2); c = c.map((v, j) => v + ((y < p.wl ? WETSAND[j] : SAND[j]) - v) * t); }
  if (p.riv > 0.3) c = c.map((v, j) => v + (WETSAND[j] * 0.9 - v) * Math.min(1, (p.riv - 0.3) * 2));
  // 坂は土 → 岩
  if (ny < 0.86) { const t = Math.min(1, (0.86 - ny) / 0.16); c = c.map((v, j) => v + (DIRT[j] - v) * t); }
  if (ny < 0.7) { const t = Math.min(1, (0.7 - ny) / 0.2); c = c.map((v, j) => v + (ROCK[j] * (0.85 + n * 0.3) - v) * t); }
  // 高い所は雪
  if (y > 175 + n * 12) { const t = Math.min(1, (y - 175 - n * 12) / 10) * (ny > 0.6 ? 1 : 0.4); c = c.map((v, j) => v + ([0.93, 0.95, 0.98][j] - v) * t); }
  return c;
}
// チャンク (16m) を三角形の面にする。st は格子の間隔 (近く1m・遠く2m/4m)
export function buildChunk(cx, cz, st = 1) {
  const n = Math.round(16 / st), x0 = cx * 16, z0 = cz * 16;
  const P = [], N2 = n + 1;
  const g = (i, j) => gridPt(x0 + i * st, z0 + j * st);
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) P.push(g(i, j));
  const Y = (i, j) => (i < 0 || j < 0 || i > n || j > n ? g(i, j).g : P[j * N2 + i].g);
  const vtx = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const dx = (Y(i + 1, j) - Y(i - 1, j)) / (2 * st), dz = (Y(i, j + 1) - Y(i, j - 1)) / (2 * st);
    const l = Math.hypot(dx, 1, dz), nn = [-dx / l, 1 / l, -dz / l];
    const p = P[j * N2 + i];
    vtx.push({ x: x0 + i * st, y: p.g, z: z0 + j * st, n: nn, c: groundColor(p, nn[1], x0 + i * st, z0 + j * st), wl: p.wl });
  }
  const land = [], water = [];
  const push = (arr, v, y, nn, c) => arr.push(v.x, y ?? v.y, v.z, nn[0], nn[1], nn[2], c[0], c[1], c[2], 0, 0, 1);
  const WC = [0.16, 0.38, 0.46];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = vtx[j * N2 + i], b = vtx[j * N2 + i + 1], c = vtx[(j + 1) * N2 + i], d = vtx[(j + 1) * N2 + i + 1];
    for (const [p, q, r] of [[a, c, b], [b, c, d]]) { push(land, p, null, p.n, p.c); push(land, q, null, q.n, q.c); push(land, r, null, r.n, r.c); }
    const wl = Math.max(a.wl, b.wl, c.wl, d.wl);
    if (wl > -1e8 && Math.min(a.y, b.y, c.y, d.y) < wl + 0.88) {
      const WY = wl + 0.88, up = [0, 1, 0];
      for (const [p, q, r] of [[a, c, b], [b, c, d]]) { push(water, p, WY, up, WC); push(water, q, WY, up, WC); push(water, r, WY, up, WC); }
    }
  }
  return { land: new Float32Array(land), water: new Float32Array(water) };
}

const HI = 170, PEAK = 220;
export const RESOURCES = {
  beach: [["ark:tree_palm", 1.2], ["ark:bush", 0.8], ["ark:rock", 0.4], ["ark:stone_pickup", 1.5], ["ark:silk_flower", 0.25]],
  grassland: [["ark:tree_oak", 0.8], ["ark:bush", 1.6], ["ark:rock", 0.8], ["ark:stone_pickup", 0.8], ["ark:metal_rock", 0.6, HI], ["ark:silk_flower", 0.2], ["ark:blue_crystal", 0.04]],
  jungle: [["ark:tree_oak", 4.0], ["ark:tree_palm", 0.8], ["ark:bush", 3.0], ["ark:rock", 0.8], ["ark:stone_pickup", 0.6]],
  redwood: [["ark:tree_redwood", 2.5], ["ark:bush", 1.5], ["ark:rock", 0.8], ["ark:metal_rock", 0.15], ["ark:crystal", 0.1]],
  swamp: [["ark:tree_swamp", 2.5], ["ark:bush", 1.5], ["ark:rock", 0.3]],
  snow: [["ark:tree_pine_snow", 1.6], ["ark:rock", 1.4], ["ark:bush", 0.2], ["ark:metal_rock", 0.4], ["ark:crystal", 0.5], ["ark:metal_rock", 1.0, HI], ["ark:obsidian_rock", 0.6, PEAK]],
  mountain: [["ark:tree_pine", 0.8], ["ark:rock", 2.5], ["ark:stone_pickup", 0.5], ["ark:metal_rock", 0.6], ["ark:crystal", 0.4], ["ark:metal_rock", 1.4, HI], ["ark:crystal", 0.6, HI], ["ark:obsidian_rock", 0.5, PEAK]],
  volcano: [["ark:tree_dead", 0.4], ["ark:rock", 1.8], ["ark:metal_rock", 0.8, HI], ["ark:obsidian_rock", 1.5, PEAK]],
  river: [], ocean: [],
};
const nodeCache = new Map();
export function chunkNodes(cx, cz, mult = 1) {
  const ck = cx + "," + cz;
  let list = nodeCache.get(ck);
  if (list) return list;
  const x0 = cx * 16, z0 = cz * 16;
  const hs = new Float32Array(18 * 18);
  for (let dz = -1; dz <= 16; dz++) for (let dx = -1; dx <= 16; dx++) hs[(dz + 1) * 18 + dx + 1] = sampleColumn(x0 + dx, z0 + dz).h;
  const cols = [];
  for (let dz = 0; dz < 16; dz++) for (let dx = 0; dx < 16; dx++) {
    const s = sampleColumn(x0 + dx, z0 + dz), i = (dz + 1) * 18 + dx + 1;
    const steep = Math.max(Math.abs(hs[i] - hs[i - 1]), Math.abs(hs[i] - hs[i + 1]), Math.abs(hs[i] - hs[i - 18]), Math.abs(hs[i] - hs[i + 18])) >= 1.4;
    cols.push({ dx, dz, h: s.h, wl: s.wl, biome: ARK_BIOME[s.biome] ?? "jungle", steep });
  }
  list = [];
  const count = {};
  for (const c of cols) count[c.biome] = (count[c.biome] ?? 0) + 1;
  const used = new Set();
  for (const [biome, n] of Object.entries(count)) {
    (RESOURCES[biome] ?? []).forEach(([id, avg, minY], li) => {
      const share = minY ? cols.filter((c) => c.biome === biome && c.h >= minY).length / 256 : n / 256;
      const expect = avg * share * mult;
      let k = Math.floor(expect) + (hash3(cx, cz, li * 31 + biome.length) < expect % 1 ? 1 : 0);
      for (let t = 0; t < k * 4 && k > 0; t++) {
        const i = Math.floor(hash3(cx * 7 + t, cz * 13 + li, 99) * 256);
        const c = cols[i];
        if (c.biome !== biome || c.wl > c.h || used.has(i)) continue;
        if (c.steep && !minY) continue;
        if (minY && c.h < minY) continue;
        let near = false;
        for (const u of used) { const o = cols[u]; if (Math.abs(o.dx - c.dx) < 3 && Math.abs(o.dz - c.dz) < 3) { near = true; break; } }
        if (near) continue;
        used.add(i); k--;
        list.push({ key: `${cx},${cz},${i}`, id, x: x0 + c.dx + 0.5, y: groundY(x0 + c.dx + 0.5, z0 + c.dz + 0.5) - 0.05, z: z0 + c.dz + 0.5, rot: Math.floor(hash3(c.dx, c.dz, t) * 360) });
      }
    });
  }
  if (nodeCache.size > 3000) nodeCache.delete(nodeCache.keys().next().value);
  nodeCache.set(ck, list);
  return list;
}
