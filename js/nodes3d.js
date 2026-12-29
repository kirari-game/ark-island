// 木・岩・茂みなどの立体 (資源)。種類ごとに数パターン作って使い回す
import { Mesher, add, mulS, norm, hashf, mix3 } from "./lit.js";

// 当たり判定 (狙う時の太さ r・高さ h)
export const NODE_SHAPE = {
  "ark:tree_oak": { r: 0.7, h: 9 }, "ark:tree_palm": { r: 0.45, h: 9 }, "ark:tree_pine": { r: 0.6, h: 12 }, "ark:tree_pine_snow": { r: 0.6, h: 12 },
  "ark:tree_redwood": { r: 1.4, h: 26 }, "ark:redwood_giant": { r: 3.2, h: 45 }, "ark:tree_swamp": { r: 0.8, h: 10 }, "ark:tree_dead": { r: 0.5, h: 8 },
  "ark:bush": { r: 0.9, h: 1.2 }, "ark:rock": { r: 1.1, h: 1.4 }, "ark:stone_pickup": { r: 0.4, h: 0.4 }, "ark:metal_rock": { r: 1.2, h: 1.5 }, "ark:obsidian_rock": { r: 1.1, h: 1.4 },
  "ark:crystal": { r: 0.8, h: 1.4 }, "ark:blue_crystal": { r: 0.7, h: 1.2 }, "ark:bee_hive": { r: 0.6, h: 2.2 }, "ark:gas_vein": { r: 0.8, h: 0.8 }, "ark:silk_flower": { r: 0.4, h: 0.8 },
  "ark:plant_x_node": { r: 0.6, h: 1.2 }, "ark:plant_y_node": { r: 0.6, h: 1.2 }, "ark:beaver_dam": { r: 2, h: 1.6 },
};
export const shapeOf = (id) => NODE_SHAPE[id] ?? (id.includes("tree") ? { r: 0.7, h: 9 } : { r: 0.8, h: 1.2 });

