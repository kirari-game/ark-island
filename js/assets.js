// 素材の読み込み (データ・模型・絵)
import { buildModel, Animator } from "./bedrock.js";
export let DATA = null;
// 生物の大きさ: 統合版アドオンのモデルをこの倍率で大きくする (人との比を本家に近づける・仮値)
export const CREATURE_SCALE = 1.5;
export async function loadData() {
  DATA = await (await fetch("assets/data.json")).json();
  for (const P of Object.values(DATA.PHYS || {})) { P.w *= CREATURE_SCALE; P.h *= CREATURE_SCALE; }
  return DATA;
}
export const itemName = (id) => DATA.NAMES[id] ?? DATA.ARK_ITEMS[id]?.name ?? id.replace("ark:", "");
export const itemWeight = (id) => DATA.ARK_ITEMS[id]?.weight ?? DATA.ITEM_WEIGHTS[id] ?? DATA.ITEM_WEIGHT_DEFAULT;
export const stackOf = (id) => DATA.STACK[id] ?? 100;

const imgCache = new Map();
export function loadImage(url) {
  let p = imgCache.get(url);
  if (!p) { p = new Promise((ok, ng) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ng(new Error(url)); i.src = url; }); imgCache.set(url, p); }
  return p;
}

// 生物・資源の模型 (骨ごとの頂点 → GL の形)
const ents = new Map();
export function entDef(gl, id) {
  const name = id.replace("ark:", "");
  let e = ents.get(name);
  if (e) return e.ready ? e : null;
  e = { ready: false };
  ents.set(name, e);
  (async () => {
    try {
      const def = await (await fetch(`assets/ent/${name}.json`)).json();
      const model = buildModel(def.geo);
      for (const b of model.bones) b.mesh = b.verts.length ? gl.mesh(b.verts) : null;
      const img = def.tex ? await loadImage("assets/" + def.tex) : null;
      e.def = def; e.model = model; e.tex = img ? gl.texFromImage(img) : gl.white;
      e.anim = () => new Animator(def);
      // 見た目の高さ (当たり判定・名札に使う)
      let maxY = 0;
      for (const b of model.bones) for (let i = 1; i < b.verts.length; i += 6) maxY = Math.max(maxY, b.verts[i] + b.pivot[1]);
      e.height = maxY;
      e.ready = true;
    } catch (er) { console.warn("模型が読めない", id, er); e.failed = true; }
  })();
  return null;
}

// アイコン (1枚の絵の中の番号)
export function iconStyle(id) {
  const i = DATA.ICONS[id];
  if (i == null || i < 0) return "";
  const c = DATA.ICON_COLS, x = (i % c) * 32, y = Math.floor(i / c) * 32;
  return `background-image:url(assets/icons.png);background-position:-${x}px -${y}px`;
}
