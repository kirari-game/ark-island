// 手に持つ道具の立体。手の骨の中で作る: 握る所が (0,-0.045,0.01)、柄は前(+z)向き
import { Mesher, add } from "./lit.js";
const WOOD = [0.45, 0.32, 0.2], DARK = [0.3, 0.22, 0.15], STONE = [0.52, 0.5, 0.47], METAL = [0.7, 0.72, 0.75], FIBER = [0.62, 0.55, 0.36], LEATHER = [0.4, 0.27, 0.17];
const G = [0, -0.045, 0.01];
function handle(M, len, back = 0.12, r = 0.016, col = WOOD) {
  M.tube([add(G, [0, 0, -back]), add(G, [0, 0, len * 0.5 - back]), add(G, [0, 0, len - back])], [[r, r], [r, r], [r * 0.9, r * 0.9]], [0, 0, 0], col, { seg: 8, steps: 1 });
  M.tube([add(G, [0, 0, -0.04]), add(G, [0, 0, 0.05])], [[r * 1.3, r * 1.3], [r * 1.3, r * 1.3]], [0, 0], FIBER, { seg: 8, steps: 1 });   // 巻いたひも
  return add(G, [0, 0, len - back]);
}
export function buildTool(key) {
  const M = new Mesher();
  if (key === "stone_pick" || key === "metal_pick") {
    const top = handle(M, 0.62), c = key === "metal_pick" ? METAL : STONE;
    M.cone(add(top, [0, 0, -0.02]), add(top, [0, 0.2, -0.06]), 0.035, 0, c, 6);
    M.cone(add(top, [0, 0, -0.02]), add(top, [0, -0.18, -0.06]), 0.035, 0, c, 6);
    M.blob(add(top, [0, 0, -0.02]), [0.035, 0.05, 0.04], 0, FIBER, 8);
  } else if (key === "stone_hatchet" || key === "metal_hatchet") {
    const top = handle(M, 0.55), c = key === "metal_hatchet" ? METAL : STONE;
    M.plate([add(top, [0, 0.01, -0.06]), add(top, [0, 0.17, -0.1]), add(top, [0, 0.17, 0.05]), add(top, [0, 0.01, 0.02])], 0.03, [0], c);
    M.blob(add(top, [0, 0, -0.02]), [0.03, 0.045, 0.045], 0, FIBER, 8);
  } else if (key === "spear" || key === "pike" || key === "lance") {
    const top = handle(M, key === "lance" ? 2.2 : 1.7, 0.7, 0.018);
    M.cone(top, add(top, [0, 0, key === "spear" ? 0.18 : 0.26]), 0.032, 0, key === "spear" ? STONE : METAL, 6);
    if (key !== "lance") M.blob(top, [0.025, 0.025, 0.04], 0, FIBER, 6);
  } else if (key === "wooden_club") {
    M.tube([add(G, [0, 0, -0.1]), add(G, [0, 0, 0.25]), add(G, [0, 0, 0.55])], [[0.02, 0.02], [0.035, 0.035], [0.06, 0.06]], [0, 0, 0], WOOD, { seg: 9, steps: 2 });
    M.blob(add(G, [0, 0, 0.55]), [0.06, 0.06, 0.06], 0, WOOD, 9);
  } else if (key === "torch") {
    const top = handle(M, 0.5, 0.15, 0.018, DARK);
    M.blob(add(top, [0, 0, -0.03]), [0.04, 0.04, 0.07], 0, FIBER, 8);
    M.cone(top, add(top, [0, 0.12, 0.05]), 0.04, 0, [1, 0.62, 0.15], 7);
  } else if (key === "sword") {
    M.tube([add(G, [0, 0, -0.1]), add(G, [0, 0, 0.06])], [[0.018, 0.018], [0.018, 0.018]], [0, 0], LEATHER, { seg: 8, steps: 1 });
    M.tube([add(G, [-0.09, 0, 0.07]), add(G, [0.09, 0, 0.07])], [[0.015, 0.015], [0.015, 0.015]], [0, 0], METAL, { seg: 6, steps: 1 });
    M.plate([add(G, [0, -0.03, 0.08]), add(G, [0, 0.03, 0.08]), add(G, [0, 0.025, 0.75]), add(G, [0, 0, 0.85]), add(G, [0, -0.025, 0.75])], 0.008, [0], METAL);
  } else if (key === "metal_sickle") {
    const top = handle(M, 0.3, 0.1);
    M.tube([top, add(top, [0, 0.1, 0.08]), add(top, [0, 0.2, 0.02]), add(top, [0, 0.22, -0.1])], [[0.012, 0.004], [0.012, 0.004], [0.01, 0.003], [0.002, 0.002]], [0, 0, 0, 0], METAL, { seg: 6, steps: 3 });
  } else if (key === "slingshot") {
    const top = handle(M, 0.2, 0.08);
    for (const s of [-1, 1]) M.tube([top, add(top, [s * 0.05, 0.02, 0.08])], [[0.012, 0.012], [0.01, 0.01]], [0, 0], WOOD, { seg: 6, steps: 1 });
    M.tube([add(top, [-0.05, 0.02, 0.08]), add(top, [0, 0.0, 0.0]), add(top, [0.05, 0.02, 0.08])], [[0.004, 0.004], [0.004, 0.004], [0.004, 0.004]], [0, 0, 0], LEATHER, { seg: 4, steps: 2 });
  } else if (key === "bow" || key === "compound_bow" || key === "crossbow") {
    // 弓は縦に持つ
    const c = key === "bow" ? WOOD : [0.3, 0.32, 0.35];
    M.tube([add(G, [0, 0.55, -0.05]), add(G, [0, 0.3, 0.05]), add(G, [0, 0, 0.07]), add(G, [0, -0.3, 0.05]), add(G, [0, -0.55, -0.05])], [[0.012, 0.012], [0.018, 0.018], [0.022, 0.022], [0.018, 0.018], [0.012, 0.012]], [0, 0, 0, 0, 0], c, { seg: 7, steps: 2 });
    M.tube([add(G, [0, 0.55, -0.05]), add(G, [0, -0.55, -0.05])], [[0.003, 0.003], [0.003, 0.003]], [0, 0], [0.85, 0.82, 0.72], { seg: 4, steps: 1 });
  } else if (key === "spyglass") {
    M.tube([add(G, [0, 0, -0.12]), add(G, [0, 0, 0.18])], [[0.025, 0.025], [0.032, 0.032]], [0, 0], [0.65, 0.5, 0.25], { seg: 10, steps: 1 });
  } else if (key === "fishing_rod") {
    const top = handle(M, 1.6, 0.2, 0.012);
    M.tube([top, add(top, [0, -0.6, 0.05])], [[0.002, 0.002], [0.002, 0.002]], [0, 0], [0.9, 0.9, 0.9], { seg: 3, steps: 1 });
  } else {
    // 銃など: 箱を組み合わせた形
    M.tube([add(G, [0, 0, -0.05]), add(G, [0, 0.08, 0.05]), add(G, [0, 0.1, 0.35])], [[0.02, 0.03], [0.025, 0.035], [0.02, 0.02]], [0, 0, 0], [0.3, 0.3, 0.32], { seg: 8, steps: 1 });
  }
  return M.data();
}