const BARK = { oak: [0.36, 0.27, 0.19], palm: [0.55, 0.46, 0.33], pine: [0.33, 0.24, 0.17], redwood: [0.46, 0.24, 0.15], swamp: [0.3, 0.27, 0.2], dead: [0.4, 0.36, 0.31] };
const LEAF = { oak: [0.25, 0.42, 0.15], palm: [0.3, 0.5, 0.18], pine: [0.13, 0.28, 0.16], redwood: [0.16, 0.32, 0.14], swamp: [0.3, 0.37, 0.16] };
const jit = (c, p, k = 0.12) => { const h = hashf(Math.floor(p[0] * 9), Math.floor(p[1] * 9), Math.floor(p[2] * 9)); return c.map((v) => v * (1 - k / 2 + h * k)); };
const barkFn = (c) => (p) => { const s = Math.sin(Math.atan2(p[2], p[0]) * 9 + p[1] * 1.5) * 0.5 + 0.5; return jit(c.map((v) => v * (0.8 + s * 0.3)), p, 0.15); };
const leafFn = (c) => (p, n) => jit(c.map((v) => v * (0.7 + Math.max(0, n[1]) * 0.45)), p, 0.25);
// でこぼこの玉 (葉っぱの固まり・岩)
function lump(M, c, r, col, seed, k = 0.25, seg = 12) {
  const shape = (a) => 1 + (Math.sin(a * 3 + seed) * 0.5 + Math.sin(a * 5 + seed * 2) * 0.3) * k;
  const rings = [];
  for (let j = 0; j <= seg / 2; j++) {
    const a = -Math.PI / 2 + (j / (seg / 2)) * Math.PI, q = Math.cos(a), w = 1 + Math.sin(j * 1.7 + seed) * k * 0.6;
    rings.push({ c: [c[0], c[1] + Math.sin(a) * r[1], c[2]], ax: [1, 0, 0], ay: [0, 0, 1], rx: Math.max(1e-3, r[0] * q * w), ry: Math.max(1e-3, r[2] * q * w), b0: 0, shape });
  }
  M.loft(rings, seg, typeof col === "function" ? col : () => col, false);
}
function trunk(M, h, r0, r1, col, bend, seed, segs = 5) {
  const pts = [], rad = [];
  for (let i = 0; i <= segs; i++) { const t = i / segs; pts.push([Math.sin(t * 2 + seed) * bend * t, h * t, Math.cos(t * 1.7 + seed) * bend * t * 0.6]); rad.push([r0 + (r1 - r0) * t, r0 + (r1 - r0) * t]); }
  rad[0] = [r0 * 1.35, r0 * 1.35];   // 根元を太く
  M.tube(pts, rad, pts.map(() => 0), barkFn(col), { seg: 10, steps: 2 });
  return pts;
}
export function buildNode(id, v) {
  const M = new Mesher(), s = v * 13.37 + 1, R = (k) => hashf(v, k, 7);
  const kind = id.replace("ark:", "");
  if (kind === "tree_oak") {
    const h = 6 + R(1) * 2.5, top = trunk(M, h, 0.45, 0.22, BARK.oak, 0.6, s);
    for (let i = 0; i < 4; i++) { const a = i * 1.7 + s, y = h * (0.55 + i * 0.1); const e = [Math.cos(a) * 2.2, y + 1.2, Math.sin(a) * 2.2]; M.tube([[0, y, 0], mulS(add(e, [0, -0.5, 0]), 0.6), e], [[0.16, 0.16], [0.1, 0.1], [0.06, 0.06]], [0, 0, 0], barkFn(BARK.oak), { seg: 6, steps: 2 }); lump(M, e, [1.8, 1.3, 1.8], leafFn(LEAF.oak), s + i); }
    lump(M, add(top[top.length - 1], [0, 1, 0]), [2.6, 2, 2.6], leafFn(LEAF.oak), s);
  } else if (kind === "tree_palm") {
    const h = 6.5 + R(1) * 2, pts = [];
    for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push([Math.sin(s) * t * t * 1.8, h * t, Math.cos(s) * t * t * 1.8]); }
    M.tube(pts, pts.map((_, i) => [0.26 - i * 0.02, 0.26 - i * 0.02]), pts.map(() => 0), (p) => jit(BARK.palm.map((v) => v * (0.8 + (Math.floor(p[1] * 2.5) % 2) * 0.2)), p), { seg: 9, steps: 2 });
    const top = pts[6];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + s, d = [Math.cos(a), 0, Math.sin(a)], L = 3.2 + R(i + 3);
      const p1 = add(top, add(mulS(d, L * 0.45), [0, 0.6, 0])), p2 = add(top, add(mulS(d, L), [0, -1.1, 0]));
      const side = norm([-d[2], 0, d[0]]);
      M.plate([top, add(p1, mulS(side, 0.55)), p2, add(p1, mulS(side, -0.55))], 0.03, [0], LEAF.palm.map((v) => v * (0.85 + R(i) * 0.3)));
    }
    for (let i = 0; i < 3; i++) M.blob(add(top, [Math.cos(i * 2.1) * 0.25, -0.3, Math.sin(i * 2.1) * 0.25]), [0.16, 0.18, 0.16], 0, [0.35, 0.27, 0.14], 8);
  } else if (kind === "tree_pine" || kind === "tree_pine_snow") {
    const h = 9 + R(1) * 3; trunk(M, h, 0.38, 0.12, BARK.pine, 0.15, s, 4);
    const snow = kind === "tree_pine_snow";
    for (let i = 0; i < 6; i++) {
      const y = h * 0.25 + i * (h * 0.13), r = 2.6 * (1 - i / 6.5);
      const col = (p, n) => (snow && n[1] > 0.3 ? [0.92, 0.94, 0.97] : leafFn(LEAF.pine)(p, n));
      M.loft([{ c: [0, y, 0], ax: [1, 0, 0], ay: [0, 0, 1], rx: r, ry: r, b0: 0, shape: (a) => 1 + Math.sin(a * 7 + i) * 0.12 }, { c: [0, y + h * 0.2, 0], ax: [1, 0, 0], ay: [0, 0, 1], rx: 0.05, ry: 0.05, b0: 0 }], 14, col, true);
    }
  } else if (kind === "tree_redwood" || kind === "redwood_giant") {
    const g = kind === "redwood_giant", h = (g ? 40 : 22) + R(1) * 5, r0 = g ? 3 : 1.2;
    trunk(M, h, r0, r0 * 0.35, BARK.redwood, 0.3, s, 6);
    for (let i = 0; i < 7; i++) { const a = i * 2.3 + s, y = h * (0.5 + i * 0.07), e = [Math.cos(a) * r0 * 2.2, y, Math.sin(a) * r0 * 2.2]; lump(M, e, [r0 * 2, r0 * 1.1, r0 * 2], leafFn(LEAF.redwood), s + i, 0.3); }
    lump(M, [0, h, 0], [r0 * 2.2, r0 * 1.8, r0 * 2.2], leafFn(LEAF.redwood), s);
  } else if (kind === "tree_swamp") {
    const h = 7 + R(1) * 2, top = trunk(M, h, 0.5, 0.25, BARK.swamp, 1.2, s);
    for (let i = 0; i < 5; i++) { const a = i * 1.3 + s; const e = [Math.cos(a) * 2.8, h * 0.9, Math.sin(a) * 2.8]; lump(M, e, [1.6, 0.8, 1.6], leafFn(LEAF.swamp), s + i); for (let k = 0; k < 3; k++) M.cone(add(e, [k * 0.4 - 0.4, -0.6, 0]), add(e, [k * 0.4 - 0.4, -2.2, 0.1]), 0.08, 0, LEAF.swamp, 4); }
    lump(M, add(top[top.length - 1], [0, 0.6, 0]), [2.2, 1.2, 2.2], leafFn(LEAF.swamp), s);
    for (let i = 0; i < 4; i++) { const a = i * 1.6 + s; M.cone([0, 0.8, 0], [Math.cos(a) * 1.4, -0.2, Math.sin(a) * 1.4], 0.18, 0, BARK.swamp, 5); }
  } else if (kind === "tree_dead") {
    const h = 6 + R(1) * 2; trunk(M, h, 0.38, 0.12, BARK.dead, 0.5, s);
    for (let i = 0; i < 5; i++) { const a = i * 1.9 + s, y = h * (0.4 + i * 0.11); M.tube([[0, y, 0], [Math.cos(a) * 1.2, y + 0.8, Math.sin(a) * 1.2], [Math.cos(a) * 1.9, y + 1.8, Math.sin(a) * 1.9]], [[0.1, 0.1], [0.06, 0.06], [0.02, 0.02]], [0, 0, 0], barkFn(BARK.dead), { seg: 5, steps: 2 }); }
  } else if (kind === "bush") {
    for (let i = 0; i < 5; i++) { const a = i * 1.3 + s; lump(M, [Math.cos(a) * 0.45, 0.4 + R(i) * 0.25, Math.sin(a) * 0.45], [0.55, 0.45, 0.55], leafFn([0.22, 0.4, 0.14]), s + i, 0.3, 10); }
    for (let i = 0; i < 14; i++) { const a = i * 2.39 + s, r = 0.5 + R(i + 9) * 0.35; M.blob([Math.cos(a) * r, 0.5 + R(i + 20) * 0.5, Math.sin(a) * r], [0.05, 0.05, 0.05], 0, [[0.7, 0.1, 0.12], [0.2, 0.25, 0.7], [0.85, 0.75, 0.2], [0.9, 0.9, 0.9]][i % 4], 6); }
  } else if (kind === "rock" || kind === "metal_rock" || kind === "obsidian_rock") {
    const col = kind === "rock" ? [0.5, 0.48, 0.45] : kind === "obsidian_rock" ? [0.12, 0.11, 0.14] : [0.46, 0.44, 0.42];
    const fn = (p, n) => { let c = jit(col.map((x) => x * (0.75 + Math.max(0, n[1]) * 0.35)), p, 0.2); if (kind === "metal_rock" && hashf(Math.floor(p[0] * 5), Math.floor(p[1] * 5), Math.floor(p[2] * 5)) < 0.22) c = [0.72, 0.6, 0.45]; return c; };
    lump(M, [0, 0.3, 0], [1.2, 0.95, 1.0], fn, s, 0.35, 12);
    lump(M, [0.7, 0.2, 0.5], [0.6, 0.5, 0.55], fn, s + 3, 0.35, 10);
  } else if (kind === "stone_pickup") {
    lump(M, [0, 0.08, 0], [0.32, 0.2, 0.26], (p, n) => jit([0.55, 0.53, 0.5].map((x) => x * (0.8 + Math.max(0, n[1]) * 0.3)), p), s, 0.3, 8);
  } else if (kind === "crystal" || kind === "blue_crystal") {
    const col = kind === "crystal" ? [0.85, 0.82, 0.95] : [0.35, 0.6, 0.95];
    lump(M, [0, 0.1, 0], [0.7, 0.3, 0.6], (p) => jit([0.45, 0.43, 0.4], p), s, 0.3, 8);
    for (let i = 0; i < 6; i++) { const a = i * 1.1 + s, l = 0.7 + R(i) * 0.7; M.cone([Math.cos(a) * 0.25, 0.1, Math.sin(a) * 0.25], [Math.cos(a) * 0.6, l, Math.sin(a) * 0.6], 0.14, 0, col, 6); }
  } else if (kind === "bee_hive") {
    M.tube([[0, 0, 0], [0, 1.4, 0]], [[0.3, 0.3], [0.2, 0.2]], [0, 0], barkFn(BARK.oak), { seg: 8, steps: 1 });
    lump(M, [0, 1.6, 0], [0.5, 0.65, 0.5], (p) => jit([0.75, 0.58, 0.25].map((v) => v * (0.85 + (Math.floor(p[1] * 8) % 2) * 0.15)), p), s, 0.1, 12);
  } else if (kind === "gas_vein") {
    lump(M, [0, 0.1, 0], [0.9, 0.4, 0.9], (p) => jit([0.35, 0.32, 0.25], p), s, 0.35, 10);
    lump(M, [0, 0.35, 0], [0.3, 0.2, 0.3], [0.62, 0.7, 0.32], s, 0.2, 8);
  } else if (kind === "silk_flower" || kind === "plant_x_node" || kind === "plant_y_node") {
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + s; M.plate([[0, 0, 0], [Math.cos(a) * 0.3 - Math.sin(a) * 0.1, 0.5, Math.sin(a) * 0.3 + Math.cos(a) * 0.1], [Math.cos(a) * 0.5, 0.25, Math.sin(a) * 0.5]], 0.02, [0], [0.2, 0.45, 0.16]); }
    const c = kind === "silk_flower" ? [0.95, 0.93, 0.85] : kind === "plant_x_node" ? [0.45, 0.65, 0.25] : [0.6, 0.35, 0.65];
    M.tube([[0, 0, 0], [0, 0.7, 0]], [[0.04, 0.04], [0.03, 0.03]], [0, 0], [0.25, 0.42, 0.18], { seg: 6, steps: 1 });
    lump(M, [0, 0.85, 0], [0.22, 0.18, 0.22], c, s, 0.3, 10);
  } else if (kind === "beaver_dam") {
    for (let i = 0; i < 14; i++) { const a = i * 0.45, r = 1.6; M.tube([[Math.cos(a) * r, 0.2 + (i % 3) * 0.35, Math.sin(a) * r], [Math.cos(a + 0.8) * r, 0.3 + (i % 3) * 0.35, Math.sin(a + 0.8) * r]], [[0.14, 0.14], [0.12, 0.12]], [0, 0], barkFn([0.42, 0.32, 0.22]), { seg: 6, steps: 1 }); }
    lump(M, [0, 0.4, 0], [1.6, 0.8, 1.6], (p) => jit([0.35, 0.28, 0.2], p), s, 0.3, 10);
  } else lump(M, [0, 0.4, 0], [0.6, 0.5, 0.6], [0.5, 0.5, 0.5], s);
  return M.data();
}
