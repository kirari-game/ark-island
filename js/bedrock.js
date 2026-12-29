// マイクラ統合版の geo.json / animation.json をそのまま読んで動かす
// 形はマイクラ版アドオンで作ったものを一切変えずに使う

// ---- Molang を JS の関数にする ----
const D2R = Math.PI / 180;
export const MATH = {
  sin: (d) => Math.sin(d * D2R), cos: (d) => Math.cos(d * D2R), abs: Math.abs, pow: Math.pow,
  max: Math.max, min: Math.min, sqrt: Math.sqrt, floor: Math.floor, ceil: Math.ceil, round: Math.round,
  trunc: Math.trunc, exp: Math.exp, ln: Math.log, pi: Math.PI, mod: (a, b) => a % b,
  clamp: (v, a, b) => (v < a ? a : v > b ? b : v), lerp: (a, b, t) => a + (b - a) * t,
  lerprotate: (a, b, t) => a + (b - a) * t, random: (a, b) => a + Math.random() * (b - a),
  random_integer: (a, b) => Math.floor(a + Math.random() * (b - a + 1)), die_roll: () => 0,
  hermite_blend: (t) => 3 * t * t - 2 * t * t * t, atan: (v) => Math.atan(v) / D2R, atan2: (y, x) => Math.atan2(y, x) / D2R,
  asin: (v) => Math.asin(v) / D2R, acos: (v) => Math.acos(v) / D2R, sign: Math.sign,
};
const cache = new Map();
export function molang(src) {
  if (typeof src === "number") return () => src;
  if (typeof src !== "string") return () => 0;
  let f = cache.get(src);
  if (f) return f;
  let s = src.trim();
  let body = s.toLowerCase()
    .replace(/\bquery\./g, "q.").replace(/\bvariable\./g, "v.").replace(/\btemp\./g, "t.").replace(/\bcontext\./g, "c.")
    .replace(/q\.property\(\s*'([^']+)'\s*\)/g, "P('$1')")
    .replace(/\bq\.([a-z_0-9]+)/g, "Q.$1").replace(/\bv\.([a-z_0-9]+)/g, "V.$1").replace(/\bt\.([a-z_0-9]+)/g, "V.$1").replace(/\bc\.([a-z_0-9]+)/g, "V.$1")
    .replace(/\bmath\.([a-z_]+)/g, "M.$1");
  let code;
  if (body.includes(";")) {
    const parts = body.split(";").map((x) => x.trim()).filter(Boolean);
    code = parts.map((p) => (p.startsWith("return ") ? p + ";" : /[^=!<>]=[^=]/.test(p) ? p + ";" : "")).join("") + (parts.some((p) => p.startsWith("return ")) ? "" : "return 0;");
  } else code = "return (" + body + ");";
  try { const fn = new Function("Q", "V", "M", "P", code); f = (ctx) => { try { const r = fn(ctx.Q, ctx.V, MATH, ctx.P); return typeof r === "number" && isFinite(r) ? r : r ? 1 : 0; } catch { return 0; } }; }
  catch { f = () => 0; }
  cache.set(src, f);
  return f;
}

// ---- 回転 (統合版の向き: 書き出しは x を反転、回転は (-rx,-ry,rz) の ZYX) ----
// ここでは統合版の座標のまま組み立て、最後に z を反転して前を +z に向ける
export function rotMat(rx, ry, rz) {
  const a = -rx * D2R, b = ry * D2R, c = -rz * D2R;   // 統合版の空間での向き
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  // Rz * Ry * Rx (列優先 3x3)
  const X = [1, 0, 0, 0, ca, sa, 0, -sa, ca];
  const Y = [cb, 0, -sb, 0, 1, 0, sb, 0, cb];
  const Z = [cc, sc, 0, -sc, cc, 0, 0, 0, 1];
  return mul3(Z, mul3(Y, X));
}
function mul3(A, B) {
  const r = new Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[j * 3 + i] = A[i] * B[j * 3] + A[3 + i] * B[j * 3 + 1] + A[6 + i] * B[j * 3 + 2];
  return r;
}
const ap3 = (M, v) => [M[0] * v[0] + M[3] * v[1] + M[6] * v[2], M[1] * v[0] + M[4] * v[1] + M[7] * v[2], M[2] * v[0] + M[5] * v[1] + M[8] * v[2]];

