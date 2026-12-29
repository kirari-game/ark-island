// 建築パーツの形 (3x3ブロック = 1枚)。絵はマイクラ版アドオンのブロックの絵をそのまま使う
import { DATA } from "./assets.js";
export const MATS = {
  thatch: { floor: "thatch_found_top", side: "thatch_found_side", out: "thatch_wall_out", in: "thatch_wall", ceil: "thatch_ceiling", roof: "thatch_roof", door: ["thatch_door_top", "thatch_door_bottom"] },
  wooden: { floor: "wood_found_top", side: "wood_found_side", out: "wood_wall", in: "wood_wall_in", ceil: "wood_planks", roof: "wood_roof", door: ["wood_door_top", "wood_door_bottom"] },
  stone: { floor: "stone_floor", side: "stone_found_side", out: "stone_wall", in: "stone_wall_in", ceil: "stone_floor", roof: "stone_roof", door: ["wood_door_top", "wood_door_bottom"] },
  metal: { floor: "metal_floor", side: "metal_found_side", out: "metal_wall_out", in: "metal_wall", ceil: "metal_plate", roof: "metal_roof", door: ["metal_door_top", "metal_door_bottom"] },
  greenhouse: { floor: "metal_floor", side: "metal_found_side", out: "metal_window", in: "metal_window", ceil: "gh_roof", roof: "gh_roof", door: ["gh_door_top", "gh_door_bottom"] },
  tek: { floor: "tek_found_side", side: "tek_found_side", out: "tek_found_side", in: "tek_found_side", ceil: "tek_roof", roof: "tek_roof", door: ["tek_door_top", "tek_door_bottom"] },
};
export const matOf = (key) => key.startsWith("thatch") || key.includes("thatch") ? "thatch" : key.includes("wooden") ? "wooden" : key.includes("stone") ? "stone" : key.includes("greenhouse") ? "greenhouse" : key.includes("tek") ? "tek" : key.includes("metal") ? "metal" : "wooden";
export const BUILD_KINDS = new Set(["foundation", "wall", "doorframe", "door", "ceiling", "roof"]);
export const PROP_KINDS = { campfire: 1, storage: 1, bed: 1, station: 1, pot: 1, sign: 1, wallsign: 1 };
export const FLAGS = new Set(["single_flag", "multi_flag"]);
export const pieceKind = (key) => DATA.PIECES[key]?.kind;
export const placeable = (key) => { const k = pieceKind(key); return BUILD_KINDS.has(k) || (k in PROP_KINDS && key !== "war_map" && key !== "trophy_wall_mount" && key !== "remote_keypad" && key !== "gravestone") || FLAGS.has(key) || key === "mortar_pestle"; };

// 頂点を足す道具: 面ごとに絵 (tex 名) を分ける → { tex名: [頂点...] }
class MB {
  constructor() { this.parts = {}; }
  quad(tex, p, uv, L) {
    const a = (this.parts[tex] ??= []);
    for (const k of [0, 1, 2, 0, 2, 3]) a.push(p[k][0], p[k][1], p[k][2], uv[k][0], uv[k][1], L);
  }
  // 箱。tex: {top,bottom,n,s,e,w}
  box(x0, y0, z0, x1, y1, z1, tex) {
    const t = typeof tex === "string" ? { top: tex, bottom: tex, n: tex, s: tex, e: tex, w: tex } : tex;
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    this.quad(t.top, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [[0, 0], [w, 0], [w, d], [0, d]], 1);
    this.quad(t.bottom, [[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]], [[0, 0], [w, 0], [w, d], [0, d]], 0.5);
    this.quad(t.n, [[x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0]], [[0, 0], [w, 0], [w, h], [0, h]], 0.82);
    this.quad(t.s, [[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]], [[0, 0], [w, 0], [w, h], [0, h]], 0.82);
    this.quad(t.e, [[x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1]], [[0, 0], [d, 0], [d, h], [0, h]], 0.68);
    this.quad(t.w, [[x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0]], [[0, 0], [d, 0], [d, h], [0, h]], 0.68);
  }
}

