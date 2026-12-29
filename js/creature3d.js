// 生物の立体モデル: 体の設計図 (spec) から、なめらかな体・骨・動きを作る
// 前は +z、上は +y。設計図は「腰の高さ 1」くらいの大きさで書き、最後に当たり判定の高さに合わせて大きさを変える
import { Mesher, Skeleton, add, sub, mulS, norm, cross, lerp, mix3, hex, hashf } from "./lit.js";

// ================= 体の作り方 =================
export function buildCreature(spec, pal) {
  const M = new Mesher(), bones = [], B = (name, parent, pos) => { bones.push({ name, parent, pos }); return name; };
  const sp = spec.spine;                      // [[z, y, rx, ry], ...] 尾の先 → 頭の付け根
  const pel = spec.pelvis ?? Math.floor(sp.length / 2);
  B("root", null, [0, 0, 0]);
  // 背骨の骨: 腰から前と後ろへつなぐ
  const sb = [];
  sb[pel] = B("s" + pel, "root", [0, sp[pel][1], sp[pel][0]]);
  for (let i = pel + 1; i < sp.length; i++) sb[i] = B("s" + i, sb[i - 1], [0, sp[i][1], sp[i][0]]);
  for (let i = pel - 1; i >= 0; i--) sb[i] = B("s" + i, sb[i + 1], [0, sp[i][1], sp[i][0]]);
  const last = sp.length - 1, hb = [0, sp[last][1], sp[last][0]];
  const hd = spec.head || { len: 0.4, h: 0.2, w: 0.18 };
  const pitch = ((hd.pitch ?? 10) * Math.PI) / 180;
  const fwd = [0, -Math.sin(pitch), Math.cos(pitch)];
  B("head", sb[last], hb);
  B("jaw", "head", add(hb, [0, -hd.h * 0.35, hd.len * 0.08]));
  const ix = (n) => bones.findIndex((b) => b.name === n);
  const colBody = bodyColor(spec, pal);

  // ---- 胴体 (尾の先から頭の付け根まで1本の筒) ----
  const pts = sp.map((p) => [0, p[1], p[0]]), rad = sp.map((p) => [p[2], p[3] ?? p[2]]);
  M.tube(pts, rad, sb.map((n) => ix(n)), colBody, { seg: 16, steps: 5, shape: spec.bodyShape });
  // 頭の付け根のほお (頭と首をなめらかにつなぐ)
  if (spec.cheek !== false && spec.head) { const hd0 = spec.head; M.blob(add([0, sp[sp.length - 1][1], sp[sp.length - 1][0]], [0, 0, hd0.len * 0.12]), [hd0.w * 1.05, hd0.h * 0.62, hd0.len * 0.28], ix("head"), colBody, 12); }

  // ---- 頭 ----
  const H = ix("head"), J = ix("jaw");
  const tipW = hd.tip ?? 0.35, hl = hd.len, hh = hd.h, hw = hd.w;
  const at = (t, dy = 0, dx = 0) => add(add(hb, mulS(fwd, hl * t)), [dx, dy, 0]);
  const headR = (t) => { const k = 1 - (1 - tipW) * Math.pow(t, hd.taper ?? 1.2); return [hw * k, hh * k * (1 - 0.15 * t)]; };
  const ht = [0, 0.25, 0.5, 0.75, 1];
  if (hd.jaw !== false) {
    // 上あご (少し上) と下あご
    M.tube(ht.map((t) => at(t, hh * 0.12)), ht.map((t) => { const r = headR(t); return [r[0], r[1] * 0.62]; }), ht.map(() => H), colBody, { seg: 12, steps: 2 });
    const jl = hd.jawLen ?? 0.92;
    M.tube(ht.map((t) => at(t * jl, -hh * 0.32 - t * hh * 0.05)), ht.map((t) => { const r = headR(t * jl); return [r[0] * 0.9, r[1] * 0.38]; }), ht.map(() => J), colBody, { seg: 10, steps: 2 });
    if (spec.teeth) for (let t = 0.3; t < 0.95; t += 0.09) for (const s of [-1, 1]) {
      const r = headR(t), w = r[0] * 0.85;
      M.cone(add(at(t, hh * 0.12 - r[1] * 0.5), [s * w, 0, 0]), add(at(t, hh * 0.12 - r[1] * 0.5 - hh * 0.16), [s * w, 0, 0]), hh * 0.035, H, [0.95, 0.92, 0.82], 5);
      M.cone(add(at(t * jl, -hh * 0.32 + r[1] * 0.3), [s * w * 0.85, 0, 0]), add(at(t * jl, -hh * 0.32 + r[1] * 0.3 + hh * 0.12), [s * w * 0.85, 0, 0]), hh * 0.03, J, [0.95, 0.92, 0.82], 5);
    }
  } else M.tube(ht.map((t) => at(t)), ht.map((t) => headR(t)), ht.map(() => H), colBody, { seg: 12, steps: 2 });
  if (hd.beak) { const r = headR(1); M.cone(at(0.92, hh * 0.05), at(1 + hd.beak, -hh * (hd.beakDown ?? 0.15)), Math.max(r[0], r[1]) * 1.05, H, pal.beak ?? [0.82, 0.68, 0.36], 8); }
  // 目
  const et = hd.eye ?? 0.3, er = Math.max(0.012, hh * (hd.eyeR ?? 0.13));
  for (const s of [-1, 1]) { const r = headR(et); M.blob(add(at(et, hh * 0.3), [s * r[0] * 0.86, 0, 0]), [er * 0.6, er, er], H, hd.eyeCol ?? [0.06, 0.05, 0.04], 8); if (hd.eyeCol) M.blob(add(at(et, hh * 0.3), [s * r[0] * 0.92, 0, er * 0.2]), [er * 0.3, er * 0.45, er * 0.45], H, [0.04, 0.03, 0.02], 6); }
  if (hd.nose) M.blob(at(1.0, hh * 0.1), [hw * tipW * 0.5, hh * tipW * 0.32, hh * 0.08], H, hd.nose, 8);

  // ---- 足 ----
  (spec.legs || []).forEach((L, li) => {
    const p = sp[L.at], hipY = p[1] - (p[3] ?? p[2]) * (L.drop ?? 0.35), hz = p[0] + (L.dz ?? 0);
    for (const s of [-1, 1]) {
      const hx = s * (L.x ?? p[2] * 0.75), nm = "l" + li + (s < 0 ? "r" : "l");
      const len = hipY, st = L.style || "digi", r = L.r ?? 0.12;
      let k, a, f;
      const sx = L.spread ?? 0;
      if (st === "digi") { k = [hx + s * sx * 0.3, hipY - len * 0.42, hz + len * 0.18]; a = [hx + s * sx * 0.5, hipY - len * 0.83, hz - len * 0.12]; f = [hx + s * sx * 0.5, 0.02, hz + len * 0.08]; }
      else if (st === "front") { k = [hx, hipY - len * 0.45, hz - len * 0.08]; a = [hx, hipY - len * 0.88, hz + len * 0.02]; f = [hx, 0.02, hz + len * 0.08]; }
      else if (st === "sprawl") { k = [hx + s * len * 0.55, hipY - len * 0.15, hz + len * 0.05]; a = [hx + s * len * 0.7, len * 0.1, hz + len * 0.08]; f = [hx + s * len * 0.75, 0.02, hz + len * 0.2]; }
      else if (st === "insect") { const o = L.out ?? 1; k = [hx + s * len * 0.55 * o, hipY + len * 0.3, hz + (L.lean ?? 0) * len * 0.4]; a = [hx + s * len * 0.95 * o, len * 0.3, hz + (L.lean ?? 0) * len * 0.8]; f = [hx + s * len * 1.05 * o, 0.01, hz + (L.lean ?? 0) * len * 0.9]; }
      else { k = [hx, hipY - len * 0.48, hz + len * 0.03]; a = [hx, hipY - len * 0.9, hz]; f = [hx, 0.02, hz + len * 0.05]; }   // pillar
      const t = B(nm + "1", sb[L.at], [hx, hipY, hz]), sh = st === "insect" ? t : B(nm + "2", t, k), ft = st === "insect" ? t : B(nm + "3", sh, a);
      const rr = L.rs ?? (st === "digi" ? [1.7, 0.95, 0.5, 0.38] : st === "front" || st === "pillar" ? [1.35, 0.9, 0.7, 0.75] : [1.2, 0.8, 0.5, 0.4]);
      M.tube([[hx * 0.85, hipY + r * 0.9, hz], k, a, f], rr.map((q) => [r * q, r * q * (L.flat ?? 1)]), [ix(t), ix(sh), ix(ft), ix(ft)], colBody, { seg: 10, steps: 3 });
      // ふともも・肩の筋肉 (体とつながる大きな肉)
      if (st !== "insect") { const mid = add(mulS([hx * 0.9, hipY + r * 0.3, hz], 0.55), mulS(k, 0.45)); const ln = Math.hypot(k[1] - hipY, k[2] - hz) * 0.62; M.blob(mid, [r * (L.thigh ?? 1.45), ln, r * (L.thigh ?? 1.45) * 1.15], ix(t), colBody, 12); }
      if (L.toes) for (let q = -1; q <= 1; q++) M.cone(f, add(f, [q * r * 0.6 + s * 0.02, -0.01, r * 1.4]), r * 0.22, ix(ft), pal.claw ?? [0.2, 0.18, 0.15], 5);
      if (L.hoof) M.blob(add(f, [0, 0.02, 0]), [r * 0.55, r * 0.35, r * 0.6], ix(ft), pal.claw ?? [0.18, 0.15, 0.12], 8);
      if (L.sickle) M.cone(add(a, [0, -len * 0.08, len * 0.05]), add(a, [0, len * 0.02, len * 0.22]), r * 0.18, ix(ft), [0.15, 0.12, 0.1], 5);
    }
  });
  // ---- 腕 (2本足の手) ----
  if (spec.arms) {
    const A = spec.arms, p = sp[A.at], y0 = p[1] - (p[3] ?? p[2]) * 0.3, z0 = p[0] + (A.dz ?? 0.05);
    for (const s of [-1, 1]) {
      const x0 = s * p[2] * 0.8, l = A.len, nm = "a" + (s < 0 ? "r" : "l");
      const e = A.hang ? [x0 + s * l * 0.08, y0 - l * 0.48, z0 - l * 0.05] : [x0 + s * l * 0.1, y0 - l * 0.45, z0 + l * 0.1], w = A.hang ? [x0 + s * l * 0.1, y0 - l * 0.85, z0 + l * 0.08] : [x0 + s * l * 0.1, y0 - l * 0.6, z0 + l * 0.5], h = A.hang ? [x0 + s * l * 0.1, y0 - l * 0.98, z0 + l * 0.12] : [x0 + s * l * 0.1, y0 - l * 0.7, z0 + l * 0.75];
      const u = B(nm + "1", sb[A.at], [x0, y0, z0]), f = B(nm + "2", u, e);
      M.tube([[x0, y0, z0], e, w, h], [[A.r, A.r], [A.r * 0.75, A.r * 0.75], [A.r * 0.55, A.r * 0.5], [A.r * 0.3, A.r * 0.3]], [ix(u), ix(f), ix(f), ix(f)], colBody, { seg: 8, steps: 3 });
      for (let q = 0; q < (A.claws ?? 2); q++) M.cone(h, add(h, [s * q * A.r * 0.3, -A.r * 0.8, A.r * (A.clawLen ?? 1)]), A.r * 0.18, ix(f), pal.claw ?? [0.2, 0.18, 0.15], 5);
      if (A.feather) M.plate([e, w, h, add(h, [s * A.len * 0.03, -A.len * 0.18, -A.len * 0.05]), add(e, [s * A.len * 0.03, -A.len * 0.2, -A.len * 0.1])], 0.01, [ix(f), ix(f), ix(f), ix(f), ix(f)], mix3(pal.base, pal.accent, 0.5));
    }
  }
  // ---- つばさ ----
  if (spec.wings) {
    const Wg = spec.wings, p = sp[Wg.at], y0 = p[1] + (p[3] ?? p[2]) * 0.4, z0 = p[0];
    for (const s of [-1, 1]) {
      const nm = "w" + (s < 0 ? "r" : "l"), sp1 = Wg.span * 0.45, sp2 = Wg.span;
      const sh = [s * p[2] * 0.6, y0, z0], el = [s * sp1, y0 + Wg.span * 0.05, z0 + Wg.span * 0.05], tip = [s * sp2, y0 - Wg.span * 0.02, z0 - Wg.span * 0.12];
      const w1 = B(nm + "1", sb[Wg.at], sh), w2 = B(nm + "2", w1, el);
      const col = Wg.type === "insect" ? [0.82, 0.86, 0.9] : Wg.type === "feather" ? mix3(pal.base, pal.dark, 0.3) : mix3(pal.base, pal.light, 0.25);
      M.tube([sh, el, tip], [[Wg.r ?? 0.05, Wg.r ?? 0.05], [(Wg.r ?? 0.05) * 0.7, (Wg.r ?? 0.05) * 0.7], [0.01, 0.01]], [ix(w1), ix(w2), ix(w2)], colBody, { seg: 6, steps: 3 });
      const back = Wg.chord ?? Wg.span * 0.35;
      M.plate([sh, el, tip, [s * sp2 * 0.75, y0, z0 - back * 0.9], [s * sp1 * 0.8, y0, z0 - back], [s * p[2] * 0.6, y0, z0 - back * 0.9]], 0.015, [ix(w1), ix(w2), ix(w2), ix(w2), ix(w1), ix(w1)], col);
    }
  }
  // ---- ひれ ----
  if (spec.fins) {
    const F = spec.fins, finC = mix3(pal.base, pal.dark, 0.55);
    if (F.tail) { const p = sp[0], q = sp[1]; const c = [0, p[1], p[0]], s = F.tail; const dir = sub([0, p[1], p[0]], [0, q[1], q[0]]);
      if (F.tailH) M.plate([c, add(c, [s, 0, -s * 0.6]), add(c, [s * 0.3, 0, -s * 0.2]), add(c, [-s * 0.3, 0, -s * 0.2]), add(c, [-s, 0, -s * 0.6])], 0.02, [ix(sb[0])], finC);
      else M.plate([c, add(c, [0, s, -s * 0.6]), add(c, [0, s * 0.2, -s * 0.25]), add(c, [0, -s * 0.2, -s * 0.25]), add(c, [0, -s * 0.8, -s * 0.6])], 0.02, [ix(sb[0])], finC); void dir; }
    if (F.dorsal) { const i = F.dorsalAt ?? pel, p = sp[i], y = p[1] + (p[3] ?? p[2]) * 0.9, s = F.dorsal; M.plate([[0, y, p[0] + s * 0.4], [0, y + s, p[0] - s * 0.3], [0, y, p[0] - s * 0.6]], 0.02, [ix(sb[i])], finC); }
    if (F.side) { const i = F.sideAt ?? pel + 1, p = sp[i], s = F.side;
      for (const q of [-1, 1]) { const b0 = [q * p[2] * 0.85, p[1] - (p[3] ?? p[2]) * 0.4, p[0]]; const nm = "f" + (q < 0 ? "r" : "l"); const fb = B(nm, sb[i], b0);
        M.plate([b0, add(b0, [q * s, -s * 0.15, -s * 0.35]), add(b0, [q * s * 0.8, -s * 0.12, -s * 0.7]), add(b0, [0, 0, -s * 0.4])], 0.03, [ix(fb)], finC);
        if (F.side2) { const p2 = sp[F.side2At ?? pel - 1], b2 = [q * p2[2] * 0.85, p2[1] - (p2[3] ?? p2[2]) * 0.4, p2[0]], fb2 = B(nm + "b", sb[F.side2At ?? pel - 1], b2);
          M.plate([b2, add(b2, [q * F.side2, -F.side2 * 0.15, -F.side2 * 0.35]), add(b2, [q * F.side2 * 0.8, -F.side2 * 0.12, -F.side2 * 0.7]), add(b2, [0, 0, -F.side2 * 0.4])], 0.03, [ix(fb2)], finC); } } }
  }
  // ---- 飾り (角・えり・背板・トゲ・帆・とさか・こうら・きば・鼻) ----
  for (const X of spec.extras || []) {
    const t = X.t;
    if (t === "horn") { const base = at(X.at ?? 0.3, hh * (X.up ?? 0.4), X.x ?? 0); M.cone(base, add(base, mulS(norm(X.dir ?? [0, 1, 0.3]), X.len)), X.r ?? hh * 0.12, H, pal.horn ?? [0.85, 0.8, 0.68], 7); if (X.mirror) { const b2 = at(X.at ?? 0.3, hh * (X.up ?? 0.4), -(X.x ?? 0)); const d = X.dir ?? [0, 1, 0.3]; M.cone(b2, add(b2, mulS(norm([-d[0], d[1], d[2]]), X.len)), X.r ?? hh * 0.12, H, pal.horn ?? [0.85, 0.8, 0.68], 7); } }
    else if (t === "frill") { const c = at(-0.05, hh * 0.3), s = X.size; const pts = []; for (let k = 0; k <= 8; k++) { const a = Math.PI * (k / 8); pts.push(add(c, [Math.cos(a) * s, Math.sin(a) * s * 0.85 + s * 0.1, -s * 0.2 - Math.sin(a) * s * 0.75])); } pts.push(add(c, [-s * 0.4, -s * 0.2, 0]), add(c, [s * 0.4, -s * 0.2, 0])); M.plate([c, ...pts.slice(0, 9)], 0.04, [H], mix3(pal.base, pal.accent, 0.5)); }
    else if (t === "plates") { for (let i = X.from; i <= X.to; i++) { const p = sp[i], y = p[1] + (p[3] ?? p[2]) * 0.85, s = X.size * Math.sin(((i - X.from + 0.5) / (X.to - X.from + 1)) * Math.PI) + X.size * 0.3; for (const q of X.double ? [-1, 1] : [0]) { const ox = q * 0.04; M.plate([[ox, y, p[0] + s * 0.45], [ox + q * s * 0.1, y + s, p[0]], [ox, y, p[0] - s * 0.45]], 0.03, [ix(sb[i])], mix3(pal.accent, pal.dark, 0.3)); } } }
    else if (t === "spikes") { for (let i = X.from; i <= X.to; i++) { const p = sp[i], y = p[1] + (p[3] ?? p[2]) * 0.5; for (const q of [-1, 1]) { const b0 = [q * p[2] * 0.6, y, p[0]]; M.cone(b0, add(b0, [q * X.len * (X.side ?? 0.7), X.len * (X.upw ?? 0.7), -X.len * 0.3]), X.r ?? 0.04, ix(sb[i]), pal.horn ?? [0.85, 0.8, 0.68], 6); } } }
    else if (t === "sail") { const pts = []; for (let i = X.from; i <= X.to; i++) { const p = sp[i]; pts.push([0, p[1] + (p[3] ?? p[2]) * 0.9, p[0]]); } const top = []; for (let i = X.to; i >= X.from; i--) { const p = sp[i], k = Math.sin(((i - X.from) / (X.to - X.from)) * Math.PI); top.push([0, p[1] + (p[3] ?? p[2]) * 0.9 + X.h * (0.25 + 0.75 * k), p[0]]); } const all = [...pts, ...top]; const bi = []; for (let i = X.from; i <= X.to; i++) bi.push(ix(sb[i])); for (let i = X.to; i >= X.from; i--) bi.push(ix(sb[i])); M.plate(all, 0.03, bi, mix3(pal.accent, pal.base, 0.4)); }
    else if (t === "crest") { const b0 = at(X.at ?? 0.35, hh * 0.45); M.tube([b0, add(b0, [0, X.len * 0.35, -X.len * 0.5]), add(b0, [0, X.len * 0.5, -X.len])], [[hh * 0.16, hh * 0.22], [hh * 0.13, hh * 0.18], [hh * 0.06, hh * 0.08]], [H, H, H], (pp, n) => shade(mix3(pal.accent, pal.light, 0.3), n), { seg: 8, steps: 3 }); }
    else if (t === "crests") { for (const q of [-1, 1]) M.plate([at(0.15, hh * 0.45, q * hw * 0.3), at(0.5, hh * 0.45, q * hw * 0.3), at(0.25, hh * 0.45 + X.h, q * hw * 0.3)], 0.02, [H], pal.accent); }
    else if (t === "dome") { M.blob(at(0.2, hh * 0.45), [hw * 0.95, hh * 0.6, hl * 0.32], H, mix3(pal.base, pal.light, 0.3), 10); }
    else if (t === "shell") { const p = sp[X.at ?? pel]; M.blob([0, p[1] + (p[3] ?? p[2]) * (X.up ?? 0.25), p[0] + (X.dz ?? 0)], X.r, ix(sb[X.at ?? pel]), (pp, n) => shellColor(pp, n, pal), 16); }
    else if (t === "club") { const p = sp[0]; M.blob([0, p[1], p[0]], [X.r * 1.3, X.r * 0.7, X.r], ix(sb[0]), mix3(pal.dark, pal.base, 0.4), 10); }
    else if (t === "tusk") { for (const q of [-1, 1]) { const b0 = at(0.7, -hh * 0.2, q * hw * 0.5); M.tube([b0, add(b0, [q * X.len * 0.12, -X.len * (X.down ?? 0.3), X.len * 0.35]), add(b0, [q * X.len * 0.28, -X.len * (X.down ?? 0.3) * 0.8 + X.len * (X.curl ?? 0.35) * 0.5, X.len * 0.7]), add(b0, [q * X.len * 0.2, -X.len * (X.down ?? 0.3) * 0.4 + X.len * (X.curl ?? 0.35), X.len * 0.75])], [[X.r, X.r], [X.r * 0.85, X.r * 0.85], [X.r * 0.55, X.r * 0.55], [X.r * 0.15, X.r * 0.15]], [H, H, H, H], [0.92, 0.88, 0.76], { seg: 7, steps: 4 }); } }
    else if (t === "trunk") { const b0 = at(0.95, -hh * 0.1); M.tube([b0, add(b0, [0, -X.len * 0.4, X.len * 0.15]), add(b0, [0, -X.len * 0.8, X.len * 0.05]), add(b0, [0, -X.len, X.len * 0.12])], [[hh * 0.22, hh * 0.22], [hh * 0.16, hh * 0.16], [hh * 0.12, hh * 0.12], [hh * 0.1, hh * 0.1]], [J, J, J, J], colBody, { seg: 8, steps: 3 }); }
    else if (t === "antler") { for (const q of [-1, 1]) { const b0 = at(0.15, hh * 0.45, q * hw * 0.4), s = X.size; const a1 = add(b0, [q * s * 0.5, s * 0.5, -s * 0.2]), a2 = add(a1, [q * s * 0.6, s * 0.15, s * 0.1]); M.tube([b0, a1, a2], [[0.025, 0.025], [0.02, 0.02], [0.01, 0.01]], [H, H, H], [0.7, 0.6, 0.45], { seg: 6, steps: 2 }); M.plate([a1, add(a2, [0, s * 0.2, 0]), add(a1, [q * s * 0.3, s * 0.45, -s * 0.2])], 0.02, [H], [0.72, 0.62, 0.46]); for (let k = 0; k < 4; k++) { const b = add(a1, mulS(sub(a2, a1), k / 4)); M.cone(b, add(b, [q * 0.05, s * 0.35, (k - 1.5) * 0.08]), 0.015, H, [0.72, 0.62, 0.46], 5); } } }
    else if (t === "fangs") { for (const q of [-1, 1]) M.cone(at(0.85, -hh * 0.1, q * hw * 0.3), at(0.92, -hh * 0.1 - X.len, q * hw * 0.3), hh * 0.05, H, [0.95, 0.92, 0.82], 6); }
    else if (t === "ears") { for (const q of [-1, 1]) M.cone(at(0.1, hh * 0.4, q * hw * 0.6), at(0.0, hh * 0.4 + X.len, q * hw * 0.8), X.r ?? hh * 0.15, H, mix3(pal.base, pal.dark, 0.3), 6); }
    else if (t === "ruff") {   // 首まわりのふさふさの毛
      const fur = (pp, n) => { const c = mix3(pal.light, pal.base, 0.4 + hashf(Math.floor(pp[0] * 30), Math.floor(pp[1] * 30), Math.floor(pp[2] * 30)) * 0.5); return n[1] > 0.3 ? mix3(c, pal.dark, 0.25) : c; };
      for (let i = X.from; i <= last; i++) { const p = sp[i], q = (i - X.from) / Math.max(1, last - X.from); const rr = (X.r ?? 1.35) * (1 - q * 0.25);
        const rings = []; const seg = 14, zl = Math.abs(sp[Math.min(last, i + 1)][0] - sp[Math.max(0, i - 1)][0]) * 0.55 + 0.05;
        for (let j = 0; j <= 6; j++) { const a = -Math.PI / 2 + (j / 6) * Math.PI, k = Math.cos(a); rings.push({ c: [0, p[1] - (p[3] ?? p[2]) * 0.05, p[0] + Math.sin(a) * zl], ax: [1, 0, 0], ay: [0, 1, 0], rx: Math.max(1e-3, p[2] * rr * k), ry: Math.max(1e-3, (p[3] ?? p[2]) * rr * k), b0: ix(sb[i]), shape: (b) => 1 + Math.sin(b * 9 + i * 2) * 0.07 + Math.sin(b * 17 + i) * 0.05 }); }
        M.loft(rings, seg, fur, false); } }
    else if (t === "bushytail") {   // ふさふさのしっぽ (下に垂れる)
      const pts = [], rad = [], bs = [];
      for (let i = 0; i <= Math.min(1, pel - 1); i++) {}
      const p0 = sp[pel - 1], base = [0, p0[1] + (p0[3] ?? p0[2]) * 0.3, p0[0] - (p0[2]) * 0.6];
      for (let k = 0; k <= 4; k++) { const t2 = k / 4; pts.push(add(base, [0, -X.len * (0.25 * t2 + 0.55 * t2 * t2), -X.len * (0.55 * t2 - 0.1 * t2 * t2)])); rad.push([X.r * (0.6 + Math.sin(t2 * Math.PI) * 0.7) * (1 - t2 * 0.5) + 0.01, X.r * (0.7 + Math.sin(t2 * Math.PI) * 0.8) * (1 - t2 * 0.4) + 0.01]); bs.push(ix(sb[Math.max(0, pel - 1 - Math.round(t2 * (pel - 1)))])); }
      M.tube(pts, rad, bs, (pp, n) => mix3(pal.base, pal.light, 0.3 + hashf(Math.floor(pp[0] * 25), Math.floor(pp[1] * 25), Math.floor(pp[2] * 25)) * 0.4), { seg: 10, steps: 3, shape: (b) => 1 + Math.sin(b * 11) * 0.06 }); }
    else if (t === "ears2") {   // 立った耳 (内側は濃い色)
      for (const q of [-1, 1]) { const b0 = at(X.at ?? 0.12, hh * 0.42, q * hw * 0.55); const tip = add(b0, [q * X.len * 0.25, X.len, -X.len * 0.25]);
        M.cone(b0, tip, X.r ?? hh * 0.2, H, mix3(pal.base, pal.dark, 0.2), 6); M.cone(add(b0, [0, 0.005, 0.012]), add(tip, [0, -X.len * 0.15, 0.012]), (X.r ?? hh * 0.2) * 0.6, H, pal.dark, 6); } }
    else if (t === "mane") { for (let i = pel + 1; i <= last; i++) { const p = sp[i]; M.blob([0, p[1] + (p[3] ?? p[2]) * 0.7, p[0]], [p[2] * 0.4, (p[3] ?? p[2]) * 0.35, Math.abs(sp[Math.min(last, i + 1)][0] - p[0]) * 0.6 + 0.03], ix(sb[i]), pal.dark, 8); } }
    else if (t === "tuft") { const p = sp[0]; M.blob([0, p[1] + 0.05, p[0] - 0.05], [X.r, X.r * 0.8, X.r * 1.4], ix(sb[0]), pal.dark, 8); }
    else if (t === "tentacles" && X.down) { const p = sp[last]; for (let k = 0; k < X.n; k++) { const a = (k / X.n) * Math.PI * 2, r = X.r, p0 = [Math.cos(a) * r, p[1] - 0.05, p[0] + Math.sin(a) * r]; M.tube([p0, add(p0, [Math.cos(a) * 0.05, -X.len * 0.5, Math.sin(a) * 0.05]), add(p0, [Math.cos(a + 0.5) * 0.12, -X.len, Math.sin(a + 0.5) * 0.12])], [[0.035, 0.035], [0.025, 0.025], [0.006, 0.006]], [ix(sb[k % last]), ix(sb[(k + 1) % last]), ix(sb[(k + 2) % last])], mix3(pal.light, [0.9, 0.6, 0.9], 0.4), { seg: 6, steps: 3 }); } }
    else if (t === "tentacles") { for (let k = 0; k < X.n; k++) { const a = (k / X.n) * Math.PI * 2, r = X.r, p0 = [Math.cos(a) * r, sp[0][1] + Math.sin(a) * r, sp[0][0]]; M.tube([p0, add(p0, [Math.cos(a) * 0.1, Math.sin(a) * 0.1, -X.len * 0.5]), add(p0, [Math.cos(a) * 0.05, Math.sin(a) * 0.05, -X.len])], [[0.04, 0.04], [0.03, 0.03], [0.008, 0.008]], [ix(sb[0]), ix(sb[0]), ix(sb[0])], colBody, { seg: 6, steps: 3 }); } }
    else if (t === "stinger") { const p = sp[0]; M.cone([0, p[1], p[0]], [0, p[1] - X.len * 0.5, p[0] + X.len * 0.6], X.r, ix(sb[0]), [0.2, 0.15, 0.1], 6); }
    else if (t === "pincers") { for (const q of [-1, 1]) { const b0 = at(0.2, 0, q * hw * 0.9); const p1 = add(b0, [q * X.len * 0.4, 0, X.len * 0.4]), p2 = add(p1, [-q * X.len * 0.1, 0, X.len * 0.5]); M.tube([b0, p1, p2], [[X.r, X.r * 0.7], [X.r * 1.3, X.r], [X.r * 0.2, X.r * 0.2]], [H, H, H], colBody, { seg: 8, steps: 3 }); } }
    else if (t === "mandible") { for (const q of [-1, 1]) M.cone(at(0.9, -hh * 0.1, q * hw * 0.5), at(1.2, -hh * 0.1, -q * hw * 0.1), hh * 0.08, H, pal.dark, 5); }
    else if (t === "antenna") { for (const q of [-1, 1]) M.tube([at(0.6, hh * 0.3, q * hw * 0.3), at(0.9, hh * 0.3 + X.len * 0.6, q * hw * 0.6), at(1.4, hh * 0.3 + X.len * 0.7, q * hw)], [[0.008, 0.008], [0.006, 0.006], [0.004, 0.004]], [H, H, H], pal.dark, { seg: 5, steps: 3 }); }
    else if (t === "hump") { const p = sp[X.at]; M.blob([0, p[1] + (p[3] ?? p[2]) * 0.6, p[0]], [p[2] * 0.6, (p[3] ?? p[2]) * X.h, p[2] * 0.7], ix(sb[X.at]), colBody, 10); }
    else if (t === "bell") { const p = sp[last]; M.blob([0, p[1] + (X.up ?? 0), p[0]], [X.r, X.r * (X.flat ?? 0.7), X.r], ix(sb[last]), (pp, n) => mix3(pal.light, [0.9, 0.6, 0.9], 0.4), 14); }
    else if (t === "spiral") { const p = sp[last]; M.blob([0, p[1] + X.r * 0.2, p[0] - X.r * 0.2], [X.r * 0.55, X.r, X.r], ix(sb[last]), (pp, n) => shellColor(pp, n, pal), 14); }
  }
  const sk = new Skeleton(bones);
  const data = M.data();
  // 大きさを合わせるための高さと長さ
  let maxY = 0, minZ = 1e9, maxZ = -1e9;
  for (let i = 0; i < data.length; i += 12) { maxY = Math.max(maxY, data[i + 1]); minZ = Math.min(minZ, data[i + 2]); maxZ = Math.max(maxZ, data[i + 2]); }
  return { data, sk, height: maxY, length: maxZ - minZ, cz: (maxZ + minZ) / 2, spec };
}

