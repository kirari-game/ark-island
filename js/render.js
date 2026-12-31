// 画面に描く: 地形・資源・生物・プレイヤー・建築
import { M4 } from "./gl.js";
import { buildModel, Animator, boneMatrices, mul4, rotMat } from "./bedrock.js";
import { buildChunk, chunkNodes, SEA, groundY } from "./terrain.js";
import { entDef, loadImage, DATA, CREATURE_SCALE } from "./assets.js";
import { pieceGeo } from "./pieces.js";
import { Lit, mul4 as mulL, rotXYZ } from "./lit.js";
import { buildTool } from "./tools3d.js";
import { buildCreature, paletteFrom, defaultPal, animate, buildHuman } from "./creature3d.js";
import { SPECIES3D, COLOR_FIX } from "./species3d.js";
import { buildNode } from "./nodes3d.js";
import { RIG_SPECIES, rigModel, rigPose, variantPal, makeSaddle, seatWorld, applyPaint } from "./rigspecies.js";
import { hex2rgb } from "./paint.js";
let TOOL_TILT = -15; window.__tilt = (v) => (TOOL_TILT = v);
const LOD = (d2) => (d2 <= 9 ? 1 : d2 <= 36 ? 2 : 4);   // 近い所は1m、遠いと荒く

const TOOL_KEYS = new Set(["bow", "compound_bow", "crossbow", "electric_prod", "fishing_rod", "flare_gun", "lance", "metal_hatchet", "metal_pick", "metal_sickle", "pike", "slingshot", "spear", "spyglass", "stone_hatchet", "stone_pick", "sword", "torch", "wooden_club"]);

