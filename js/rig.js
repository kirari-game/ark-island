// 骨と動きの入った立体モデル (無料モデルを変換した物) を動かす
export class Rig {
  constructor(meta, verts) {
    this.meta = meta; this.verts = verts;
    this.nb = meta.bones.length;
    this.parent = meta.bones.map((b) => b.parent);
    this.bind = meta.bones.map((b) => new Float32Array(b.bind));
    this.root = meta.root ? new Float32Array(meta.root) : I4();
    this.rest = new Float32Array(meta.rest);
    this.clips = {};
    for (const [k, c] of Object.entries(meta.clips)) this.clips[k.toLowerCase()] = { fps: c.fps, n: c.frames, d: new Float32Array(c.data.flat()), len: (c.frames - 1) / c.fps };
    this.idx = {}; meta.bones.forEach((b, i) => (this.idx[b.name] = i));
    this.out = new Float32Array(Math.max(40, this.nb) * 16);
    this.g = meta.bones.map(() => new Float32Array(16));
    this.tmp = new Float32Array(10);
  }
  has(c) { return !!this.clips[c]; }
  // clips: [{name, t, w}] を混ぜる。boneScale: {骨の番号: [sx,sy,sz]}。extra: (骨, trs) => 手で足す回転
  pose(list, boneScale, extra) {
    const nb = this.nb, L = new Float32Array(10), acc = new Float32Array(nb * 10);
    let wsum = 0;
    for (const { name, t, w, loop = true } of list) {
      const c = this.clips[name]; if (!c || w <= 0) continue;
      let ft = t * c.fps; if (loop) ft = ((ft % (c.n - 1)) + (c.n - 1)) % (c.n - 1); else ft = Math.min(ft, c.n - 1);
      const f0 = Math.floor(ft), f1 = Math.min(c.n - 1, f0 + 1), a = ft - f0;
      for (let i = 0; i < nb; i++) {
        const o0 = (f0 * nb + i) * 10, o1 = (f1 * nb + i) * 10;
        for (let k = 0; k < 10; k++) L[k] = c.d[o0 + k] * (1 - a) + c.d[o1 + k] * a;
        // 四元数の向きをそろえて足す
        const ai = i * 10;
        if (wsum > 0 && acc[ai + 3] * L[3] + acc[ai + 4] * L[4] + acc[ai + 5] * L[5] + acc[ai + 6] * L[6] < 0) for (let k = 3; k < 7; k++) L[k] = -L[k];
        for (let k = 0; k < 10; k++) acc[ai + k] += L[k] * w;
      }
      wsum += w;
    }
    if (wsum === 0) acc.set(this.rest.subarray(0, nb * 10)); else for (let k = 0; k < acc.length; k++) acc[k] /= wsum;
    for (let i = 0; i < nb; i++) {
      const o = i * 10;
      let qx = acc[o + 3], qy = acc[o + 4], qz = acc[o + 5], qw = acc[o + 6];
      const ql = Math.hypot(qx, qy, qz, qw) || 1; qx /= ql; qy /= ql; qz /= ql; qw /= ql;
      let sx = acc[o + 7], sy = acc[o + 8], sz = acc[o + 9];
      const bs = boneScale && boneScale[i]; if (bs) { sx *= bs[0]; sy *= bs[1]; sz *= bs[2]; }
      let M = trsMat(acc[o], acc[o + 1], acc[o + 2], qx, qy, qz, qw, sx, sy, sz);
      if (extra) { const e = extra(i); if (e) M = mul(M, e); }
      const p = this.parent[i];
      this.g[i] = p >= 0 ? mul(this.g[p], M) : mul(this.root, M);
    }
    // 骨を太く・長くした分、子の位置がずれるので親の大きさをそのまま継ぐ (形を変えるため)
    for (let i = 0; i < nb; i++) this.out.set(mul(this.g[i], this.bind[i]), i * 16);
    return this.out;
  }
  boneWorld(i) { return this.g[i]; }
}
function I4() { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
function trsMat(tx, ty, tz, x, y, z, w, sx, sy, sz) {
  const xx = x * x, yy = y * y, zz = z * z, xy = x * y, xz = x * z, yz = y * z, wx = w * x, wy = w * y, wz = w * z;
  return new Float32Array([
    (1 - 2 * (yy + zz)) * sx, 2 * (xy + wz) * sx, 2 * (xz - wy) * sx, 0,
    2 * (xy - wz) * sy, (1 - 2 * (xx + zz)) * sy, 2 * (yz + wx) * sy, 0,
    2 * (xz + wy) * sz, 2 * (yz - wx) * sz, (1 - 2 * (xx + yy)) * sz, 0,
    tx, ty, tz, 1]);
}
export function mul(a, b) { const r = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) r[j * 4 + i] = a[i] * b[j * 4] + a[4 + i] * b[j * 4 + 1] + a[8 + i] * b[j * 4 + 2] + a[12 + i] * b[j * 4 + 3]; return r; }
export async function loadRig(name) {
  const [meta, bin] = await Promise.all([fetch(`assets/m3d/${name}.json`).then((r) => r.json()), fetch(`assets/m3d/${name}.bin`).then((r) => r.arrayBuffer())]);
  if (meta.indexed) {   // 点と三角形の番号 → 三角形ごとの点に広げる
    const U = new Float32Array(bin, 0, meta.nuniq * 12), I = new Uint32Array(bin, meta.nuniq * 48), V = new Float32Array(I.length * 12);
    for (let t = 0; t < I.length; t++) V.set(U.subarray(I[t] * 12, I[t] * 12 + 12), t * 12);
    const r = new Rig(meta, V); r.index = I; return r;
  }
  return new Rig(meta, new Float32Array(bin));
}