// ---- 色 ----
function shade(c, n) { return c; }
function bodyColor(spec, pal) {
  const st = spec.stripes ?? 0.5, freq = spec.stripeFreq ?? 9, spots = spec.spots ?? 0;
  return (p, n) => {
    const up = n[1];
    let c = pal.base;
    // 背中は濃く、お腹は明るく
    if (up > 0.2) c = mix3(c, pal.dark, Math.min(1, (up - 0.2) * 0.9) * 0.55);
    if (up < -0.15) c = mix3(c, pal.light, Math.min(1, (-up - 0.15) * 2.2));
    if (st > 0 && up > -0.1) { const s = Math.sin(p[2] * freq + Math.sin(p[1] * 7) * 0.8 + p[0] * 2); if (s > 1 - st * 0.6) c = mix3(c, pal.accent, 0.55 * Math.min(1, (s - (1 - st * 0.6)) * 4)); }
    if (spots > 0) { const h = hashf(Math.floor(p[0] * 14), Math.floor(p[1] * 14), Math.floor(p[2] * 14)); if (h < spots * 0.25 && up > -0.2) c = mix3(c, pal.accent, 0.5); }
    const k = 0.94 + hashf(Math.floor(p[0] * 40), Math.floor(p[1] * 40), Math.floor(p[2] * 40)) * 0.1;
    return [c[0] * k, c[1] * k, c[2] * k];
  };
}
function shellColor(p, n, pal) { const h = Math.sin(p[0] * 18) * Math.sin(p[2] * 18); return mix3(mix3(pal.dark, pal.base, 0.5), pal.light, h > 0.5 ? 0.35 : 0); }