const FACE_LIGHT = { up: 1.0, north: 0.82, south: 0.82, east: 0.68, west: 0.68, down: 0.5 };
function boxUV(c) {
  const [u, v] = c.uv, [w0, h0, d0] = c.size;
  const w = Math.floor(w0) || (w0 > 0 ? 1 : 0), h = Math.floor(h0), d = Math.floor(d0);
  const uv = {
    west: { uv: [u, v + d], uv_size: [d, h] }, north: { uv: [u + d, v + d], uv_size: [w, h] },
    east: { uv: [u + d + w, v + d], uv_size: [d, h] }, south: { uv: [u + 2 * d + w, v + d], uv_size: [w, h] },
    up: { uv: [u + d, v], uv_size: [w, d] }, down: { uv: [u + d + w, v], uv_size: [w, d] },
  };
  if (c.mirror) {
    for (const k in uv) { const f = uv[k]; f.uv = [f.uv[0] + f.uv_size[0], f.uv[1]]; f.uv_size = [-f.uv_size[0], f.uv_size[1]]; }
    const t = uv.east; uv.east = uv.west; uv.west = t;
  }
  return uv;
}
function cubeFaces(c) {
  const inf = c.inflate || 0;
  const [x0, y0, z0] = c.origin.map((o) => o - inf), [w, h, d] = c.size.map((s) => s + inf * 2);
  const x1 = x0 + w, y1 = y0 + h, z1 = z0 + d;
  const F = {
    north: [[x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0]],
    south: [[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]],
    east: [[x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1]],
    west: [[x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0]],
    up: [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]],
    down: [[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]],
  };
  const M = c.rotation ? rotMat(...c.rotation) : null, p = c.pivot || [0, 0, 0];
  const uvs = Array.isArray(c.uv) ? boxUV(c) : c.uv || {};
  const out = [];
  for (const name of Object.keys(F)) {
    const f = uvs[name];
    if (!f || !f.uv_size) continue;
    let pts = F[name];
    if (M) pts = pts.map((q) => { const r = ap3(M, [q[0] - p[0], q[1] - p[1], q[2] - p[2]]); return [r[0] + p[0], r[1] + p[1], r[2] + p[2]]; });
    out.push({ name, pts, uv: f.uv, us: f.uv_size });
  }
  return out;
}

// ---- 形を作る: 骨ごとに頂点の配列 (骨の中心が原点) ----
// 頂点: x,y,z (ブロック単位), u, v, 明るさ
export function buildModel(geo) {
  const tw = geo.description.texture_width || 64, th = geo.description.texture_height || 64;
  const bones = [], byName = {};
  for (const b of geo.bones || []) {
    const piv = b.pivot || [0, 0, 0];
    const verts = [];
    for (const c of b.cubes || []) {
      for (const f of cubeFaces(c)) {
        const [u0, v0] = f.uv, [us, vs] = f.us;
        const T = [[u0, v0], [u0 + us, v0], [u0 + us, v0 + vs], [u0, v0 + vs]];
        // 上下の面: 統合版は下の面の v が逆
        if (f.name === "down" && Array.isArray(c.uv)) { T[0] = [u0, v0 + vs]; T[1] = [u0 + us, v0 + vs]; T[2] = [u0 + us, v0]; T[3] = [u0, v0]; }
        const L = FACE_LIGHT[f.name];
        const P = f.pts.map((q) => [(q[0] - piv[0]) / 16, (q[1] - piv[1]) / 16, (q[2] - piv[2]) / 16]);
        for (const k of [0, 1, 2, 0, 2, 3]) verts.push(P[k][0], P[k][1], P[k][2], T[k][0] / tw, T[k][1] / th, L);
      }
    }
    const bone = { name: b.name.toLowerCase(), parent: b.parent ? b.parent.toLowerCase() : null, pivot: piv.map((x) => x / 16), rot: b.rotation || [0, 0, 0], verts: new Float32Array(verts), mesh: null };
    bones.push(bone); byName[bone.name] = bone;
  }
  // 親から先に並べる
  const order = [], seen = new Set();
  const visit = (b) => { if (seen.has(b.name)) return; seen.add(b.name); if (b.parent && byName[b.parent]) visit(byName[b.parent]); order.push(b); };
  bones.forEach(visit);
  return { bones: order, byName, tw, th };
}

