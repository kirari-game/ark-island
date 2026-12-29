// 色塗り: 染料の色・調理鍋のレシピ・落書き画面・生物の色の画面
// 染料の色は ARK Wiki (Dye) の色コード。オリーブ・空色・黄色は Wiki の表に見つからなかったので仮値
export const DYES = {
  "ark:dye_black": "#1F1F1F", "ark:dye_slate": "#7F7F7F", "ark:dye_silver": "#CBCBCB", "ark:dye_white": "#FFFFFF",
  "ark:dye_red": "#FF0000", "ark:dye_orange": "#FF7E00", "ark:dye_cantaloupe": "#FFB872", "ark:dye_yellow": "#FFFF00",
  "ark:dye_green": "#00FF00", "ark:dye_cyan": "#00FFFF", "ark:dye_purple": "#B100B2", "ark:dye_brick": "#98452A",
  "ark:dye_tangerine": "#FFA328", "ark:dye_tan": "#CBB166", "ark:dye_parchment": "#FFEFBE", "ark:dye_sky": "#8CC6FF",
  "ark:dye_pink": "#FF72FF", "ark:dye_magenta": "#FF00FF", "ark:dye_brown": "#7F6430", "ark:dye_mud": "#423726",
  "ark:dye_olive": "#7A7A2A", "ark:dye_forest": "#006636", "ark:dye_blue": "#0000FF", "ark:dye_navy": "#000066", "ark:dye_royalty": "#7B54A5",
};
// 調理鍋のレシピ (ASE): 実の数 + 水の入れ物 + 木炭2 か 火薬1 か 発火粉1。1回で 5 個
const B = (amar, azul, tinto, narco, stim) => Object.fromEntries([["ark:amarberry", amar], ["ark:azulberry", azul], ["ark:tintoberry", tinto], ["ark:narcoberry", narco], ["ark:stimberry", stim]].filter(([, n]) => n));
export const DYE_RECIPES = [
  ["ark:dye_black", B(0, 0, 0, 15, 0)], ["ark:dye_blue", B(0, 15, 0, 0, 0)], ["ark:dye_brick", B(0, 0, 12, 6, 0)], ["ark:dye_brown", B(6, 3, 9, 0, 0)],
  ["ark:dye_cantaloupe", B(7, 0, 7, 0, 4)], ["ark:dye_cyan", B(6, 12, 0, 0, 0)], ["ark:dye_forest", B(7, 7, 0, 4, 0)], ["ark:dye_green", B(9, 9, 0, 0, 0)],
  ["ark:dye_magenta", B(0, 9, 9, 0, 0)], ["ark:dye_mud", B(4, 1, 7, 6, 0)], ["ark:dye_navy", B(0, 12, 0, 6, 0)], ["ark:dye_olive", B(12, 0, 0, 6, 0)],
  ["ark:dye_orange", B(9, 0, 9, 0, 0)], ["ark:dye_parchment", B(12, 0, 0, 0, 6)], ["ark:dye_pink", B(0, 0, 12, 0, 6)], ["ark:dye_purple", B(0, 9, 9, 0, 0)],
  ["ark:dye_red", B(0, 0, 15, 0, 0)], ["ark:dye_royalty", B(0, 7, 7, 4, 0)], ["ark:dye_silver", B(0, 0, 0, 6, 12)], ["ark:dye_sky", B(0, 12, 0, 0, 6)],
  ["ark:dye_slate", B(0, 0, 0, 12, 6)], ["ark:dye_tan", B(4, 1, 7, 0, 6)], ["ark:dye_tangerine", B(7, 0, 7, 4, 0)], ["ark:dye_white", B(0, 0, 0, 0, 15)], ["ark:dye_yellow", B(15, 0, 0, 0, 0)],
];
export const DYE_ADD = [["ark:charcoal", 2], ["ark:gunpowder", 1], ["ark:sparkpowder", 1]];
export const WATER_ITEMS = ["ark:waterskin", "ark:water_jar", "ark:canteen"];
export const hex2rgb = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
// ブラシ 1 本の染料で塗れる回数 (Wiki: ペイントブラシは 10 回)。ペイントスプレーは少ない染料で塗れる (回数は仮値)
export const LOADS = { "ark:paintbrush": 10, "ark:spray_painter": 40 };
// 生物の色の場所 (本家の「色の領域」に当たる)
export const CR_REGIONS = [["base", "体"], ["dark", "背中"], ["accent", "模様"], ["light", "おなか"]];
// 落書きできる物の絵の大きさ (幅×高さ の点)
export const CANVAS_SIZE = { wooden_sign: [96, 56], metal_sign: [96, 56], wooden_wall_sign: [96, 56], metal_wall_sign: [96, 56], single_flag: [64, 96], multi_flag: [128, 96], painting_canvas: [128, 96] };
// 落書きの染料: 同じ色を 1 個使うと塗れる点の数 (仮値)
export const PX_PER_DYE = 300;

// 近い色の染料をさがす (画像の読み込み用)
export function nearestDye(r, g, b, list) {
  let best = null, bd = 1e9;
  for (const id of list) { const [R, G, Bb] = hex2rgb(DYES[id]).map((v) => v * 255); const d = (R - r) ** 2 + (G - g) ** 2 + (Bb - b) ** 2; if (d < bd) { bd = d; best = id; } }
  return best;
}