// アドオンの色の画像から、その生き物の色を取り出す (同じ色合いにするため)
export function paletteFrom(img) {
  const c = document.createElement("canvas"), w = Math.min(64, img.width), h = Math.min(64, img.height);
  c.width = w; c.height = h; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, px = [];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) px.push([d[i] / 255, d[i + 1] / 255, d[i + 2] / 255]);
  if (!px.length) return defaultPal();
  const L = (q) => q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11;
  px.sort((a, b) => L(a) - L(b));
  const avg = (a) => { const s = [0, 0, 0]; for (const q of a) { s[0] += q[0]; s[1] += q[1]; s[2] += q[2]; } return s.map((v) => v / a.length); };
  const n = px.length, base = avg(px.slice(Math.floor(n * 0.3), Math.floor(n * 0.7))), dark = avg(px.slice(0, Math.max(1, Math.floor(n * 0.2)))), light = avg(px.slice(Math.floor(n * 0.82)));
  // いちばん色の強い色 (模様に使う)
  const sat = (q) => Math.max(...q) - Math.min(...q);
  const byS = px.slice().sort((a, b) => sat(b) - sat(a)), accent = avg(byS.slice(0, Math.max(1, Math.floor(n * 0.12))));
  return { base, dark, light: mix3(light, base, 0.2), accent: sat(accent) > 0.12 ? accent : dark };
}
export const defaultPal = () => ({ base: [0.45, 0.4, 0.3], dark: [0.25, 0.22, 0.18], light: [0.75, 0.7, 0.6], accent: [0.35, 0.3, 0.2] });