// ---- アニメーション: 骨ごとの [回転, 位置, 大きさ] を足し合わせる ----
function evalChan(ch, ctx, t) {
  if (ch == null) return null;
  if (Array.isArray(ch) || typeof ch !== "object") return vec(ch, ctx);
  if (ch.pre || ch.post) return vec(ch.post ?? ch.pre, ctx);
  const keys = Object.keys(ch).map(Number).sort((a, b) => a - b);
  if (!keys.length) return null;
  const get = (k) => { const v = ch[String(k)] ?? ch[k.toFixed(1)] ?? ch[Object.keys(ch).find((x) => Number(x) === k)]; return vec(v && typeof v === "object" && !Array.isArray(v) ? (v.post ?? v.pre) : v, ctx); };
  if (t <= keys[0]) return get(keys[0]);
  if (t >= keys[keys.length - 1]) return get(keys[keys.length - 1]);
  for (let i = 0; i < keys.length - 1; i++) if (t >= keys[i] && t <= keys[i + 1]) {
    const a = get(keys[i]), b = get(keys[i + 1]), f = (t - keys[i]) / (keys[i + 1] - keys[i] || 1);
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  }
  return null;
}
function vec(v, ctx) {
  if (v == null) return [0, 0, 0];
  if (!Array.isArray(v)) { const x = molang(v)(ctx); return [x, x, x]; }
  return [molang(v[0])(ctx), molang(v[1] ?? 0)(ctx), molang(v[2] ?? 0)(ctx)];
}

export class Animator {
  constructor(def) {
    this.def = def;
    this.anims = def.anims || {};
    this.list = (def.animate || []).map((a) => (typeof a === "string" ? { name: a, cond: null } : { name: Object.keys(a)[0], cond: molang(Object.values(a)[0]) }));
    this.scaleFn = def.scale ? molang(def.scale) : null;
    this.V = {};
    this.start = {};
  }
  // ctx.Q: クエリ (anim_time, life_time, modified_move_speed ...), ctx.P: プロパティ
  pose(ctx, life) {
    const out = {};
    ctx.V = this.V;
    for (const it of this.list) {
      const an = this.anims[it.name];
      if (!an) continue;
      const w = it.cond ? it.cond(ctx) : 1;
      if (!w) { delete this.start[it.name]; continue; }
      if (this.start[it.name] == null) this.start[it.name] = life;
      let t = life - this.start[it.name];
      const len = an.animation_length || 0;
      if (len > 0) t = an.loop ? t % len : Math.min(t, len);
      ctx.Q.anim_time = t;
      for (const [bn, ch] of Object.entries(an.bones || {})) {
        const k = bn.toLowerCase();
        const o = (out[k] ??= { r: [0, 0, 0], p: [0, 0, 0], s: [1, 1, 1] });
        const r = evalChan(ch.rotation, ctx, t); if (r) { o.r[0] += r[0] * w; o.r[1] += r[1] * w; o.r[2] += r[2] * w; }
        const p = evalChan(ch.position, ctx, t); if (p) { o.p[0] += p[0] * w; o.p[1] += p[1] * w; o.p[2] += p[2] * w; }
        const s = evalChan(ch.scale, ctx, t); if (s) { o.s[0] *= s[0]; o.s[1] *= s[1]; o.s[2] *= s[2]; }
      }
    }
    return out;
  }
  scale(ctx) { return this.scaleFn ? this.scaleFn(ctx) || 1 : 1; }
}

// ---- 骨の行列 (4x4 列優先) を親から順に ----
export function boneMatrices(model, pose, base) {
  const mats = {};
  for (const b of model.bones) {
    const a = pose[b.name];
    const rx = b.rot[0] + (a ? a.r[0] : 0), ry = b.rot[1] + (a ? a.r[1] : 0), rz = b.rot[2] + (a ? a.r[2] : 0);
    const R = rotMat(rx, ry, rz);
    const s = a ? a.s : [1, 1, 1];
    const px = b.pivot[0] + (a ? a.p[0] / 16 : 0), py = b.pivot[1] + (a ? a.p[1] / 16 : 0), pz = b.pivot[2] + (a ? a.p[2] / 16 : 0);
    const L = [R[0] * s[0], R[1] * s[0], R[2] * s[0], 0, R[3] * s[1], R[4] * s[1], R[5] * s[1], 0, R[6] * s[2], R[7] * s[2], R[8] * s[2], 0, px, py, pz, 1];
    const parent = b.parent && mats[b.parent];
    if (parent) {
      const pp = model.byName[b.parent].pivot;
      L[12] -= pp[0]; L[13] -= pp[1]; L[14] -= pp[2];   // 親の中心から見た位置
      mats[b.name] = mul4(parent, L);
    } else mats[b.name] = mul4(base, L);
  }
  return mats;
}
export function mul4(a, b) {
  const r = new Float32Array(16);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) r[j * 4 + i] = a[i] * b[j * 4] + a[4 + i] * b[j * 4 + 1] + a[8 + i] * b[j * 4 + 2] + a[12 + i] * b[j * 4 + 3];
  return r;
}