// 当たり判定の箱 (ローカル) と形
export function pieceGeo(key, open) {
  const P = DATA.PIECES[key], kind = P?.kind, m = MATS[matOf(key)], b = new MB(), boxes = [];
  const T = 0.125;
  const wallTex = { top: m.side, bottom: m.side, n: m.out, s: m.in, e: m.side, w: m.side };
  if (kind === "foundation") { b.box(-1.5, -1, -1.5, 1.5, 0, 1.5, { top: m.floor, bottom: m.side, n: m.side, s: m.side, e: m.side, w: m.side }); boxes.push([-1.5, -1, -1.5, 1.5, 0, 1.5]); }
  else if (kind === "wall") { b.box(-1.5, 0, -T, 1.5, 3, T, wallTex); boxes.push([-1.5, 0, -T, 1.5, 3, T]); }
  else if (kind === "doorframe") {
    b.box(-1.5, 0, -T, -0.5, 3, T, wallTex); b.box(0.5, 0, -T, 1.5, 3, T, wallTex); b.box(-0.5, 2, -T, 0.5, 3, T, wallTex);
    boxes.push([-1.5, 0, -T, -0.5, 3, T], [0.5, 0, -T, 1.5, 3, T], [-0.5, 2, -T, 0.5, 3, T]);
  } else if (kind === "door") {
    const D = 0.06;
    if (!open) {
      b.box(-0.5, 1, -D, 0.5, 2, D, m.door[0]); b.box(-0.5, 0, -D, 0.5, 1, D, m.door[1]);
      boxes.push([-0.5, 0, -D, 0.5, 2, D]);
    } else { b.box(-0.5 - D, 1, 0, -0.5 + D, 2, 1, m.door[0]); b.box(-0.5 - D, 0, 0, -0.5 + D, 1, 1, m.door[1]); }
  } else if (kind === "ceiling") { b.box(-1.5, -0.25, -1.5, 1.5, 0, 1.5, { top: m.ceil, bottom: m.ceil, n: m.side, s: m.side, e: m.side, w: m.side }); boxes.push([-1.5, -0.25, -1.5, 1.5, 0, 1.5]); }
  else if (kind === "roof") {
    // -z の辺が低く +z の辺が高い (高さ 1.5)
    const R = 1.5, th = 0.2;
    b.quad(m.roof, [[-1.5, th, -1.5], [1.5, th, -1.5], [1.5, R + th, 1.5], [-1.5, R + th, 1.5]], [[0, 0], [3, 0], [3, 3.35], [0, 3.35]], 1);
    b.quad(m.side, [[-1.5, R + th, 1.5], [1.5, R + th, 1.5], [1.5, R, 1.5], [-1.5, R, 1.5]], [[0, 0], [3, 0], [3, 0.2], [0, 0.2]], 0.8);
    b.quad(m.ceil, [[-1.5, 0, -1.5], [1.5, 0, -1.5], [1.5, R, 1.5], [-1.5, R, 1.5]], [[0, 0], [3, 0], [3, 3.35], [0, 3.35]], 0.55);
    for (let i = 0; i < 3; i++) boxes.push([-1.5, i * 0.5, -1.5 + i, 1.5, i * 0.5 + 0.5 + th, -0.5 + i]);
  } else if (kind === "campfire") {
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, x = Math.cos(a) * 0.42, z = Math.sin(a) * 0.42; b.box(x - 0.12, 0, z - 0.12, x + 0.12, 0.18, z + 0.12, "c:#8a8a86"); }
    b.box(-0.35, 0.05, -0.06, 0.35, 0.17, 0.06, "c:#6b4a2c"); b.box(-0.06, 0.12, -0.35, 0.06, 0.24, 0.35, "c:#5e4026");
    boxes.push([-0.5, 0, -0.5, 0.5, 0.25, 0.5]);
  } else if (kind === "storage") { b.box(-0.55, 0, -0.4, 0.55, 0.75, 0.4, { top: "wood_planks", bottom: "wood_planks", n: "wood_board_plank", s: "wood_board_plank", e: "wood_board_plank", w: "wood_board_plank" }); boxes.push([-0.55, 0, -0.4, 0.55, 0.75, 0.4]); }
  else if (kind === "bed") { b.box(-0.5, 0, -1, 0.5, 0.15, 1, "c:#9a7a52"); b.box(-0.45, 0.15, 0.55, 0.45, 0.3, 0.95, "c:#c9b28a"); }
  else if (kind === "station") { b.box(-1, 0, -0.5, 1, 0.9, 0.5, { top: "metal_plate", bottom: "wood_planks", n: "wood_board_plank", s: "wood_board_plank", e: "wood_board_plank", w: "wood_board_plank" }); boxes.push([-1, 0, -0.5, 1, 0.9, 0.5]); }
  else if (kind === "pot") {
    // 調理鍋: 石の囲いの上に鉄の鍋
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, x = Math.cos(a) * 0.45, z = Math.sin(a) * 0.45; b.box(x - 0.13, 0, z - 0.13, x + 0.13, 0.22, z + 0.13, "c:#85837d"); }
    b.box(-0.36, 0.22, -0.36, 0.36, 0.62, 0.36, "c:#3b3936"); b.box(-0.4, 0.58, -0.4, 0.4, 0.66, 0.4, "c:#2c2a28");
    b.box(-0.3, 0.6, -0.3, 0.3, 0.63, 0.3, "c:#5b4a2e");
    boxes.push([-0.55, 0, -0.55, 0.55, 0.66, 0.55]);
  } else if (kind === "sign" || kind === "wallsign" || FLAGS.has(key)) {
    // 看板・旗: 落書きする面 (@canvas) は前と後ろの両方
    const metal = key.startsWith("metal"), wood = metal ? "c:#7d7f82" : "c:#7a5634";
    let x0, x1, y0, y1, T = 0.04, zc = 0;
    if (key === "painting_canvas") {   // キャンバス: 木の枠に張った布。壁に掛ける (Wiki: 壁に置く)。大きさは仮値
      x0 = -0.7; x1 = 0.7; y0 = 0.9; y1 = 2.1; T = 0.03; zc = -0.16;
      boxes.push([x0 - 0.04, y0 - 0.05, zc - 0.05, x1 + 0.04, y1 + 0.05, zc + 0.05]);
    } else if (kind === "sign") { x0 = -0.55; x1 = 0.55; y0 = 0.85; y1 = 1.5; b.box(-0.05, 0, -0.05, 0.05, y0 + 0.05, 0.05, wood); boxes.push([-0.1, 0, -0.1, 0.1, 1.5, 0.1]); }
    else if (kind === "wallsign") { x0 = -0.55; x1 = 0.55; y0 = 1.1; y1 = 1.75; zc = -0.18; }
    else if (key === "single_flag") { x0 = 0.06; x1 = 1.06; y0 = 2.0; y1 = 3.5; b.box(-0.05, 0, -0.05, 0.05, 3.7, 0.05, "c:#6a4a2c"); boxes.push([-0.1, 0, -0.1, 0.1, 3.7, 0.1]); T = 0.01; }
    else { x0 = 0.06; x1 = 2.06; y0 = 2.5; y1 = 4.0; b.box(-0.06, 0, -0.06, 0.06, 4.2, 0.06, "c:#6a4a2c"); boxes.push([-0.1, 0, -0.1, 0.1, 4.2, 0.1]); T = 0.01; }
    const za = zc - T, zb = zc + T;
    b.quad("@canvas", [[x1, y1, za], [x0, y1, za], [x0, y0, za], [x1, y0, za]], [[0, 0], [1, 0], [1, 1], [0, 1]], 0.9);
    b.quad("@canvas", [[x0, y1, zb], [x1, y1, zb], [x1, y0, zb], [x0, y0, zb]], [[0, 0], [1, 0], [1, 1], [0, 1]], 0.9);
    if (T > 0.02) { const fr = metal ? "c:#5d5f62" : "c:#5e4026"; b.box(x0 - 0.04, y1, za - 0.01, x1 + 0.04, y1 + 0.05, zb + 0.01, fr); b.box(x0 - 0.04, y0 - 0.05, za - 0.01, x1 + 0.04, y0, zb + 0.01, fr); b.box(x0 - 0.04, y0, za - 0.01, x0, y1, zb + 0.01, fr); b.box(x1, y0, za - 0.01, x1 + 0.04, y1, zb + 0.01, fr); }
    if (kind === "wallsign") boxes.push([x0, y0, za, x1, y1, zb]);
  }
  else if (key === "death_bag") { b.box(-0.3, 0, -0.25, 0.3, 0.4, 0.25, "c:#6a4a2a"); b.box(-0.1, 0.4, -0.1, 0.1, 0.5, 0.1, "c:#4a3018"); }
  else { b.box(-0.3, 0, -0.3, 0.3, 0.35, 0.3, "c:#8b8b88"); b.box(-0.05, 0.2, -0.05, 0.05, 0.6, 0.05, "c:#6b5a40"); }   // すり鉢など
  return { parts: b.parts, boxes };
}
// 置いた向き rot(0..3) を回す
export function rotXZ(x, z, rot) { switch (rot & 3) { case 1: return [z, -x]; case 2: return [-x, -z]; case 3: return [-z, x]; default: return [x, z]; } }
export function worldBoxes(s) {
  const { boxes } = pieceGeo(s.piece, s.open);
  return boxes.map(([x0, y0, z0, x1, y1, z1]) => {
    const [ax, az] = rotXZ(x0, z0, s.rot), [bx, bz] = rotXZ(x1, z1, s.rot);
    return [s.x + Math.min(ax, bx), s.y + y0, s.z + Math.min(az, bz), s.x + Math.max(ax, bx), s.y + y1, s.z + Math.max(az, bz)];
  });
}