// ================= 動き =================
// st: {ph: 足の位相, t: 時間}, c: {move, ko, atk, fly, swim}
export function animate(model, st, c) {
  const S = model.spec, sp = S.spine, pel = S.pelvis ?? Math.floor(sp.length / 2), last = sp.length - 1;
  const R = {}, Mv = {}, mv = Math.min(1, c.move ?? 0), t = st.t, ph = st.ph;
  const kind = S.kind || "walk";
  const breathe = Math.sin(t * 1.6) * 1.2;
  // しっぽ: 歩くと左右にしなる (先ほど大きく、少し遅れる)
  for (let i = pel - 1; i >= 0; i--) { const k = pel - i; R["s" + i] = [Math.sin(t * 1.3 + k * 0.5) * 1.5 + Math.sin(t * 0.7) * 1.0, Math.sin(ph * 0.5 - k * 0.6) * (3 + 6 * mv) * (S.tailSway ?? 1) + Math.sin(t * 0.9 - k * 0.5) * 2, 0]; }
  // 首と頭: 歩くと上下に、頭は前を見続ける
  for (let i = pel + 1; i <= last; i++) R["s" + i] = [breathe * 0.4 + Math.sin(ph * 2 - 0.6) * 2.5 * mv, Math.sin(t * 0.5 + i) * 2, 0];
  R.head = [Math.sin(t * 0.8) * 3 - Math.sin(ph * 2 - 0.6) * 2 * mv, Math.sin(t * 0.4) * 6 * (1 - mv), 0];
  R.jaw = [Math.max(0, Math.sin(t * 0.6) - 0.9) * 60, 0, 0];
  const body = { pos: [0, 0, 0], rot: [0, 0, 0] };
  if (kind === "swim") {
    // 体をくねらせて泳ぐ
    for (let i = 0; i <= last; i++) { const k = (pel - i); R["s" + i] = [0, Math.sin(t * (2 + 4 * mv) + i * 0.9) * (4 + 10 * mv) * (k > 0 ? 1 : 0.4), 0]; }
    for (const s of ["r", "l"]) { R["f" + s] = [0, 0, Math.sin(t * 2.5) * 15 * (s === "r" ? 1 : -1)]; R["f" + s + "b"] = [0, 0, Math.sin(t * 2.5 + 1) * 12 * (s === "r" ? 1 : -1)]; }
  } else if (kind === "bell") {
    const p = Math.sin(t * 2);
    for (let i = 0; i < last; i++) R["s" + i] = [Math.sin(t * 2 + i) * 8, Math.sin(t * 1.5 + i) * 8, 0];
    body.pos = [0, p * 0.05, 0];
  }
  // 足
  (S.legs || []).forEach((L, li) => {
    const off = (L.phase ?? (li % 2 ? Math.PI : 0)), st2 = L.style || "digi";
    for (const s of ["r", "l"]) {
      const p = ph + off + (s === "l" ? Math.PI : 0) + (L.diag && li % 2 ? Math.PI : 0);
      const sw = Math.sin(p), lift = Math.max(0, Math.cos(p));
      const A = (L.swing ?? 28) * mv, nm = "l" + li + s;
      if (st2 === "insect") { R[nm + "1"] = [0, -sw * 18 * mv, (s === "r" ? 1 : -1) * lift * 14 * mv]; R[nm + "2"] = [0, 0, 0]; R[nm + "3"] = [0, 0, 0]; continue; }
      if (st2 === "sprawl") { R[nm + "1"] = [0, -sw * 30 * mv * (s === "r" ? 1 : -1), (s === "r" ? -1 : 1) * lift * 16 * mv]; R[nm + "2"] = [0, 0, 0]; continue; }
      R[nm + "1"] = [-sw * A + (st2 === "digi" ? 0 : 0), 0, 0];
      R[nm + "2"] = [(st2 === "front" ? -1 : 1) * lift * (st2 === "pillar" ? 18 : 42) * mv, 0, 0];
      R[nm + "3"] = [(st2 === "front" ? 1 : -1) * lift * 25 * mv + sw * A * 0.6, 0, 0];
    }
  });
  // 腕
  if (S.arms) for (const s of ["r", "l"]) { R["a" + s + "1"] = [-10 + Math.sin(ph + (s === "l" ? Math.PI : 0)) * 8 * mv + breathe, 0, 0]; R["a" + s + "2"] = [-20, 0, 0]; }
  // つばさ
  if (S.wings) {
    const flying = c.fly && (c.airborne ?? mv > 0.05);
    for (const s of ["r", "l"]) {
      const q = s === "r" ? 1 : -1;
      if (flying) { const f = Math.sin(t * (S.wings.flap ?? 5)); R["w" + s + "1"] = [0, 0, q * f * 35]; R["w" + s + "2"] = [0, 0, q * f * 15]; }
      else if (S.wings.type === "insect") { const f = Math.sin(t * 40); R["w" + s + "1"] = [0, 0, q * f * 25]; }
      else { R["w" + s + "1"] = [0, -q * 72, q * 30]; R["w" + s + "2"] = [0, -q * 20, q * 15]; }   // たたむ
    }
    if (c.fly && (c.airborne ?? mv > 0.05)) { body.pos = [0, Math.sin(t * (S.wings.flap ?? 5)) * 0.04, 0]; }
  }
  // 歩くときの体の上下・左右
  if (kind === "walk") body.pos = [Math.sin(ph) * 0.015 * mv, -Math.abs(Math.sin(ph)) * 0.03 * mv + breathe * 0.003, 0];
  // 攻撃: 首を突き出してかみつく
  if (c.atk) { const a = Math.sin(Math.min(1, st.atkT ?? 0) * Math.PI); R["s" + last] = [(R["s" + last]?.[0] ?? 0) + a * 18, 0, 0]; R.head = [R.head[0] - a * 10, 0, 0]; R.jaw = [a * 40, 0, 0]; }
  // 気絶: 横にたおれる
  if (c.ko) {
    body.rot = [0, 0, 80]; body.pos = [sp[pel][1] * 0.98, sp[pel][2] * 0.95 - sp[pel][1] * 0.17, 0];
    for (const k of Object.keys(R)) if (k.startsWith("l")) R[k] = [k.endsWith("1") ? -15 : 10, 0, 0];
    R.head = [20, 0, 0]; R.jaw = [10, 0, 0];
  }
  R.root = body.rot; Mv.root = body.pos;
  return model.sk.pose(R, Mv);
}

