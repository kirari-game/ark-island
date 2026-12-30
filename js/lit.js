// 立体の描画: 法線で光が当たる・頂点の色・骨で曲がる (スキニング)
// 頂点: [x,y,z, nx,ny,nz, r,g,b, 骨0, 骨1, 重み0] = 12 float
const VS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec3 aB;
uniform mat4 uVP, uM; uniform vec3 uCam; uniform mat4 uBones[40]; uniform int uSkin;
out vec3 vN; out vec3 vC; out vec3 vW; out float vD;
void main(){
  vec4 p = vec4(aPos, 1.0); vec4 n = vec4(aN, 0.0);
  if (uSkin == 1) { mat4 S = uBones[int(aB.x)] * aB.z + uBones[int(aB.y)] * (1.0 - aB.z); p = S * p; n = S * n; }
  vec4 w = uM * p; gl_Position = uVP * w;
  vN = normalize((uM * n).xyz); vC = aC; vW = w.xyz; vD = length(w.xyz - uCam); }`;
const FS = `#version 300 es
precision highp float;
in vec3 vN; in vec3 vC; in vec3 vW; in float vD;
uniform vec3 uFog, uSunDir, uSky, uCam; uniform vec2 uFogR; uniform float uSun, uA, uDetail, uWater, uTime; uniform vec4 uTint;
out vec4 o;
float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  vec3 c = vC;
  if (uDetail > 0.0) { float d = vn(vW * 1.7) * 0.55 + vn(vW * 6.3) * 0.3 + vn(vW * 23.0) * 0.15; c *= mix(1.0, 0.78 + d * 0.44, uDetail * clamp(1.0 - vD / 90.0, 0.25, 1.0)); }
  if (uWater > 0.0) { float r = vn(vec3(vW.x * 0.6 + uTime * 0.4, uTime * 0.3, vW.z * 0.6)) * 0.5 + vn(vec3(vW.x * 2.1 - uTime, uTime * 0.7, vW.z * 2.1)) * 0.5; n = normalize(vec3((r - 0.5) * 0.35, 1.0, (vn(vW * 0.9 + uTime * 0.2) - 0.5) * 0.35)); c *= 0.9 + r * 0.2; }
  float dif = max(dot(n, uSunDir), 0.0);
  float hemi = 0.5 + 0.5 * n.y;
  vec3 col = c * (mix(vec3(0.20, 0.19, 0.18), uSky * 0.42 + 0.12, hemi) * (0.35 + 0.65 * uSun) + vec3(1.0, 0.96, 0.88) * dif * 1.05 * uSun);
  vec3 vd = normalize(uCam - vW); vec3 hv = normalize(uSunDir + vd);
  col += c * pow(max(dot(n, hv), 0.0), 18.0) * 0.18 * uSun;              // 少しのつや
  col += c * pow(1.0 - max(dot(n, vd), 0.0), 3.0) * 0.22 * (0.4 + 0.6 * uSun); // ふちの光 (形が立って見える)
  if (uWater > 0.0) { float sp = pow(max(dot(reflect(-uSunDir, n), vec3(0.0, 1.0, 0.0)), 0.0), 24.0); col += sp * 0.18 * uSun; }
  col = mix(col, uTint.rgb, uTint.a);
  float f = clamp((vD - uFogR.x) / (uFogR.y - uFogR.x), 0.0, 1.0);
  o = vec4(mix(col, uFog, f * f), uA); }`;

export class Lit {
  constructor(gl) {
    const g = gl.g; this.gl = gl; this.g = g;
    const sh = (t, s) => { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); return o; };
    const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p));
    this.p = p; this.u = {};
    for (const n of ["uVP", "uM", "uCam", "uBones", "uSkin", "uFog", "uSunDir", "uSky", "uFogR", "uSun", "uA", "uDetail", "uWater", "uTime", "uTint"]) this.u[n] = g.getUniformLocation(p, n);
    this.I = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  }
  mesh(data) {
    const g = this.g, vao = g.createVertexArray(), buf = g.createBuffer();
    g.bindVertexArray(vao); g.bindBuffer(g.ARRAY_BUFFER, buf); g.bufferData(g.ARRAY_BUFFER, data, g.STATIC_DRAW);
    for (let i = 0; i < 4; i++) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, 3, g.FLOAT, false, 48, i * 12); }
    g.bindVertexArray(null);
    return { vao, buf, n: data.length / 12, lit: true };
  }
  begin(vp, cam, fog, fogR, sun, sky, sunDir, time) {
    const g = this.g; g.useProgram(this.p); this.gl.cur = this.p;
    g.uniformMatrix4fv(this.u.uVP, false, vp); g.uniform3fv(this.u.uCam, cam);
    g.uniform3fv(this.u.uFog, fog); g.uniform2fv(this.u.uFogR, fogR); g.uniform1f(this.u.uSun, sun);
    g.uniform3fv(this.u.uSky, sky); g.uniform3fv(this.u.uSunDir, sunDir); g.uniform1f(this.u.uTime, time);
    this.state = { vp, cam, fog, fogR, sun, sky, sunDir, time };
  }
  use() { if (this.gl.cur !== this.p) { this.begin(...Object.values(this.state)); } }
  draw(m, M, opt = {}) {
    if (!m || !m.n) return;
    const g = this.g; this.use();
    g.uniformMatrix4fv(this.u.uM, false, M || this.I);
    g.uniform1i(this.u.uSkin, opt.bones ? 1 : 0);
    if (opt.bones) g.uniformMatrix4fv(this.u.uBones, false, opt.bones);
    g.uniform1f(this.u.uA, opt.alpha ?? 1); g.uniform1f(this.u.uDetail, opt.detail ?? 0.6); g.uniform1f(this.u.uWater, opt.water ? 1 : 0);
    g.uniform4fv(this.u.uTint, opt.tint || [0, 0, 0, 0]);
    g.bindVertexArray(m.vao); g.drawArrays(g.TRIANGLES, 0, m.n);
  }
}

// ================= 形を作る道具 =================
// 作った頂点は配列 out に [12 float] で入る。色 col は [r,g,b] (0..1) か (位置,法線)=>[r,g,b]
export class Mesher {
  constructor() { this.v = []; }
  tri(a, b, c) { for (const p of [a, b, c]) this.v.push(...p); }
  vert(p, n, col, b0 = 0, b1 = 0, w = 1) { return [p[0], p[1], p[2], n[0], n[1], n[2], col[0], col[1], col[2], b0, b1, w]; }
  // 輪を並べた筒 (rings: [{c:[x,y,z], ax:[...], ay:[...], rx, ry, b0, b1, w, col}])
  loft(rings, seg = 12, colFn, caps = true) {
    const R = rings.map((r) => {
      const pts = [];
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        const sh = r.shape ? r.shape(a) : 1;
        const p = [0, 1, 2].map((k) => r.c[k] + (r.ax[k] * ca * r.rx + r.ay[k] * sa * r.ry) * sh);
        const n = norm([0, 1, 2].map((k) => r.ax[k] * ca / Math.max(r.rx, 1e-3) + r.ay[k] * sa / Math.max(r.ry, 1e-3)));
        pts.push({ p, n, a });
      }
      return pts;
    });
    // 筒の向きに合わせて法線を少し傾ける (太さが変わる所)
    for (let j = 0; j < rings.length; j++) {
      const r = rings[j], pr = rings[Math.max(0, j - 1)], nx = rings[Math.min(rings.length - 1, j + 1)];
      const dl = dist(pr.c, nx.c) || 1, dr = ((pr.rx + pr.ry) - (nx.rx + nx.ry)) / 2;
      const t = norm(sub(nx.c, pr.c));
      for (const q of R[j]) { const k = dr / dl; q.n = norm(add(q.n, mulS(t, k))); }
    }
    const V = (j, i) => { const r = rings[j], q = R[j][i]; const col = colFn ? colFn(q.p, q.n, r, q.a) : r.col; return this.vert(q.p, q.n, col, r.b0, r.b1 ?? r.b0, r.w ?? 1); };
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < seg; i++) {
      const a = V(j, i), b = V(j, i + 1), c = V(j + 1, i + 1), d = V(j + 1, i);
      this.tri(a, b, c); this.tri(a, c, d);
    }
    if (caps) for (const j of [0, rings.length - 1]) {
      const r = rings[j], t = norm(sub(rings[j === 0 ? 1 : j - 1].c, r.c)), n = mulS(t, -1);
      const cc = this.vert(r.c, n, colFn ? colFn(r.c, n, r, 0) : r.col, r.b0, r.b1 ?? r.b0, r.w ?? 1);
      for (let i = 0; i < seg; i++) { const a = R[j][i], b = R[j][i + 1]; const col = colFn ? colFn(a.p, n, r, a.a) : r.col; this.tri(cc, this.vert(a.p, n, col, r.b0, r.b1 ?? r.b0, r.w ?? 1), this.vert(b.p, n, col, r.b0, r.b1 ?? r.b0, r.w ?? 1)); }
    }
  }
  // 線に沿った筒: pts [[x,y,z],..], rad [[rx,ry],..] (点ごと), 骨 bones [..](点ごと), up は断面の上
  tube(pts, rad, bones, col, opt = {}) {
    const steps = opt.steps ?? 4, rings = [];
    const P = catmull(pts, steps), Rr = lerpArr(rad, steps), B = [];
    for (let i = 0; i < pts.length - 1; i++) for (let s = 0; s < steps; s++) B.push([bones[i], bones[i + 1], 1 - s / steps]);
    B.push([bones[pts.length - 1], bones[pts.length - 1], 1]);
    let up = opt.up || [0, 1, 0];
    for (let i = 0; i < P.length; i++) {
      const t = norm(sub(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)]));
      let ax = norm(cross(up, t)); if (!isFinite(ax[0]) || len(cross(up, t)) < 1e-3) ax = norm(cross([0, 0, 1], t));
      const ay = norm(cross(t, ax));
      // 骨の重み: 関節の近くは2本で分け合う
      const [b0, b1, w] = B[i];
      rings.push({ c: P[i], ax, ay, rx: Rr[i][0], ry: Rr[i][1], b0, b1, w: smooth(w), col: typeof col === "function" ? null : col, shape: opt.shape, i, n: P.length });
    }
    this.loft(rings, opt.seg ?? 12, typeof col === "function" ? col : null, opt.caps ?? true);
  }
  // 楕円の玉
  blob(c, r, bone, col, seg = 10) {
    const rings = [];
    for (let j = 0; j <= seg / 2; j++) {
      const a = -Math.PI / 2 + (j / (seg / 2)) * Math.PI, k = Math.cos(a);
      rings.push({ c: [c[0], c[1], c[2] + Math.sin(a) * r[2]], ax: [1, 0, 0], ay: [0, 1, 0], rx: Math.max(1e-3, r[0] * k), ry: Math.max(1e-3, r[1] * k), b0: bone, col: typeof col === "function" ? null : col });
    }
    this.loft(rings, seg, typeof col === "function" ? col : null, false);
  }
  // とがった物 (角・歯・爪・トゲ)
  cone(base, tip, r, bone, col, seg = 7, r2 = 0) {
    const t = norm(sub(tip, base)); let ax = norm(cross([0, 1, 0], t)); if (len(cross([0, 1, 0], t)) < 1e-3) ax = [1, 0, 0];
    const ay = norm(cross(t, ax));
    this.loft([{ c: base, ax, ay, rx: r, ry: r, b0: bone, col }, { c: tip, ax, ay, rx: Math.max(r2, 0.002), ry: Math.max(r2, 0.002), b0: bone, col }], seg, null, true);
  }
  // 平たい板 (ひれ・背板・つばさの膜)
  plate(pts, thick, bones, col) {
    // pts: 輪郭の点 (平面上) → 扇形に三角形。厚みは表と裏
    const c = pts.reduce((a, p) => add(a, p), [0, 0, 0]).map((x) => x / pts.length);
    const n = norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])));
    for (const s of [1, -1]) {
      const off = mulS(n, thick * s * 0.5);
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length], ba = bones[i] ?? bones[0], bb = bones[(i + 1) % pts.length] ?? bones[0];
        const C = this.vert(add(c, off), mulS(n, s), col, bones[0], bones[0], 1);
        this.tri(C, this.vert(add(a, off), mulS(n, s), col, ba, ba, 1), this.vert(add(b, off), mulS(n, s), col, bb, bb, 1));
      }
    }
  }
  data() { return new Float32Array(this.v); }
}

// ---- 小さな数学 ----
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mulS = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const dist = (a, b) => len(sub(a, b));
export const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
function catmull(pts, steps) {
  if (pts.length < 2) return pts.slice();
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t;
      out.push([0, 1, 2].map((k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
function lerpArr(a, steps) {
  const out = [];
  for (let i = 0; i < a.length - 1; i++) for (let s = 0; s < steps; s++) { const t = smooth(s / steps); out.push(a[i].map((v, k) => lerp(v, a[i + 1][k], t))); }
  out.push(a[a.length - 1]);
  return out;
}

// ================= 骨 =================
// bones: [{name, parent, pos:[x,y,z] (休みの姿勢の関節の位置)}]
export class Skeleton {
  constructor(bones) {
    this.bones = bones; this.idx = {};
    bones.forEach((b, i) => { this.idx[b.name] = i; b.pi = b.parent != null ? this.idx[b.parent] : -1; b.off = b.pi >= 0 ? sub(b.pos, bones[b.pi].pos) : b.pos.slice(); });
    if (bones.length > 40) console.warn("too many bones", bones.length);
    this.out = new Float32Array(Math.max(40, bones.length) * 16);
    this.world = bones.map(() => new Float32Array(16));
  }
  id(name) { return this.idx[name] ?? 0; }
  // rot: {name: [rx, ry, rz] (度)}, move: {name: [dx,dy,dz]}
  pose(rot, move = {}) {
    const B = this.bones;
    for (let i = 0; i < B.length; i++) {
      const b = B[i], r = rot[b.name], mv = move[b.name];
      const R = r ? rotXYZ(r[0], r[1], r[2]) : null;
      const o = mv ? add(b.off, mv) : b.off;
      const L = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, o[0], o[1], o[2], 1]);
      if (R) { L[0] = R[0]; L[1] = R[1]; L[2] = R[2]; L[4] = R[3]; L[5] = R[4]; L[6] = R[5]; L[8] = R[6]; L[9] = R[7]; L[10] = R[8]; }
      const W = b.pi >= 0 ? mul4(this.world[b.pi], L) : L;
      this.world[i] = W;
      // 頂点は休みの位置 (世界の座標) で作ってあるので、関節の位置を引いてから曲げる
      const T = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -b.pos[0], -b.pos[1], -b.pos[2], 1]);
      this.out.set(mul4(W, T), i * 16);
    }
    return this.out;
  }
  // 骨の先の世界の行列 (道具を持たせる等)
  boneMat(name) { return this.world[this.id(name)]; }
}
// x→y→z の順に回す (列優先の3x3)
export function rotXYZ(x, y, z) {
  const d = Math.PI / 180, cx = Math.cos(x * d), sx = Math.sin(x * d), cy = Math.cos(y * d), sy = Math.sin(y * d), cz = Math.cos(z * d), sz = Math.sin(z * d);
  // R = Rz * Ry * Rx
  const m00 = cz * cy, m01 = cz * sy * sx - sz * cx, m02 = cz * sy * cx + sz * sx;
  const m10 = sz * cy, m11 = sz * sy * sx + cz * cx, m12 = sz * sy * cx - cz * sx;
  const m20 = -sy, m21 = cy * sx, m22 = cy * cx;
  return [m00, m10, m20, m01, m11, m21, m02, m12, m22];
}
export function mul4(a, b) { const r = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) r[j * 4 + i] = a[i] * b[j * 4] + a[4 + i] * b[j * 4 + 1] + a[8 + i] * b[j * 4 + 2] + a[12 + i] * b[j * 4 + 3]; return r; }

// 色の道具
export const hex = (s) => [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255];
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export function hashf(x, y, z = 0) { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 2147483647)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