export class Scene {
  constructor(gl) {
    this.gl = gl; this.lit = new Lit(gl);
    this.chunks = new Map();
    this.btex = new Map(); this.stMesh = new Map(); this.anims = new Map();
    this.tools = new Map(); this.nodeHidden = new Map();
    this.models = new Map();   // 生物の種類 → 立体
    this.humans = new Map();   // 名前 → 人の立体
    this.nodeMeshes = new Map();
    this.time = 0;
  }
  // ---- 地形 ----
  updateChunks(px, pz, R) {
    const lit = this.lit, gl = this.gl, ccx = Math.floor(px / 16), ccz = Math.floor(pz / 16);
    for (const [k, c] of this.chunks) if (Math.abs(c.x - ccx) > R + 2 || Math.abs(c.z - ccz) > R + 2) { gl.free(c.land); gl.free(c.water); this.chunks.delete(k); }
    const want = [];
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
      const d2 = dx * dx + dz * dz; if (d2 > R * R + 1) continue;
      const k = (ccx + dx) + "," + (ccz + dz), c = this.chunks.get(k), lod = LOD(d2);
      if (!c) want.push([d2, ccx + dx, ccz + dz, lod]); else if (lod < c.lod) want.push([d2 + 0.5, ccx + dx, ccz + dz, lod]);
    }
    want.sort((a, b) => a[0] - b[0]);
    const t0 = performance.now();
    for (const [, x, z, lod] of want) {
      const m = buildChunk(x, z, lod), k = x + "," + z, old = this.chunks.get(k);
      if (old) { gl.free(old.land); gl.free(old.water); }
      this.chunks.set(k, { land: lit.mesh(m.land), water: m.water.length ? lit.mesh(m.water) : null, x, z, lod });
      if (performance.now() - t0 > 8) break;
    }
    return want.length;
  }
  // ---- 生物の立体 (はじめて見た時に作る) ----
  modelOf(sp, v = 0, paintStr = "") {
    const key = sp + "#" + v + "#" + paintStr, paint = paintStr ? paintStr.split(",") : null;
    let m = this.models.get(key);
    if (m !== undefined) return m;
    this.models.set(key, null);
    if (RIG_SPECIES[sp]) { rigModel(this.lit, sp, false, v, paint).then((md) => this.models.set(key, { ...md, rigged: true })).catch((e) => { console.warn(e); this.models.delete(key); RIG_SPECIES[sp] = null; }); return null; }
    const spec = SPECIES3D[sp];
    if (!spec) { this.models.set(key, false); return false; }
    const name = sp.replace("ark:", "");
    const make = (pal) => {
      const fx = COLOR_FIX[sp]; if (fx?.pal) Object.assign(pal, fx.pal); if (fx?.tint) for (const k of ["base", "dark", "accent"]) pal[k] = pal[k].map((v, i) => v * 0.6 + fx.tint[i] * 0.4);
      pal = applyPaint(variantPal(pal, v), paint);
      const md = buildCreature(spec, pal);
      const P = DATA.PHYS[sp] || {};
      const scale = Math.max(0.15, (P.h || 1) / Math.max(0.2, md.height));
      // サドル (腰の上)
      const sp0 = spec.spine[spec.pelvis ?? 2], top = sp0[1] + (sp0[3] ?? sp0[2]), bot = sp0[1] - (sp0[3] ?? sp0[2]);
      const seat = { bone: md.sk.id("s" + (spec.pelvis ?? 2)), p: [0, top, sp0[0]] };
      const saddleMesh = this.lit.mesh(makeSaddle(seat.p, sp0[2], top, bot, 2, 0, seat.bone, md.height));
      this.models.set(key, { ...md, mesh: this.lit.mesh(md.data), scale, seat, saddleMesh });
    };
    fetch(`assets/ent/${name}.json`).then((r) => (r.ok ? r.json() : null)).then((d) => (d ? loadImage("assets/" + d.tex) : null)).then((img) => make(img ? paletteFrom(img) : defaultPal())).catch(() => make(defaultPal()));
    return null;
  }
  humanOf(name, look = "") {
    const key = name + "|" + look;
    let h = this.humans.get(key);
    if (!h) { let s = 0; for (const ch of name) s = (s * 31 + ch.charCodeAt(0)) >>> 0; const md = buildHuman(s, look); h = { ...md, mesh: this.lit.mesh(md.data) }; this.humans.set(key, h); if (this.humans.size > 60) this.humans.delete(this.humans.keys().next().value); }
    return h;
  }
  nodeMesh(id, rot) {
    const v = Math.floor(rot / 90) % 3, k = id + v;
    let m = this.nodeMeshes.get(k);
    if (!m) { m = this.lit.mesh(buildNode(id, v + 1)); this.nodeMeshes.set(k, m); }
    return m;
  }
  btexOf(name) {
    let t = this.btex.get(name);
    if (t !== undefined) return t;
    this.btex.set(name, null);
    if (name.startsWith("c:")) {
      const c = document.createElement("canvas"); c.width = c.height = 4; const x = c.getContext("2d"); x.fillStyle = name.slice(2); x.fillRect(0, 0, 4, 4);
      this.btex.set(name, this.gl.texFromImage(c, true));
    } else loadImage(`assets/blk/${name}.png`).then((img) => this.btex.set(name, this.gl.texFromImage(img, true))).catch(() => this.btex.set(name, this.gl.white));
    return null;
  }
  toolOf(item) {
    const key = item?.replace("ark:", "");
    if (!key || !TOOL_KEYS.has(key)) return null;
    let t = this.tools.get(key);
    if (t !== undefined) return t;
    this.tools.set(key, null);
    fetch(`assets/tool/${key}.json`).then((r) => (r.ok ? r.json() : null)).then(async (d) => {
      if (!d) return;
      for (const b of d.geo.bones) if (b.parent === "rightItem") b.parent = null;
      const m = buildModel(d.geo); for (const b of m.bones) b.mesh = b.verts.length ? this.gl.mesh(b.verts) : null;
      const img = await loadImage("assets/" + d.tex);
      this.tools.set(key, { model: m, tex: this.gl.texFromImage(img) });
    }).catch(() => {});
    return null;
  }

  // ---- 描く ----
  drawEntity(e, base, pose, opt) {
    const mats = boneMatrices(e.model, pose, base);
    for (const b of e.model.bones) if (b.mesh) this.gl.draw(b.mesh, e.tex, mats[b.name], opt);
    return mats;
  }
  creaturePose(c, def, dt, P) {
    let st = this.anims.get(c.id);
    if (!st) { st = { a: def.anim(), life: Math.random() * 10, dist: 0, spd: 0 }; this.anims.set(c.id, st); }
    st.life += dt; st.spd += ((c.move ?? 0) - st.spd) * Math.min(1, dt * 6); st.dist += st.spd * dt * 4;
    const ctx = { Q: { life_time: st.life, anim_time: 0, modified_move_speed: Math.min(1, st.spd), modified_distance_moved: st.dist, ground_speed: st.spd * 4, is_moving: st.spd > 0.05 ? 1 : 0, is_on_ground: 1, is_in_water: c.inWater ? 1 : 0, delta_time: dt, is_baby: 0, is_alive: 1, health: 1, scale: 1 }, P };
    return { pose: st.a.pose(ctx, st.life), scale: st.a.scale(ctx) * CREATURE_SCALE };
  }
  creatureState(c, dt, md) {
    let st = this.anims.get(c.id);
    if (!st) { st = { t: Math.random() * 10, ph: Math.random() * 6, px: c.x, pz: c.z, atkT: 0 }; this.anims.set(c.id, st); }
    st.t += dt;
    const d = Math.hypot(c.x - st.px, c.z - st.pz); st.px = c.x; st.pz = c.z;
    const hip = (md.spec.spine[md.spec.pelvis ?? 2]?.[1] ?? 1) * md.scale;
    st.ph += (d / Math.max(0.3, hip * 1.4)) * Math.PI;
    if (c.atk) st.atkT = Math.min(1, st.atkT + dt * 2.5); else st.atkT = 0;
    return st;
  }
  drawCreature(c, dt, opt) {
    const vid = String(c.id).replace(/^c/, ''); let vh = 0; for (const ch of vid) vh = (vh * 31 + ch.charCodeAt(0)) >>> 0;
    const S0 = DATA.SPECIES[c.sp] || {};
    const saddled = !!(c.saddled ?? (c.tamed && S0.saddle && c.inv && c.inv[S0.saddle] > 0));
    const platformed = !!(c.platformed ?? (c.tamed && S0.platform && c.inv && c.inv[S0.platform] > 0));
    const md = this.modelOf(c.sp, c.color ?? (vh % 4), c.paintS || "");
    if (md === false) {   // 設計図がまだ無い種類は前の模型
      const e = entDef(this.gl, c.sp); if (!e) return;
      const props = { "ark:ko": c.ko ? 1 : 0, "ark:age": 1 };
      const { pose, scale } = this.creaturePose(c, e, dt, (k) => props[k] ?? 0);
      this.drawEntity(e, M4.ent(c.x, c.y, c.z, c.yaw, scale), pose, opt?.tint ? { tint: opt.tint } : null);
      c._h = e.height * scale; return;
    }
    if (!md) return;
    if (md.rigged) {
      let st = this.anims.get(c.id);
      if (!st) { st = { t: Math.random() * 10, ph: 0, px: c.x, pz: c.z, atkT: 0, ko: 0 }; this.anims.set(c.id, st); }
      st.t += dt;
      const d = Math.hypot(c.x - st.px, c.z - st.pz); st.px = c.x; st.pz = c.z;
      const r = md.rig, wclip = r.clips.walk || r.clips.walking || r.clips.swimming || r.clips.flying;
      // 足が地面をすべらないように: 進んだ距離で歩きの動きを進める
      const stride = md.hip * 1.6; if (wclip) st.ph += (d / stride) * wclip.len;
      if (c.atk) st.atkT = Math.min(1, st.atkT + dt * 1.5); else st.atkT = 0;
      const S = DATA.SPECIES[c.sp] || {};
      const bones = rigPose(md, { t: st.t, ph: st.ph, move: c.ko ? 0 : Math.min(1, (c.move ?? 0) * 1.2), ko: c.ko, atk: c.atk, atkT: st.atkT, biped: !!c.biped, fly: !!S.flyer && c.y > groundY(c.x, c.z) + 1.2 });
      const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), MM = new Float32Array([cy, 0, -sy, 0, 0, 1, 0, 0, sy, 0, cy, 0, c.x, c.y, c.z, 1]);
      this.lit.draw(md.mesh, MM, { bones, detail: 0.35, tint: opt?.tint });
      if (platformed && md.platformMesh) this.lit.draw(md.platformMesh, MM, { bones, detail: 0.3 });
      else if (saddled && md.saddleMesh) this.lit.draw(md.saddleMesh, MM, { bones, detail: 0.3 });
      c._seat = seatWorld(md, bones, MM); c._seatHalf = md.seat?.half; c._h = md.height; return;
    }
    const st = this.creatureState(c, dt, md);
    const S = DATA.SPECIES[c.sp] || {};
    const air = !!(S.flyer || md.spec.fly) && c.y > groundY(c.x, c.z) + 1.2;
    const bones = animate(md, st, { move: c.ko ? 0 : Math.min(1, (c.move ?? 0) * 1.2), ko: c.ko, atk: c.atk, fly: !!(S.flyer || md.spec.fly), airborne: air });
    const s = md.scale, cy = Math.cos(c.yaw), sy = Math.sin(c.yaw);
    const M = new Float32Array([cy * s, 0, -sy * s, 0, 0, s, 0, 0, sy * s, 0, cy * s, 0, c.x, c.y, c.z, 1]);
    this.lit.draw(md.mesh, M, { bones, detail: 0.5, tint: opt?.tint });
    if (platformed && md.platformMesh) this.lit.draw(md.platformMesh, M, { bones, detail: 0.3 });
    else if (saddled && md.saddleMesh) this.lit.draw(md.saddleMesh, M, { bones, detail: 0.3 });
    c._seat = seatWorld(md, bones, M); c._seatHalf = (md.seat ? DATA.SPECIES && (md.spec.spine[md.spec.pelvis ?? 2][2]) * s : 0.4); c._h = md.height * s;
  }
  drawWorld(view, me, dt, list) {
    const gl = this.gl, lit = this.lit;
    this.time += dt;
    // 地形
    for (const c of this.chunks.values()) lit.draw(c.land, null, { detail: 1 });
    // 資源
    for (const n of list.nodes) {
      if (this.nodeHidden.get(n.key)) continue;
      const a = (n.rot * Math.PI) / 180, c = Math.cos(a), si = Math.sin(a);
      lit.draw(this.nodeMesh(n.id, n.rot), new Float32Array([c, 0, -si, 0, 0, 1, 0, 0, si, 0, c, 0, n.x, n.y, n.z, 1]), { detail: 0.7 });
    }
    // 死体
    for (const c of list.co) this.drawCreature({ ...c, id: "c" + c.id, ko: true, move: 0 }, dt, { tint: [0.25, 0.1, 0.05, 0.25] });
    // 生物
    for (const c of list.cr) this.drawCreature(c, dt, c.hurt ? { tint: [1, 0, 0, 0.35] } : null);
    // ほかのプレイヤー
    for (const p of list.pl) if (!p.me && !p.dead) this.drawHuman(p, dt);
    if (me.third && !me.dead) this.drawHuman(me, dt);
    // 建築 (板の絵)
    for (const s of list.st) this.drawPiece(s, null);
    // 水 (半透明)
    gl.blend(true);
    for (const c of this.chunks.values()) if (c.water) lit.draw(c.water, null, { alpha: 0.78, water: true, detail: 0 });
    if (list.ghost) this.drawPiece(list.ghost, { alpha: 0.45, cut: 0, tint: list.ghost.ok ? [0.2, 1, 0.3, 0.35] : [1, 0.2, 0.2, 0.45] });
    for (const pr of list.proj) this.drawBox(pr.x, pr.y, pr.z, 0.08, "c:#8a7a5a");
    gl.blend(false);
  }
  drawBox(x, y, z, r, tex) {
    const k = "box" + r + tex;
    let m = this.stMesh.get(k);
    if (!m) { const g = { parts: {} }; const v = []; const q = (p, L) => { for (const i of [0, 1, 2, 0, 2, 3]) v.push(p[i][0], p[i][1], p[i][2], 0, 0, L); };
      const a = -r, b = r; q([[a, b, a], [b, b, a], [b, b, b], [a, b, b]], 1); q([[a, a, a], [b, a, a], [b, b, a], [a, b, a]], 0.8); q([[a, a, b], [b, a, b], [b, b, b], [a, b, b]], 0.8); q([[a, a, a], [a, a, b], [a, b, b], [a, b, a]], 0.7); q([[b, a, a], [b, a, b], [b, b, b], [b, b, a]], 0.7);
      void g; m = this.gl.mesh(new Float32Array(v)); this.stMesh.set(k, m); }
    const t = this.btexOf(tex);
    this.gl.draw(m, t, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]));
  }
  drawPiece(s, opt) {
    const key = s.piece + (s.open ? ":o" : "");
    let m = this.stMesh.get(key);
    if (!m) {
      const g = pieceGeo(s.piece, s.open);
      m = Object.entries(g.parts).map(([tex, v]) => ({ tex, mesh: this.gl.mesh(new Float32Array(v)) }));
      this.stMesh.set(key, m);
    }
    const a = (s.rot & 3) * Math.PI / 2, c = Math.cos(a), si = Math.sin(a);
    // rot: 1 で 90° (x→-z)
    const M = new Float32Array([c, 0, -si, 0, 0, 1, 0, 0, si, 0, c, 0, s.x, s.y, s.z, 1]);
    const paint = s.paint && !opt ? { paint: [...hex2rgb(s.paint), 0.85] } : opt;
    for (const p of m) {
      if (p.tex === "@canvas") { const t = this.canvasTex(s); const fl = s.piece.includes("flag") && !opt ? { wave: [performance.now() / 1000 + (s.id?.length ?? 0), s.piece === "multi_flag" ? 0.07 : 0.09] } : opt; if (t) this.gl.draw(p.mesh, t, M, fl); continue; }
      const t = this.btexOf(p.tex); if (t) this.gl.draw(p.mesh, t, M, paint);
    }
    if (s.piece === "campfire" && s.lit) {
      this.gl.blend(true);
      const f = 0.15 + Math.sin(performance.now() / 90) * 0.03;
      this.drawBox(s.x, s.y + 0.35, s.z, f + 0.08, "c:#ff9a2a"); this.drawBox(s.x, s.y + 0.55, s.z, f, "c:#ffd23a");
      this.gl.blend(false);
    }
  }
  // 看板・旗の絵 (落書き)。まだ描いていない時は無地
  canvasTex(s) {
    const key = s.img ? "img:" + s.id + ":" + s.img.length + ":" + s.img.slice(-24) : s.piece.startsWith("metal") ? "c:#a7a9ab" : s.piece === "painting_canvas" ? "c:#ece6d6" : s.piece.includes("flag") ? "c:#d9cfb6" : "c:#a58257";
    if (!s.img) return this.btexOf(key);
    let t = this.btex.get(key);
    if (t !== undefined) return t;
    this.btex.set(key, null);
    for (const k of this.btex.keys()) if (k.startsWith("img:" + s.id + ":") && k !== key) { this.btex.delete(k); }
    const img = new Image(); img.onload = () => this.btex.set(key, this.gl.texFromImage(img)); img.src = s.img;
    return this.btexOf(s.piece.includes("flag") ? "c:#d9cfb6" : "c:#a58257");
  }
  drawHuman(p, dt, fp = false) {
    let st = this.anims.get("p" + p.id);
    if (!st) { st = { life: 0, dist: 0, spd: 0 }; this.anims.set("p" + p.id, st); }
    st.life += dt; st.spd += ((p.move ?? 0) - st.spd) * Math.min(1, dt * 8); st.dist += st.spd * dt * 9;
    const run = Math.min(1, st.spd), ph = st.dist;
    const sw = Math.sin(ph) * 34 * run, hit = Math.sin((p.swing ?? 0) * Math.PI);
    const look = -(p.pitch ?? 0) * 180 / Math.PI;
    const knee = (o) => Math.max(0, Math.sin(ph + o)) * 60 * run;
    const br = Math.sin(st.life * 1.7);
    const R = {
      hips: [0, Math.sin(ph) * 6 * run, 0],
      body: [4 * run + hit * 6 + br * 0.8, -Math.sin(ph) * 8 * run - hit * 14, 0],
      head: [Math.max(-60, Math.min(60, look)) * 0.7 - 4 * run, Math.sin(ph) * 4 * run, 0],
      rightarm: [-sw - (p.hold ? 20 : 0) - hit * 110 + br, 0, -4 - hit * 8], rightforearm: [-(p.hold ? 35 : 10) - 20 * run + hit * 40, 0, 0], righthand: [p.hold ? 10 : 0, 0, 0],
      leftarm: [sw + br, 0, 4], leftforearm: [-10 - 20 * run, 0, 0],
      rightleg: [sw, 0, 0], rightshin: [knee(Math.PI / 2), 0, 0], rightfoot: [-knee(Math.PI / 2) * 0.3, 0, 0],
      leftleg: [-sw, 0, 0], leftshin: [knee(-Math.PI / 2), 0, 0], leftfoot: [-knee(-Math.PI / 2) * 0.3, 0, 0],
    };
    const Mv = { hips: [0, -Math.abs(Math.cos(ph)) * 0.035 * run, 0] };
    if (p.ride) { const sp = Math.min(70, Math.max(25, Math.atan2((p.rideHalf ?? 0.35) + 0.05, 0.42) * 180 / Math.PI)); R.rightleg = [-50, 0, -sp]; R.leftleg = [-50, 0, sp]; R.rightshin = [70, 0, sp * 0.5]; R.leftshin = [70, 0, -sp * 0.5]; R.body = [0, 0, 0]; R.hips = [0, 0, 0]; }
    if (p.fpArm != null) { R.rightarm = [-62 - hit * 60, -10, -4]; R.rightforearm = [-28 + hit * 20, 0, 0]; }
    const h = this.humanOf(p.name || "?", p.look || "");
    const bones = h.sk.pose(R, Mv);
    const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw);
    const M = new Float32Array([cy, 0, -sy, 0, 0, 1, 0, 0, sy, 0, cy, 0, p.x, p.y, p.z, 1]);
    if (!fp) this.lit.draw(h.mesh, M, { bones, detail: 0.3 });
    else {
      // 一人称: 右腕だけ (ほかの骨はつぶして見えなくする)
      const only = new Float32Array(bones); const keep = new Set(["rightarm", "rightforearm", "righthand"].map((n) => h.sk.id(n)));
      for (let i = 0; i < h.sk.bones.length; i++) if (!keep.has(i)) only.fill(0, i * 16, i * 16 + 16);
      this.lit.draw(h.mesh, M, { bones: only, detail: 0.3 });
    }
    const key = p.hold?.replace("ark:", "");
    if (key && TOOL_KEYS.has(key)) {
      let tm = this.tools.get(key);
      if (!tm) { tm = this.lit.mesh(buildTool(key)); this.tools.set(key, tm); }
      const R = rotXYZ(TOOL_TILT, 0, 0), T = new Float32Array([R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0, 0, 0, 0, 1]);
      this.lit.draw(tm, mulL(mulL(M, h.sk.boneMat("righthand")), T), { detail: 0.3 });
    }
  }
}
export { chunkNodes, SEA };