// ================= 人 (サバイバー) =================
// 右は -x。骨の名前は前の人型と同じ (同じ動きの数字が使える)
// 防具の色 (素材ごと)
const ARMOR_COL = { cloth: [0.66, 0.6, 0.47], hide: [0.42, 0.28, 0.17], fur: [0.75, 0.71, 0.64], chitin: [0.2, 0.22, 0.25], ghillie: [0.3, 0.37, 0.19], metal: [0.56, 0.57, 0.6], riot: [0.13, 0.14, 0.16], hazard: [0.86, 0.72, 0.16], desert: [0.8, 0.72, 0.56], scuba: [0.14, 0.2, 0.3], tek: [0.12, 0.13, 0.16], heavy: [0.5, 0.45, 0.3], gas: [0.25, 0.27, 0.25], night: [0.2, 0.22, 0.2] };
const armorCol = (id) => id ? ARMOR_COL[id.replace("ark:", "").split("_")[0]] : null;
export function buildHuman(seed, look = "") {
  const eq = {}; for (const kv of look.split(",")) { const [k, v] = kv.split(":"); if (k && v) eq[k] = "ark:" + v; }
  const pick = (a, k) => a[(seed >>> k) % a.length];
  const skin = pick([[0.88, 0.71, 0.56], [0.78, 0.56, 0.4], [0.55, 0.36, 0.24], [0.94, 0.79, 0.66], [0.69, 0.47, 0.33]], 0);
  const hair = pick([[0.23, 0.15, 0.09], [0.12, 0.1, 0.09], [0.48, 0.32, 0.19], [0.69, 0.54, 0.31], [0.35, 0.2, 0.12]], 3);
  const shirt = pick([[0.42, 0.35, 0.24], [0.3, 0.35, 0.23], [0.35, 0.31, 0.27], [0.45, 0.33, 0.23], [0.28, 0.29, 0.31]], 6);
  const pants = pick([[0.29, 0.23, 0.16], [0.24, 0.22, 0.2], [0.34, 0.27, 0.2], [0.2, 0.24, 0.27]], 9);
  let boot = [0.23, 0.16, 0.11]; const eyeC = pick([[0.24, 0.35, 0.55], [0.27, 0.2, 0.12], [0.2, 0.43, 0.27]], 12);
  const shirtC = armorCol(eq.torso) ?? shirt, pantsC = armorCol(eq.legs) ?? pants, handC = armorCol(eq.hands), hatC = armorCol(eq.head);
  if (armorCol(eq.feet)) boot = armorCol(eq.feet);
  const M = new Mesher(), bones = [], B = (name, parent, pos) => { bones.push({ name, parent, pos }); return bones.length - 1; };
  const root = B("root", null, [0, 0, 0]), hips = B("hips", "root", [0, 0.95, 0]), body = B("body", "hips", [0, 1.05, 0]), head = B("head", "body", [0, 1.56, 0]);
  const cloth = (c) => (p, n) => { const k = 0.93 + hashf(Math.floor(p[0] * 60), Math.floor(p[1] * 60), Math.floor(p[2] * 60)) * 0.1; return [c[0] * k, c[1] * k, c[2] * k]; };
  // 胴 (腰 → 胸 → 首)
  M.tube([[0, 0.88, 0], [0, 1.0, 0.0], [0, 1.2, 0.01], [0, 1.4, 0.0], [0, 1.5, 0]], [[0.16, 0.1], [0.155, 0.1], [0.17, 0.11], [0.19, 0.115], [0.12, 0.08]], [hips, hips, body, body, body], cloth(shirtC), { seg: 14, steps: 3 });
  M.tube([[0, 0.9, 0], [0, 0.98, 0]], [[0.165, 0.105], [0.165, 0.105]], [hips, hips], [0.2, 0.14, 0.09], { seg: 14, steps: 1 });   // ベルト
  M.tube([[0, 1.48, 0], [0, 1.6, 0.01]], [[0.055, 0.055], [0.05, 0.05]], [body, head], skin, { seg: 10, steps: 2 });                 // 首
  // 頭
  M.blob([0, 1.7, 0.01], [0.095, 0.12, 0.11], head, skin, 14);
  M.blob([0, 1.75, -0.012], [0.102, 0.1, 0.112], head, cloth(hair), 14);       // 髪
  M.blob([0, 1.69, -0.06], [0.096, 0.1, 0.07], head, cloth(hair), 12);         // 後ろ髪
  M.cone([0, 1.69, 0.1], [0, 1.665, 0.135], 0.018, head, skin.map((v) => v * 0.95), 6);   // 鼻
  for (const s of [-1, 1]) {
    M.blob([s * 0.038, 1.705, 0.098], [0.016, 0.01, 0.006], head, [0.95, 0.95, 0.93], 8);
    M.blob([s * 0.038, 1.705, 0.103], [0.008, 0.008, 0.004], head, eyeC, 6);
    M.blob([s * 0.04, 1.728, 0.1], [0.022, 0.005, 0.006], head, hair.map((v) => v * 0.8), 6);   // まゆ
    M.blob([s * 0.095, 1.69, 0.0], [0.012, 0.025, 0.018], head, skin.map((v) => v * 0.95), 6);  // 耳
  }
  M.blob([0, 1.64, 0.098], [0.026, 0.006, 0.006], head, [0.62, 0.35, 0.32], 6);   // 口
  if (hatC) { M.blob([0, 1.77, -0.01], [0.112, 0.085, 0.12], head, cloth(hatC), 14); if (/helmet/.test(eq.head)) M.blob([0, 1.7, -0.04], [0.11, 0.1, 0.1], head, cloth(hatC), 12); }
  // 腕
  for (const s of [-1, 1]) {
    const n = s < 0 ? "right" : "left";
    const sh = B(n + "arm", "body", [s * 0.2, 1.44, 0]), el = B(n + "forearm", n + "arm", [s * 0.23, 1.17, 0]), hd = B(n + "hand", n + "forearm", [s * 0.235, 0.93, 0.01]);
    M.tube([[s * 0.19, 1.47, 0], [s * 0.215, 1.32, 0], [s * 0.23, 1.17, 0]], [[0.058, 0.058], [0.052, 0.05], [0.045, 0.045]], [sh, sh, el], cloth(shirtC), { seg: 10, steps: 3 });
    M.tube([[s * 0.23, 1.15, 0], [s * 0.233, 1.04, 0.005], [s * 0.235, 0.95, 0.01]], [[0.042, 0.042], [0.036, 0.034], [0.03, 0.026]], [el, el, hd], skin, { seg: 10, steps: 3 });
    M.blob([s * 0.236, 0.9, 0.012], [0.028, 0.048, 0.04], hd, handC ?? skin, 10);   // 手
    if (handC) M.tube([[s * 0.233, 1.04, 0.005], [s * 0.235, 0.95, 0.01]], [[0.04, 0.038], [0.034, 0.03]], [el, hd], cloth(handC), { seg: 10, steps: 1 });
  }
  // 足
  for (const s of [-1, 1]) {
    const n = s < 0 ? "right" : "left";
    const th = B(n + "leg", "hips", [s * 0.09, 0.92, 0]), kn = B(n + "shin", n + "leg", [s * 0.095, 0.5, 0.01]), ft = B(n + "foot", n + "shin", [s * 0.1, 0.09, 0]);
    M.tube([[s * 0.085, 0.96, 0], [s * 0.093, 0.72, 0.01], [s * 0.095, 0.5, 0.01]], [[0.085, 0.085], [0.07, 0.068], [0.056, 0.056]], [th, th, kn], cloth(pantsC), { seg: 10, steps: 3 });
    M.tube([[s * 0.095, 0.48, 0.01], [s * 0.098, 0.3, 0.0], [s * 0.1, 0.12, 0]], [[0.054, 0.054], [0.05, 0.05], [0.046, 0.046]], [kn, kn, ft], cloth(pantsC), { seg: 10, steps: 3 });
    M.tube([[s * 0.1, 0.16, -0.01], [s * 0.1, 0.06, 0.02], [s * 0.1, 0.045, 0.13]], [[0.052, 0.05], [0.055, 0.045], [0.04, 0.03]], [ft, ft, ft], boot, { seg: 10, steps: 3 });
  }
  return { data: M.data(), sk: new Skeleton(bones), height: 1.85 };
}
