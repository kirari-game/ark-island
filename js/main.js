// ARK アイランド Web版: 起動・操作・画面
import { GL, M4 } from "./gl.js";
import { loadData, DATA, itemName, itemWeight, stackOf, iconStyle, entDef } from "./assets.js";
import { loadMap, sampleColumn, groundY, biomeAt, chunkNodes, SPAWN, BIOME_JA, latlon } from "./terrain.js";
import { Scene } from "./render.js";
import { shapeOf } from "./nodes3d.js";
import { Sim, toolKind } from "./sim.js";
import { FOOD, WEAPON, FIST } from "./fooddata.js";
import { placeable, pieceKind, worldBoxes, rotXZ, FLAGS } from "./pieces.js";
import * as NET from "./net.js";
import { WATER_CAP } from "./cooking.js";
import { tickVoices, audioCtx } from "./voices.js";
import { DYES, LOADS, CR_REGIONS, CANVAS_SIZE, PX_PER_DYE, nearestDye, hex2rgb } from "./paint.js";

const $ = (id) => document.getElementById(id);
const store = { get: (k, d) => { try { const v = localStorage.getItem("arkweb_" + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set: (k, v) => { try { localStorage.setItem("arkweb_" + k, JSON.stringify(v)); } catch {} } };
const isTouch = matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
if (!isTouch) document.body.classList.add("pc");

let gl, scene, sim = null, net = null, mode = "none";   // mode: solo | host | client
const W = { cr: [], co: [], pl: [], st: new Map(), nodes: new Map(), time: 480 };
let me = null, lastT = 0, running = false;
const keys = new Set();
const input = { mx: 0, mz: 0, look: [0, 0], atk: false, run: false, jump: false };
let sens = store.get("sens", 1), dist = store.get("dist", 1);

// ================= キャラクター =================
function newChar(name) {
  return { name, lv: 1, xp: 0, ep: DATA.LEVEL_EP?.[1] ?? 0, pts: {}, cur: {}, inv: { }, hot: Array(10).fill(null), sel: 0, eng: [], x: 0, y: 0, z: 0, yaw: 0, placed: false, beds: [], eq: {}, loads: {} };
}
const STAT = () => DATA.STAT_DEFS;
const statMax = (k) => { const d = STAT().find((s) => s.key === k); if (!d) return 100; return d.base + d.inc * (me.c.pts[k] ?? 0); };
function saveChar() { if (!me) return; const c = me.c; c.x = me.x; c.y = me.y; c.z = me.z; c.yaw = me.yaw; store.set("char", c); }

// ================= 起動 =================
async function boot() {
  $("name").value = store.get("name", "");
  try { gl = new GL($("cv")); } catch (e) { $("netNote").textContent = "この端末では3D(WebGL2)が使えません"; return; }
  $("bSolo").onclick = () => start("solo");
  $("bHost").onclick = () => start("host");
  $("bJoin").onclick = () => { const c = $("code").value.trim().toUpperCase(); if (c.length === 5) start("client", c); else $("netNote").textContent = "番号は5文字です"; };
  const h = location.hash.slice(1).toUpperCase(); if (/^[A-Z0-9]{5}$/.test(h)) $("code").value = h;
  if (!NET.canPeer()) { $("bHost").disabled = true; $("bJoin").disabled = true; $("netNote").textContent = "この端末ではオンラインが使えません (ひとりで遊べます)"; }
}
async function start(m, code) {
  const name = ($("name").value.trim() || "サバイバー").slice(0, 12);
  store.set("name", name);
  $("loading").classList.remove("hide"); $("loading").textContent = "島を読み込み中…";
  try {
    if (!DATA) await loadData();
    await loadMap("assets/map.png");
  } catch (e) { $("loading").textContent = "読み込みに失敗しました: " + e.message; return; }
  scene ??= new Scene(gl);
  let c = store.get("char", null);
  if (!c || c.name !== name) c = newChar(name);
  me = { c, x: c.x, y: c.y, z: c.z, yaw: c.yaw, pitch: 0, vy: 0, onGround: false, inWater: false, move: 0, dead: false, swing: 0, swingT: 0, atkCd: 0, third: false, ride: null, pid: "host", torpor: 0, queue: [] };
  for (const s of STAT()) if (me.c.cur[s.key] == null && s.active) me.c.cur[s.key] = statMax(s.key);
  me.c.cur.torpor ??= 0;
  mode = m;
  try {
    if (m === "solo" || m === "host") {
      sim = new Sim();
      sim.restore(store.get("world", null));
      sim.out = simOut;
      sim.pl.set("host", { pid: "host", name, x: me.x, y: me.y, z: me.z, yaw: 0 });
      if (m === "host") {
        $("loading").textContent = "部屋を作っています…";
        const cd = NET.newCode();
        net = await NET.host(cd, {
          onJoin: (id) => { net.send(id, sim.fullFor()); },
          onMsg: (id, msg) => hostMsg(id, msg),
          onLeave: (id) => { const p = sim.pl.get(id); sim.pl.delete(id); if (p) say(`${p.name} が抜けた`); },
        });
        $("room").textContent = `部屋の番号: ${cd}  (友達はこの番号で参加)`;
        history.replaceState(null, "", "#" + cd);
      }
      for (const s of sim.st.values()) W.st.set(s.id, s);
      for (const [k, v] of sim.nodes) W.nodes.set(k, v);
    } else {
      $("loading").textContent = "部屋につないでいます…";
      net = await NET.join(code, { onMsg: clientMsg, onLost: () => say("接続が切れた。つなぎ直しています…"), onOpen: () => net?.send({ t: "hello", name }) });
      net.send({ t: "hello", name });
      $("room").textContent = `部屋: ${code}`;
    }
  } catch (e) { $("loading").textContent = "オンラインにつながりませんでした (" + (e.type || e.message) + ")"; mode = "none"; return; }
  if (!me.c.placed) { respawnAt(beachSpawn()); me.c.placed = true; }
  else if (!isFinite(me.y) || me.y < -100) respawnAt(beachSpawn());
  $("lobby").classList.add("hide"); $("hud").classList.remove("hide"); $("loading").classList.add("hide");
  if (!me.c.inv || !Object.keys(me.c.inv).length && me.c.lv === 1) say("木・岩・茂みを殴って素材を集めよう。持ち物(I)からクラフト");
  drawHot();
  running = true; lastT = performance.now();
  requestAnimationFrame(loop);
  setInterval(saveAll, 15000);
  addEventListener("beforeunload", saveAll);
}
function saveAll() { saveChar(); if (sim) store.set("world", sim.dump()); }
function beachSpawn() {
  for (let i = 0; i < 40; i++) {
    const x = SPAWN.x + (Math.random() - 0.5) * 300, z = SPAWN.z + (Math.random() - 0.5) * 60;
    const s = sampleColumn(x, z);
    if (s.wl <= s.h) return { x, z };
  }
  return { x: SPAWN.x, z: SPAWN.z };
}
function respawnAt(p) { me.x = p.x; me.z = p.z; me.y = groundY(p.x, p.z) + 0.2; me.vy = 0; me.dead = false; }

// ================= 通信 =================
function simOut(pid, msg) {
  if (pid == null) { localMsg(msg); if (net && mode === "host") net.all(msg); }
  else if (pid === "host") localMsg(msg);
  else net?.send(pid, msg);
}
function hostMsg(id, m) {
  if (m.t === "hello") { sim.pl.set(id, { pid: id, name: String(m.name).slice(0, 12), x: 0, y: 0, z: 0, yaw: 0 }); say(`${m.name} が参加した`); net.send(id, sim.fullFor()); return; }
  const p = sim.pl.get(id); if (!p) return;
  if (m.t === "p") Object.assign(p, { x: m.x, y: m.y, z: m.z, yaw: m.yaw, pitch: m.pitch, move: m.move, dead: !!m.dead, ride: m.ride, hold: m.hold, swing: m.swing, look: String(m.look || "").slice(0, 200) });
  if (m.t === "a") sim.action(id, m.a);
}
function clientMsg(m) {
  if (m.t === "w") { W.time = m.time; mergeCreatures(m.cr); W.co = m.co.map(([id, sp, x, y, z, yaw]) => ({ id, sp, x, y, z, yaw })); W.pl = m.pl.map(plOf); return; }
  if (m.t === "full") { W.st.clear(); for (const s of m.st) W.st.set(s.id, s); W.nodes.clear(); for (const [k, v] of m.nodes) W.nodes.set(k, v); scene.nodeHidden.clear(); for (const [k, v] of W.nodes) if (v?.t) scene.nodeHidden.set(k, 1); return; }
  if (m.t === "bye") { say("部屋が閉じられた"); return; }
  localMsg(m);
}
const plOf = ([id, name, x, y, z, yaw, pitch, move, dead, ride, hold, swing, look]) => ({ id, name, x, y, z, yaw, pitch, move, dead, ride, hold, swing, look });
function mergeCreatures(list) {
  const old = new Map(W.cr.map((c) => [c.id, c]));
  W.cr = list.map(([id, sp, x, y, z, yaw, move, lv, hp, hpMax, torpor, torMax, ko, tamed, name, tame, atk, hurt, order, mounted, food, foodMax, saddled, paint, biped, platformed]) => {
    const o = old.get(id);
    const c = o || { id, sp, x, y, z, yaw };
    Object.assign(c, { sp, tx: x, ty: y, tz: z, tyaw: yaw, move, lv, hp, hpMax, torpor, torMax, ko: !!ko, tamed, name, tame, atk: !!atk, hurt: !!hurt, order, mounted, food, foodMax, saddled: !!saddled, paintS: paint || "", biped: !!biped, platformed: !!platformed });
    if (!o) { c.x = x; c.y = y; c.z = z; c.yaw = yaw; }
    return c;
  });
}
function localMsg(m) {
  switch (m.t) {
    case "give": {
      for (const [id, n] of Object.entries(m.items || {})) { addItem(id, n, m.wl?.[id]); if (n > 0) pop(`+${n} ${itemName(id)}`); }
      if (m.xp) gainXp(m.xp);
      if (m.msg) say(m.msg);
      break;
    }
    case "hurt": hurtMe(m.dmg, m.torpor || 0); break;
    case "msg": say(m.s); break;
    case "node": W.nodes.set(m.key, m.s); scene.nodeHidden.set(m.key, m.s?.t ? 1 : 0); break;
    case "st": W.st.set(m.s.id, m.s); if (ui.cont?.kind === "st" && ui.cont.id === m.s.id) drawInv(); break;
    case "stdel": W.st.delete(m.id); break;
    case "cont": { const s = m.kind === "st" ? W.st.get(m.id) : W.cr.find((c) => c.id === m.id); if (s) { s.inv = m.inv; if (m.wl) s.wl = m.wl; if (m.lit != null) s.lit = m.lit; } if (ui.cont && ui.cont.id === m.id) { ui.cont.inv = m.inv; drawInv(); } break; }
  }
}
function act(a) {
  if (mode === "client") net.send({ t: "a", a });
  else sim.action("host", a);
}

// ================= 持ち物 =================
function addItem(id, n, lv) {
  const inv = me.c.inv;
  inv[id] = (inv[id] ?? 0) + n;
  if (inv[id] <= 0) delete inv[id];
  // 水の入れ物: 1つずつ中の水の量を持つ (新しく作った物は空)
  if (WATER_CAP[id]) { me.c.wl ??= {}; const L = (me.c.wl[id] ??= []); if (n > 0) for (let i = 0; i < n; i++) L.push(lv?.[i] ?? 0); else { L.sort((a, b) => b - a); L.length = Math.max(0, inv[id] ?? 0); } }
  // ホットバーに道具・武器・建築を自動で入れる
  if (n > 0 && !me.c.hot.includes(id) && (WEAPON[id] || /pick|hatchet|spear|club|slingshot|bow|sickle|torch|pike|sword|saddle|spyglass|paintbrush|spray_painter/.test(id) || placeable(DATA.PIECE_BY_ITEM?.[id] ?? id.replace("ark:", "")))) {
    const i = me.c.hot.indexOf(null); if (i >= 0) me.c.hot[i] = id;
  }
  if (!ui.open) drawHot();
  else drawInv();
}
const has = (id, n = 1) => (me.c.inv[id] ?? 0) >= n;
function invWeight() { let w = 0; for (const [id, n] of Object.entries(me.c.inv)) w += itemWeight(id) * n; return w; }
// 数だけ減らす (水の量はもう動かした時)
function inv0(id, n) { const inv = me.c.inv; inv[id] = (inv[id] ?? 0) + n; if (inv[id] <= 0) delete inv[id]; if (!ui.open) drawHot(); else drawInv(); }
// 水の入れ物を使う: 水の中・雨の中ならいっぱいにする。ほかは飲む (マイクラ版と同じ)
function useWater(id) {
  const cap = WATER_CAP[id]; me.c.wl ??= {}; const L = (me.c.wl[id] ??= []); while (L.length < (me.c.inv[id] ?? 0)) L.push(0);
  if (!L.length) return;
  const col = sampleColumn(me.x, me.z), inWater = col.wl > -1e8 && me.y < col.wl + 0.6;
  const nm = itemName(id);
  if ((inWater || W.rain) && L.some((v) => v < cap)) { const j = L.findIndex((v) => v < cap); L[j] = cap; pop(`${nm}に水を入れた (${cap}/${cap})`); return; }
  L.sort((a, b) => b - a);
  if (L[0] <= 0) { pop(`${nm}は空。水の中か雨の中で使うと水が入る`); return; }
  const need = statMax("water") - me.c.cur.water, drink = Math.min(L[0], Math.max(0, need));
  if (drink <= 0) { pop("のどは渇いていない"); return; }
  me.c.cur.water += drink; L[0] -= drink;
  pop(`水を飲んだ (+${Math.floor(drink)}) ${nm} ${Math.floor(L[0])}/${cap}`);
}
function eat(id) {
  const it = DATA.ARK_ITEMS[id];
  if (!it || !has(id)) return false;
  const cur = me.c.cur;
  const add = (k, v) => { if (v) cur[k] = Math.max(0, Math.min(k === "torpor" ? 200 : statMax(k), (cur[k] ?? 0) + v)); };
  add("food", it.food); add("water", it.water); add("health", it.health); add("stamina", it.stamina); add("torpor", it.torpor);
  addItem(id, -1);
  return true;
}
const isFood = (id) => { const it = DATA.ARK_ITEMS[id]; return it && (it.food || it.water || it.torpor || it.health) && !WEAPON[id]; };
const pieceOfItem = (id) => { const k = id?.replace("ark:", ""); return k && DATA.PIECES[k] && placeable(k) ? k : null; };

// ================= 経験値・レベル =================
function gainXp(x) {
  me.c.xp += x;
  const L = DATA.LEVEL_XP;
  while (me.c.lv < L.length - 1 && me.c.xp >= L[me.c.lv + 1]) {
    me.c.lv++; me.c.ep += DATA.LEVEL_EP?.[me.c.lv] ?? 8; me.c.freePts = (me.c.freePts ?? 0) + 1;
    say(`レベル ${me.c.lv} になった！ 能力値を上げられる`);
  }
}

// ================= 攻撃・採取・使う =================
const held = () => me.c.hot[me.c.sel];
function rayFromCam() {
  const cp = Math.cos(me.pitch), d = [Math.sin(me.yaw) * cp, Math.sin(me.pitch), Math.cos(me.yaw) * cp];
  return { o: camPos(), d };
}
function camPos() {
  const eye = [me.x, me.y + (me.ride ? 0 : 1.62), me.z];
  if (me.ride) { const c = W.cr.find((x) => x.id === me.ride); if (c) eye[1] = c._seat ? me.y + 1.5 : c.y + (c._h ?? 2) + 0.6; }
  if (me.third) { const cp = Math.cos(me.pitch); const rc = me.ride && W.cr.find((x) => x.id === me.ride); const back = rc ? Math.max(5, (rc._h ?? 3) * 1.7) : 3.2; eye[0] -= Math.sin(me.yaw) * cp * back; eye[1] -= Math.sin(me.pitch) * back - 0.4; eye[2] -= Math.cos(me.yaw) * cp * back; }
  return eye;
}
// 狙っている物
function pickTarget(maxD = 7) {
  const { o, d } = rayFromCam();
  let best = null;
  const cap = (x, y0, y1, z, r, obj, kind) => {
    // 縦の円柱との距離 (簡易: 線上の最も近い点)
    const t = (x - o[0]) * d[0] + ((y0 + y1) / 2 - o[1]) * d[1] + (z - o[2]) * d[2];
    if (t < 0 || t > maxD + r) return;
    const px = o[0] + d[0] * t, py = o[1] + d[1] * t, pz = o[2] + d[2] * t;
    if (py < y0 - 0.3 || py > y1 + 0.3) return;
    const dd = Math.hypot(px - x, pz - z);
    if (dd > r) return;
    const tt = Math.max(0, t - r * 0.7);
    if (!best || tt < best.t) best = { t: tt, obj, kind };
  };
  for (const c of W.cr) { if (c.id === me.ride) continue; const P = DATA.PHYS[c.sp] || {}; cap(c.x, c.y, c.y + (c._h || P.h || 1), c.z, Math.max(0.6, (P.w || 1) * 0.6), c, "cr"); }
  for (const c of W.co) { const P = DATA.PHYS[c.sp] || {}; cap(c.x, c.y, c.y + 1, c.z, Math.max(0.7, (P.w || 1) * 0.8), c, "co"); }
  for (const n of nearNodes) { if (scene.nodeHidden.get(n.key)) continue; const sh = shapeOf(n.id); cap(n.x, n.y, n.y + Math.min(sh.h, 3), n.z, sh.r + 0.2, n, "node"); }
  for (const s of W.st.values()) {
    if (Math.abs(s.x - me.x) > 12 || Math.abs(s.z - me.z) > 12) continue;
    const k = pieceKind(s.piece);
    if (k === "foundation" || k === "ceiling" || k === "roof" || k === "wall") continue;   // 床や壁は狙わない (メニューは別)
    cap(s.x, s.y, s.y + (k === "door" ? 2 : 1), s.z, k === "station" ? 1.1 : 0.7, s, "st");
  }
  // 地面・建築で止める
  if (best) { const hit = rayStop(o, d, best.t); if (hit < best.t - 0.5) return null; }
  return best;
}
function rayStop(o, d, maxT) {
  for (let t = 0.3; t < maxT; t += 0.25) {
    const x = o[0] + d[0] * t, y = o[1] + d[1] * t, z = o[2] + d[2] * t;
    if (y < groundY(x, z) - 0.05) return t;
    if (solidAt(x, y, z, true)) return t;
  }
  return maxT;
}
function doAttack() {
  if (me.dead || me.atkCd > 0 || ui.open || PT.mode) return;
  if (me.ride) {   // 乗っている時は生き物で攻撃
    const c = W.cr.find((x) => x.id === me.ride);
    me.atkCd = c?.biped ? 0.9 : 1.1;
    if (c) { c.atk = true; act({ k: "rideatk", id: c.id }); }
    return;
  }
  const h = held();
  if (h === "ark:slingshot" || h === "ark:bow") { shoot(h); return; }
  if (LOADS[h]) { paintAttack(h); return; }
  const piece = pieceOfItem(h);
  if (piece) { placePiece(); return; }
  if (h && WATER_CAP[h]) { useWater(h); me.atkCd = 0.5; return; }
  if (h && isFood(h)) { if (eat(h)) pop(`${itemName(h)}を食べた`); me.atkCd = 0.5; return; }
  me.atkCd = 0.55; me.swing = 1;
  if (!useStamina(DATA.RATES.attackStamina * 2)) return;
  const tg = pickTarget(h === "ark:spear" ? 4.5 : 3.6);
  if (!tg) return;
  const melee = 1 + 0.05 * (me.c.pts.melee ?? 0);
  if (tg.kind === "cr") {
    if (tg.obj.tamed === me.c.name) return;
    const w = WEAPON[h] || (h ? { dmg: 10, torpor: 0 } : FIST);
    act({ k: "hit", id: tg.obj.id, dmg: w.dmg * melee, torpor: (w.torpor ?? 0) * melee });
  } else if (tg.kind === "node") act({ k: "harvest", key: tg.obj.key, tool: toolKind(h) });
  else if (tg.kind === "co") act({ k: "harvest", key: "c:" + tg.obj.id, tool: toolKind(h) });
}
function useStamina(n) { if ((me.c.cur.stamina ?? 0) < n * 0.5) return false; me.c.cur.stamina = Math.max(0, me.c.cur.stamina - n); me.c.cur.water = Math.max(0, me.c.cur.water - n * DATA.RATES.waterPerStaminaUse); return true; }
const proj = [];
function shoot(h) {
  const ammo = h === "ark:slingshot" ? "ark:stone" : has("ark:tranq_arrow") && me.tranq !== false ? "ark:tranq_arrow" : "ark:stone_arrow";
  if (!has(ammo)) { say(`${itemName(ammo)}がない`); me.atkCd = 0.5; return; }
  addItem(ammo, -1);
  const { o, d } = rayFromCam(), v = h === "ark:bow" ? 45 : 32;
  proj.push({ x: o[0], y: o[1] - 0.1, z: o[2], vx: d[0] * v, vy: d[1] * v, vz: d[2] * v, life: 3, ammo });
  me.atkCd = h === "ark:bow" ? 1.0 : 0.7; me.swing = 0.6;
}
function stepProj(dt) {
  for (let i = proj.length - 1; i >= 0; i--) {
    const p = proj[i];
    p.vy -= 12 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.life -= dt;
    let hit = null;
    for (const c of W.cr) { const P = DATA.PHYS[c.sp] || {}; const r = Math.max(0.5, (P.w || 1) * 0.6); if (Math.hypot(p.x - c.x, p.z - c.z) < r && p.y > c.y - 0.2 && p.y < c.y + (c._h || P.h || 1) + 0.2 && c.id !== me.ride && c.tamed !== me.c.name) { hit = c; break; } }
    if (hit) {
      const fly = DATA.SPECIES[hit.sp]?.flyer ? 1.5 : 1;
      if (p.ammo === "ark:stone") act({ k: "hit", id: hit.id, dmg: 14, torpor: 18.9 });
      else if (p.ammo === "ark:tranq_arrow") { act({ k: "hit", id: hit.id, dmg: 20 * fly, torpor: 40 }); for (let k = 1; k <= 5; k++) setTimeout(() => act({ k: "hit", id: hit.id, dmg: 0, torpor: 10 }), k * 1000); }
      else act({ k: "hit", id: hit.id, dmg: 55 * fly, torpor: 0 });
      proj.splice(i, 1); continue;
    }
    if (p.life <= 0 || p.y < groundY(p.x, p.z)) proj.splice(i, 1);
  }
}
function doUse() {
  if (me.dead) return;
  if (ui.open) return;
  const h = held();
  if (me.ride) { dismount(); return; }
  const tg = pickTarget(6);
  if (tg?.kind === "cr") {
    const c = tg.obj, S = DATA.SPECIES[c.sp];
    if (c.tamed === me.c.name) {
      if (h && h.endsWith("_saddle") && S.saddle === h) { addItem(h, -1); act({ k: "xfer", kind: "cr", id: c.id, item: h, dir: "in", n: 1 }); say("サドルを付けた"); return; }
      openCreatureMenu(c); return;
    }
    if (c.ko) { openContainer("cr", c); return; }
    if (S.tame?.method === "passive") {
      if (h && FOOD[h] && has(h)) { addItem(h, -1); act({ k: "feed", id: c.id, item: h }); }
      else say(`${S.name}はパッシブテイム: 好きな餌を手に持って「使う」`);
      return;
    }
    say(`${S.name} (Lv${c.lv})${S.tame?.method === "ko" ? " … 気絶させてから餌を入れるとテイムできる" : S.untameable ? " … テイムできない" : ""}`);
    return;
  }
  if (tg?.kind === "st") { useStructure(tg.obj); return; }
  // 水を飲む
  const s = sampleColumn(me.x, me.z);
  if (s.wl > s.h && me.y < s.wl + 2) { me.c.cur.water = Math.min(statMax("water"), (me.c.cur.water ?? 0) + DATA.RATES.drinkWater * 2); pop("水を飲んだ"); return; }
  if (h && WATER_CAP[h]) useWater(h);
  else if (h && isFood(h)) { if (eat(h)) pop(`${itemName(h)}を食べた`); }
}
function useStructure(s) {
  const k = pieceKind(s.piece);
  if (k === "door") act({ k: "door", id: s.id });
  else if (k === "storage" || k === "campfire" || k === "pot" || s.piece === "death_bag") openContainer("st", s);
  else if (hasCanvas(s)) openGraffiti(s);
  else if (k === "bed") { me.c.beds = [...new Set([...(me.c.beds || []), s.id])]; say("ここで復活できるようにした"); }
  else if (k === "station" || s.piece === "mortar_pestle") { ui.station = s.piece === "mortar_pestle" ? "mortar" : DATA.PIECES[s.piece].st; openInv("inv"); }
}
function dismount() {
  const c = W.cr.find((x) => x.id === me.ride);
  act({ k: "ride", id: me.ride, off: true });
  me.ride = null;
  if (c) { me.x = c.x + 1.5; me.z = c.z; me.y = groundY(me.x, me.z) + 0.5; }
}

// ================= 建築 =================
let ghost = null, buildRot = 0;
function computeGhost() {
  const piece = pieceOfItem(held());
  if (!piece || me.dead || me.ride) { ghost = null; return; }
  const k = pieceKind(piece);
  const { o, d } = rayFromCam();
  const t = rayStop(o, d, 9);
  const ax = o[0] + d[0] * t, ay = o[1] + d[1] * t, az = o[2] + d[2] * t;
  let g = { piece, x: ax, y: ay, z: az, rot: buildRot, ok: true };
  const sts = [...W.st.values()].filter((s) => Math.abs(s.x - me.x) < 14 && Math.abs(s.z - me.z) < 14 && Math.abs(s.y - me.y) < 10);
  const floors = sts.filter((s) => { const q = pieceKind(s.piece); return q === "foundation" || q === "ceiling"; });
  const nearestFloor = (x, y, z) => { let b = null, bd = 1e9; for (const f of floors) { const dd = (f.x - x) ** 2 + (f.z - z) ** 2 + (f.y - y) ** 2 * 0.5; if (dd < bd) { bd = dd; b = f; } } return bd < 16 ? b : null; };
  const planeHit = (y) => { if (Math.abs(d[1]) < 1e-4) return null; const t2 = (y - o[1]) / d[1]; if (t2 < 0 || t2 > 14) return null; return [o[0] + d[0] * t2, o[2] + d[2] * t2]; };
  if (k === "foundation") {
    // となりの土台の高さの面で狙いを見て、横にぴったり付ける
    let best = null;
    for (const f of floors) {
      if (pieceKind(f.piece) !== "foundation") continue;
      const h = planeHit(f.y); if (!h) continue;
      const dx = h[0] - f.x, dz = h[1] - f.z;
      if (Math.max(Math.abs(dx), Math.abs(dz)) > 4.6 || Math.max(Math.abs(dx), Math.abs(dz)) < 1.2) continue;
      const sc = Math.hypot(dx, dz);
      if (!best || sc < best.sc) best = { f, dx, dz, sc };
    }
    if (best) {
      const { f, dx, dz } = best;
      if (Math.abs(dx) > Math.abs(dz)) { g.x = f.x + Math.sign(dx) * 3; g.z = f.z; } else { g.x = f.x; g.z = f.z + Math.sign(dz) * 3; }
      g.y = f.y; g.rot = 0;
      if (floors.some((s) => Math.abs(s.x - g.x) < 0.2 && Math.abs(s.z - g.z) < 0.2 && Math.abs(s.y - g.y) < 0.2)) g.ok = false;
    } else { g.x = Math.round(ax * 2) / 2; g.z = Math.round(az * 2) / 2; g.y = Math.round(Math.max(groundY(ax - 1, az - 1), groundY(ax + 1, az + 1), groundY(ax, az)) * 2) / 2 + 0.5; g.rot = 0; g.ok = !sampleIsWater(ax, az); }
  } else if (k === "wall" || k === "doorframe" || k === "ceiling" || k === "roof") {
    // 狙いの線と「置く高さの面」の交わりで決める (ARKと同じく縁に吸い付く)
    const all = [...W.st.values()].filter((s) => Math.abs(s.x - me.x) < 14 && Math.abs(s.z - me.z) < 14);
    let best = null;
    if (k === "wall" || k === "doorframe") {
      for (const f of all) {
        const q = pieceKind(f.piece); if (q !== "foundation" && q !== "ceiling") continue;
        for (const hy of [f.y + 1.5, f.y + 0.3, f.y + 2.7]) {
          const h = planeHit(hy); if (!h) continue;
          const dx = h[0] - f.x, dz = h[1] - f.z;
          if (Math.max(Math.abs(dx), Math.abs(dz)) > 3.4) continue;
          const sc = Math.hypot(dx, dz) * 0.5 + Math.hypot(f.x - me.x, f.z - me.z) * 0.3;
          if (!best || sc < best.sc) best = { f, dx, dz, sc };
          break;
        }
      }
      if (!best) g.ok = false;
      else {
        const { f, dx, dz } = best;
        if (Math.abs(dx) > Math.abs(dz)) { g.x = f.x + Math.sign(dx) * 1.5; g.z = f.z; g.rot = 1; } else { g.x = f.x; g.z = f.z + Math.sign(dz) * 1.5; g.rot = 0; }
        g.y = f.y;
        if (all.some((s) => { const q = pieceKind(s.piece); return (q === "wall" || q === "doorframe") && Math.abs(s.x - g.x) < 0.2 && Math.abs(s.z - g.z) < 0.2 && Math.abs(s.y - g.y) < 0.2; })) g.ok = false;
      }
    } else {
      for (const w of all) {
        const q = pieceKind(w.piece); if (q !== "wall" && q !== "doorframe") continue;
        const h = planeHit(w.y + 3); if (!h) continue;
        const nrm = w.rot === 1 ? [1, 0] : [0, 1];
        const along = (h[0] - w.x) * nrm[1] + (h[1] - w.z) * nrm[0], side = (h[0] - w.x) * nrm[0] + (h[1] - w.z) * nrm[1];
        if (Math.abs(along) > 1.6 || Math.abs(side) > 3.2) continue;
        const sc = Math.abs(along) + Math.abs(side) * 0.3;
        const meSide = (me.x - w.x) * nrm[0] + (me.z - w.z) * nrm[1];
        if (!best || sc < best.sc) best = { w, nrm, side: Math.abs(meSide) > 0.2 ? Math.sign(meSide) : Math.sign(side) || 1, sc };
      }
      if (!best) g.ok = false;
      else {
        const { w, nrm, side } = best;
        g.x = w.x + nrm[0] * 1.5 * side; g.z = w.z + nrm[1] * 1.5 * side; g.y = w.y + 3;
        if (k === "roof") g.rot = ((nrm[0] ? (side > 0 ? 3 : 1) : (side > 0 ? 0 : 2)) + buildRot) & 3; else g.rot = 0;
        if (all.some((s) => pieceKind(s.piece) === k && Math.abs(s.x - g.x) < 0.2 && Math.abs(s.z - g.z) < 0.2 && Math.abs(s.y - g.y) < 0.2)) g.ok = false;
      }
    }
  } else if (k === "wallsign") {
    // 壁掛け看板: いちばん近い壁の、自分の側の面に付ける
    let b = null, bd = 1e9;
    for (const w of sts) { if (pieceKind(w.piece) !== "wall") continue; const dd = (w.x - ax) ** 2 + (w.z - az) ** 2 + (w.y + 1.5 - ay) ** 2; if (dd < bd) { bd = dd; b = w; } }
    if (!b || bd > 6) g.ok = false;
    else { g.x = b.x; g.z = b.z; g.y = b.y; const [nx, nz] = rotXZ(0, -1, b.rot); g.rot = (nx * (me.x - b.x) + nz * (me.z - b.z) > 0) ? b.rot : (b.rot + 2) & 3; }
  } else if (k === "door") {
    const fr = sts.filter((s) => pieceKind(s.piece) === "doorframe");
    let b = null, bd = 1e9;
    for (const w of fr) { const dd = (w.x - ax) ** 2 + (w.z - az) ** 2 + (w.y + 1 - ay) ** 2; if (dd < bd) { bd = dd; b = w; } }
    if (!b || bd > 9) g.ok = false; else { g.x = b.x; g.z = b.z; g.y = b.y; g.rot = b.rot; }
  } else {
    g.x = Math.round(ax * 4) / 4; g.z = Math.round(az * 4) / 4; g.rot = buildRot;
    g.y = groundY(g.x, g.z); for (const b of nearBoxes()) if (g.x > b[0] && g.x < b[3] && g.z > b[2] && g.z < b[5] && b[4] <= ay + 0.4) g.y = Math.max(g.y, b[4]);
    if (Math.hypot(ax - me.x, az - me.z) > 6) g.ok = false;
  }
  if (Math.hypot(g.x - me.x, g.z - me.z) > 10) g.ok = false;
  ghost = g;
}
const sampleIsWater = (x, z) => { const s = sampleColumn(x, z); return s.wl > s.h + 0.5; };
function placePiece() {
  if (!ghost || !ghost.ok) { say("ここには置けない"); me.atkCd = 0.3; return; }
  const id = held();
  if (!has(id)) return;
  addItem(id, -1);
  act({ k: "build", piece: ghost.piece, x: +ghost.x.toFixed(3), y: +ghost.y.toFixed(3), z: +ghost.z.toFixed(3), rot: ghost.rot, refund: { [id]: 1 } });
  me.atkCd = 0.35;
}

// ================= 体の動き =================
let boxCache = [], boxT = 0;
function nearBoxes() {
  if (performance.now() - boxT < 250) return boxCache;
  boxT = performance.now();
  boxCache = [];
  for (const s of W.st.values()) if (Math.abs(s.x - me.x) < 14 && Math.abs(s.z - me.z) < 14) for (const b of worldBoxes(s)) boxCache.push(b);
  return boxCache;
}
function solidAt(x, y, z, any) {
  for (const b of nearBoxes()) if (x > b[0] && x < b[3] && y > b[1] && y < b[4] && z > b[2] && z < b[5]) return true;
  return false;
}
const R = 0.3, PH = 1.8;
function collides(x, y, z) {
  // 地形: 足元より 0.55 以上高い地面にはぶつかる
  for (const [ox, oz] of [[-R, -R], [R, -R], [-R, R], [R, R]]) if (groundY(x + ox, z + oz) > y + 0.55) return true;
  for (const b of nearBoxes()) if (x + R > b[0] && x - R < b[3] && y + PH > b[1] && y + 0.05 < b[4] && z + R > b[2] && z - R < b[5]) {
    if (b[4] - y <= 0.55) continue;   // 低い段は上れる
    return true;
  }
  return false;
}
function floorAt(x, y, z) {
  let f = -1e9;
  for (const [ox, oz] of [[-R, -R], [R, -R], [-R, R], [R, R], [0, 0]]) f = Math.max(f, groundY(x + ox, z + oz));
  for (const b of nearBoxes()) if (x + R > b[0] && x - R < b[3] && z + R > b[2] && z - R < b[5] && b[4] <= y + 0.56) f = Math.max(f, b[4]);
  return f;
}
function stepPlayer(dt) {
  const c = me.c, cur = c.cur;
  if (me.dead) return;
  // 気絶 (気絶値が最大)
  if ((cur.torpor ?? 0) >= 200 && !me.ko) { me.ko = true; say("気絶した…"); }
  if (me.ko && cur.torpor < 100) me.ko = false;
  let mx = input.mx, mz = input.mz;
  if (keys.has("KeyW")) mz += 1; if (keys.has("KeyS")) mz -= 1; if (keys.has("KeyA")) mx -= 1; if (keys.has("KeyD")) mx += 1;
  const L = Math.hypot(mx, mz); if (L > 1) { mx /= L; mz /= L; }
  if (me.ko || ui.open) { mx = 0; mz = 0; }
  const over = invWeight() > statMax("weight");
  const wantRun = (input.run || keys.has("ShiftLeft")) && mz > 0.3 && cur.stamina > 1 && !over;
  let speed = 4.2 * (1 + 0.015 * (c.pts.speed ?? 0)) * (wantRun ? 1.75 : 1) * (over ? 0.1 : 1);
  const s = sampleColumn(me.x, me.z);
  me.inWater = s.wl > s.h && me.y < s.wl + 0.3;
  const head = me.y + 1.6 < s.wl + 0.88 && s.wl > s.h;
  if (me.inWater) speed *= 0.6;
  // 騎乗
  if (me.ride) { rideStep(dt, mx, mz, wantRun); return; }
  const fx = Math.sin(me.yaw), fz = Math.cos(me.yaw);
  const vx = (fx * mz - fz * mx) * speed, vz = (fz * mz + fx * mx) * speed;
  me.move = Math.min(1, Math.hypot(vx, vz) / 5);
  if (wantRun && (vx || vz)) { cur.stamina = Math.max(0, cur.stamina - DATA.RATES.sprintStamina * 3 * dt); }
  // 横の移動 (軸ごと)
  const nx = me.x + vx * dt; if (!collides(nx, me.y, me.z)) me.x = nx;
  const nz = me.z + vz * dt; if (!collides(me.x, me.y, nz)) me.z = nz;
  // 縦
  const floor = floorAt(me.x, me.y, me.z);
  if (me.inWater) {
    me.vy += (input.jump || keys.has("Space") ? 4 : -1.2) * dt * 3; me.vy *= 0.9;
    if (me.y + 1.2 > s.wl + 0.88 && !(input.jump || keys.has("Space"))) me.vy = Math.min(me.vy, 0.2);
  } else {
    me.vy -= 24 * dt;
    if (me.onGround && (input.jump || keys.has("Space")) && !me.ko && cur.stamina > 4) { me.vy = 8.2; cur.stamina -= DATA.RATES.jumpStamina; me.onGround = false; }
  }
  let ny = me.y + me.vy * dt;
  // 天井
  if (me.vy > 0) for (const b of nearBoxes()) if (me.x + R > b[0] && me.x - R < b[3] && me.z + R > b[2] && me.z - R < b[5] && me.y + PH <= b[1] + 0.01 && ny + PH > b[1]) { ny = b[1] - PH; me.vy = 0; }
  if (ny <= floor) {
    if (me.vy < -16) hurtMe((-me.vy - 16) * 6, 0);   // 落ちたダメージ
    ny = floor; me.vy = 0; me.onGround = true;
  } else me.onGround = ny - floor < 0.05;
  me.y = ny;
  // 酸素
  if (head) { cur.oxygen = Math.max(0, cur.oxygen - DATA.RATES.oxygenDrain * dt); if (cur.oxygen <= 0) hurtMe(DATA.RATES.suffocateDamage * dt * 2, 0); }
  else cur.oxygen = Math.min(statMax("oxygen"), cur.oxygen + DATA.RATES.oxygenRegen * dt);
}
function toggleStance() {   // スピノ: 四本足 ⇔ 二本足 (二本足は遅いが攻撃が強い)
  const c = W.cr.find((x) => x.id === me.ride);
  if (!c || !DATA.SPECIES[c.sp]?.biped) return;
  c.biped = !c.biped; act({ k: "stance", id: c.id, biped: c.biped });
  say(c.biped ? "二足歩行 (遅いが攻撃が強い)" : "四足歩行");
}
function rideStep(dt, mx, mz, run) {
  const c = W.cr.find((x) => x.id === me.ride);
  if (!c || c.ko) { me.ride = null; return; }
  const S = DATA.SPECIES[c.sp], P = DATA.PHYS[c.sp] || {};
  me.yaw ??= c.yaw;
  const base = (P.spd || 0.2) * 43 * Math.min(1.8, (S.tamedSpeed || 1.5) / 1.2);
  const sp = base * (run ? 1.6 : 1) * (c.biped ? (S.bipedSpeed ?? 0.65) : 1);
  c.yaw = me.yaw;
  const vx = (Math.sin(c.yaw) * mz - Math.cos(c.yaw) * mx) * sp, vz = (Math.cos(c.yaw) * mz + Math.sin(c.yaw) * mx) * sp;
  const nx = c.x + vx * dt, nz = c.z + vz * dt;
  const s = sampleColumn(nx, nz);
  const water = s.wl > s.h + 1;
  const fly = !!(S.flyer || P.fly), swim = !!(S.waterOnly || (P.swim && !P.fly));
  if (!(swim && !water) && (fly || swim || s.h + 1 - c.y < 2.6)) { c.x = nx; c.z = nz; }
  if (fly) { if (input.jump || keys.has("Space")) c.y += 8 * dt; else if (keys.has("KeyC") || input.down) c.y -= 8 * dt; c.y = Math.max(groundY(c.x, c.z), c.y); }
  else if (swim) c.y = Math.max(s.h + 1.5, Math.min(s.wl - 0.6, c.y + ((input.jump || keys.has("Space")) ? 4 : (keys.has("KeyC") ? -4 : 0)) * dt));
  else c.y = Math.max(groundY(c.x, c.z), s.wl > s.h ? s.wl + 0.2 - (c._h ?? 1) * 0.6 : -1e9);
  c.move = Math.min(1, Math.hypot(vx, vz) / base);
  c.tx = c.x; c.ty = c.y; c.tz = c.z; c.tyaw = c.yaw; c.localRide = true;
  me.rideHalf = c._seatHalf; if (c._seat) { me.x = c._seat[0]; me.y = c._seat[1] - 0.92; me.z = c._seat[2]; } else { me.x = c.x; me.y = c.y + (c._h ?? 2) * 0.82; me.z = c.z; } me.move = 0;
  if ((me.rideSend = (me.rideSend ?? 0) - dt) <= 0) { me.rideSend = 0.08; act({ k: "ride", id: c.id, x: c.x, y: c.y, z: c.z, yaw: c.yaw, move: c.move }); }
}
function mount(c) {
  const S = DATA.SPECIES[c.sp];
  const ok = S.bareback || (c.inv && c.inv[S.saddle]);
  if (!ok) { say(`乗るには ${S.saddle ? itemName(S.saddle) : "サドル"} が要る (持って「使う」で付ける)`); return; }
  me.ride = c.id; me.yaw = c.yaw; closeInv();
}
function hurtMe(dmg, torpor) {
  if (me.dead) return;
  const cur = me.c.cur;
  // 防具: 防御力の合計で受けるダメージが減る (防御力 100 で半分。式は仮値)
  const arm = Object.values(me.c.eq || {}).reduce((a, id) => a + (DATA.ARMOR[id]?.armor ?? 0), 0);
  dmg *= 100 / (100 + arm);
  cur.health -= dmg; cur.torpor = Math.min(200, (cur.torpor ?? 0) + torpor);
  me.hurtFlash = 0.35;
  if (cur.health <= 0) die();
}
function die() {
  me.dead = true; me.ride = null;
  // 持ち物は死体バッグに残る
  const items = { ...me.c.inv };
  for (const id of Object.values(me.c.eq || {})) items[id] = (items[id] ?? 0) + 1;
  me.c.eq = {};
  me.c.inv = {}; me.c.hot = Array(10).fill(null);
  if (Object.keys(items).length) act({ k: "build", piece: "death_bag", x: me.x, y: me.y, z: me.z, rot: 0 }), pendingBag = items;
  for (const s of STAT()) if (s.active) me.c.cur[s.key] = statMax(s.key);
  me.c.cur.torpor = 0; me.c.cur.food = statMax("food") * 0.5; me.c.cur.water = statMax("water") * 0.5;
  closeInv();
  $("dead").classList.remove("hide");
  const L = $("spawnList"); L.innerHTML = "";
  const add = (t, fn) => { const b = document.createElement("button"); b.className = "mid"; b.textContent = t; b.onclick = () => { fn(); $("dead").classList.add("hide"); drawHot(); }; L.appendChild(b); };
  add("南の浜で復活", () => respawnAt(beachSpawn()));
  for (const id of me.c.beds || []) { const s = W.st.get(id); if (s) add(`${DATA.PIECES[s.piece]?.name ?? "寝床"} (${latlon(s.x, s.z).map((v) => v.toFixed(1)).join(", ")})`, () => respawnAt({ x: s.x + 1, z: s.z })); }
}
let pendingBag = null;

// ================= 毎フレーム =================
let nearNodes = [], nodeT = 0, sendT = 0, snapT = 0, statT = 0;
function loop(now) {
  if (!running) return;
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  // 視点
  me.yaw -= input.look[0] * 0.0045 * sens; me.pitch -= input.look[1] * 0.0045 * sens; input.look = [0, 0];
  me.pitch = Math.max(-1.5, Math.min(1.5, me.pitch));
  if (me.atkCd > 0) me.atkCd -= dt;
  if (me.swing > 0) me.swing = Math.max(0, me.swing - dt * 2.5);
  if (input.atk || mouseDown) doAttack();
  stepPlayer(dt);
  stepProj(dt);
  survival(dt);
  craftTick(dt);
  // 世界
  if (sim) {
    const hp = sim.pl.get("host");
    Object.assign(hp, { x: me.x, y: me.y, z: me.z, yaw: me.yaw, pitch: me.pitch, move: me.move, dead: me.dead, ride: me.ride, rideHalf: me.rideHalf, hold: held(), swing: me.swing, look: lookStr() });
    sim.tick(dt);
    if (pendingBag) { const bag = [...sim.st.values()].reverse().find((s) => s.piece === "death_bag" && s.owner === me.c.name && !Object.keys(s.inv || {}).length); if (bag) { bag.inv = pendingBag; pendingBag = null; } }
    W.time = sim.time;
    W.cr = [...sim.cr.values()].filter((c) => Math.abs(c.x - me.x) < 150 && Math.abs(c.z - me.z) < 150).map((c) => Object.assign(c, { hpMax: c.max.health, torMax: c.max.torpor, tame: c.ko ? Math.floor(c.aff / sim.affNeeded(c) * 100) : 0, hurt: c.hurtT > 0, foodMax: c.max.food, paintS: c.paint ? c.paint.join(",") : "" }));
    W.co = [...sim.corpses.values()];
    W.pl = [...sim.pl.values()].map((p) => ({ ...p, id: p.pid, me: p.pid === "host" }));
    if (net && (snapT -= dt) <= 0) { snapT = 0.1; for (const id of net.ids()) net.send(id, sim.snapFor(id)); }
  } else {
    // 受け取った位置へなめらかに
    const k = Math.min(1, dt * 10);
    for (const c of W.cr) {
      if (c.id === me.ride) continue;
      c.x += (c.tx - c.x) * k; c.y += (c.ty - c.y) * k; c.z += (c.tz - c.z) * k;
      let da = c.tyaw - c.yaw; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; c.yaw += da * k;
    }
    for (const p of W.pl) p.me = p.id === net?.me;
    if ((sendT -= dt) <= 0) { sendT = 0.1; if (pendingBag) { /* クライアントのバッグはホストで空のまま */ } net.send({ t: "p", x: me.x, y: me.y, z: me.z, yaw: me.yaw, pitch: me.pitch, move: me.move, dead: me.dead, ride: me.ride, hold: held(), swing: me.swing, look: lookStr() }); }
  }
  if (pendingBag && mode === "client") { const bag = [...W.st.values()].reverse().find((s) => s.piece === "death_bag" && s.owner === me.c.name); if (bag) { for (const [id, n] of Object.entries(pendingBag)) act({ k: "xfer", kind: "st", id: bag.id, item: id, dir: "in", n }); pendingBag = null; } }
  // 近くの資源
  if ((nodeT -= dt) <= 0) {
    nodeT = 0.5; nearNodes = [];
    const cx = Math.floor(me.x / 16), cz = Math.floor(me.z / 16), RR = 4;
    for (let dz = -RR; dz <= RR; dz++) for (let dx = -RR; dx <= RR; dx++) for (const n of chunkNodes(cx + dx, cz + dz)) nearNodes.push(n);
    for (const n of nearNodes) { const s = W.nodes.get(n.key); scene.nodeHidden.set(n.key, s?.t ? 1 : 0); }
  }
  computeGhost();
  tickVoices(W.cr, me, (sp) => { const c = W.cr.find((x) => x.sp === sp); return c?._h || DATA.PHYS[sp]?.h || 2; }, dt);   // 鳴き声
  draw(dt);
  if ((statT -= dt) <= 0) { statT = 0.15; drawHud(); }
  requestAnimationFrame(loop);
}
addEventListener("pointerdown", () => audioCtx(), { once: false });
function survival(dt) {
  const cur = me.c.cur, R = DATA.RATES;
  if (me.dead) return;
  cur.food = Math.max(0, cur.food - R.foodDrain * dt * 1.2);
  cur.water = Math.max(0, cur.water - R.waterDrain * dt * 1.2);
  if (cur.food <= 0 || cur.water <= 0) hurtMe(R.starveDamage * dt * 5, R.starveTorpor * dt);
  else if (cur.health < statMax("health")) { cur.health = Math.min(statMax("health"), cur.health + statMax("health") * R.healthRegenPct * dt); cur.food -= R.foodPerHealthRegen * dt * 0.2; }
  if (!(input.run || keys.has("ShiftLeft")) || !me.move) cur.stamina = Math.min(statMax("stamina"), cur.stamina + R.staminaRegen * dt);
  cur.torpor = Math.max(0, (cur.torpor ?? 0) - R.torporDecay * dt * 2);
  if (me.hurtFlash > 0) me.hurtFlash -= dt;
}

// ================= 描く =================
const ov = $("ov"), octx = ov.getContext("2d");
function skyAt(t) {
  const h = t / 60, day = Math.max(0, Math.min(1, (Math.sin((h - 6) / 24 * Math.PI * 2) + 0.25) * 1.6));
  const sky = [0.03 + 0.47 * day, 0.05 + 0.67 * day, 0.1 + 0.8 * day];
  return { sky, sun: 0.28 + 0.72 * day };
}
function draw(dt) {
  const [w, h] = gl.resize();
  // 先にキャラクター・生物の見本を描いて写しておく (あとで世界を描くと上書きされる)
  drawPortrait(dt); drawPaintPreview(dt); gl.g.viewport(0, 0, w, h);
  scene.updateChunks(me.x, me.z, [5, 7, 10][dist] ?? 7);
  const eye = camPos();
  const proj = M4.persp(1.15, w / h, 0.08, 600);
  const view = M4.view(eye, me.yaw, me.pitch);
  const vp = M4.mul(proj, view);
  const { sky, sun } = skyAt(W.time);
  const far = ([5, 7, 10][dist] ?? 7) * 16;
  gl.begin(vp, eye, sky, [far * 0.45, far * 0.95], sun, sky);
  const ang = ((W.time / 60 - 6) / 24) * Math.PI * 2, sunDir = [Math.cos(ang) * 0.5, Math.max(0.15, Math.sin(ang)), 0.6];
  const sl = Math.hypot(...sunDir);
  scene.lit.begin(vp, eye, sky, [far * 0.45, far * 0.95], sun, sky, sunDir.map((v) => v / sl), performance.now() / 1000);
  const pl = W.pl.map((p) => p.me ? { ...p, ...me, id: "me", name: me.c.name, third: me.third, hold: held(), me: true, look: lookStr() } : p);
  const meView = { ...me, id: "me", name: me.c.name, hold: held(), third: me.third, look: lookStr() };
  const st = [...W.st.values()].filter((s) => Math.abs(s.x - me.x) < far && Math.abs(s.z - me.z) < far);
  scene.drawWorld(view, meView, dt, { nodes: nearNodes, cr: W.cr, co: W.co, pl, st, ghost, proj });
  // 一人称の腕
  if (!me.third && !me.dead && !me.ride) drawFirstPersonArm(eye, dt);
  // 2D
  ov.width = ov.clientWidth; ov.height = ov.clientHeight;
  octx.clearRect(0, 0, ov.width, ov.height);
  if (me.hurtFlash > 0) { octx.fillStyle = `rgba(200,0,0,${me.hurtFlash})`; octx.fillRect(0, 0, ov.width, ov.height); }
  if (me.ko) { octx.fillStyle = "rgba(0,0,0,.75)"; octx.fillRect(0, 0, ov.width, ov.height); octx.fillStyle = "#fff"; octx.font = "bold 22px system-ui"; octx.textAlign = "center"; octx.fillText("気絶中…", ov.width / 2, ov.height / 2); }
  // 名札 (テイムした生物とプレイヤー)
  octx.font = "bold 12px system-ui"; octx.textAlign = "center";
  const label = (x, y, z, s, col) => {
    const p = projectPt(vp, x, y, z, ov.width, ov.height); if (!p) return;
    octx.fillStyle = "rgba(0,0,0,.5)"; const tw = octx.measureText(s).width + 8; octx.fillRect(p[0] - tw / 2, p[1] - 14, tw, 16);
    octx.fillStyle = col; octx.fillText(s, p[0], p[1]);
  };
  for (const c of W.cr) if (c.tamed && Math.hypot(c.x - me.x, c.z - me.z) < 30 && c.id !== me.ride) label(c.x, c.y + (c._h || 1) + 0.4, c.z, `${c.name || DATA.SPECIES[c.sp]?.name} Lv${c.lv}`, c.tamed === me.c.name ? "#8ff" : "#fc8");
  for (const p of W.pl) if (!p.me && !p.dead && Math.hypot(p.x - me.x, p.z - me.z) < 60) label(p.x, p.y + 2.1, p.z, p.name, "#fff");
}
function projectPt(vp, x, y, z, w, h) {
  const X = vp[0] * x + vp[4] * y + vp[8] * z + vp[12], Y = vp[1] * x + vp[5] * y + vp[9] * z + vp[13], Wc = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
  if (Wc <= 0.1) return null;
  return [(X / Wc * 0.5 + 0.5) * w, (1 - (Y / Wc * 0.5 + 0.5)) * h];
}
function drawFirstPersonArm(eye, dt) {
  // カメラの前に右腕と道具を出す (肩の位置から逆算)
  const g = gl.g; g.clear(g.DEPTH_BUFFER_BIT);
  const yaw = me.yaw, c = Math.cos(yaw), si = Math.sin(yaw);
  const fx = Math.sin(yaw) * Math.cos(me.pitch), fy = Math.sin(me.pitch), fz = Math.cos(yaw) * Math.cos(me.pitch);
  const rx = -c, rz = si, bob = Math.sin(performance.now() / 160) * 0.025 * me.move;
  const sx = eye[0] + fx * 0.32 + rx * 0.46, sy = eye[1] + fy * 0.32 - 0.62 + bob, sz = eye[2] + fz * 0.32 + rz * 0.46;
  const ox = -0.2, oy = 1.44;
  const bx = sx - ox * c, by = sy - oy, bz = sz + ox * si;
  scene.drawHuman({ id: "fp", name: me.c.name, look: lookStr(), x: bx, y: by, z: bz, yaw, pitch: 0, move: 0, hold: held(), swing: me.swing, fpArm: -me.pitch * 180 / Math.PI }, dt, true);
}

// ================= HUD =================
// 能力のアイコン (本家の右下のアイコンと同じ並び。下から色が満ちる)
const SVG = {
  health: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
  stamina: '<path d="M13.5 2 4 14h7l-1.5 8L20 9.5h-7z"/>',
  oxygen: '<circle cx="8" cy="15" r="5"/><circle cx="16.5" cy="7" r="3.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
  food: '<path d="M14.5 2.5a6.5 6.5 0 0 1 5 10.6c-1.4 1.5-3.4 2-5.3 1.6l-3.3 3.3.6 1.9-2.6 2.6-1.4-3.4-3.4-1.4 2.6-2.6 1.9.6 3.3-3.3c-.4-1.9.1-3.9 1.6-5.3a6.5 6.5 0 0 1 1-4.6z"/>',
  water: '<path d="M12 2C8.5 7.5 5 11 5 15a7 7 0 0 0 14 0c0-4-3.5-7.5-7-13z"/>',
  weight: '<path fill-rule="evenodd" d="M7 9.5a5 5 0 1 1 10 0h-2a3 3 0 1 0-6 0zM5 10.5h14l2 10.5H3z"/>',
  torpor: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm0 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z"/>',
  melee: '<path d="M5 9h10a3 3 0 0 1 3 3v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM6 4h3v4H6zm4-1h3v5h-3zm4 1h3v4h-3z"/>',
  speed: '<path d="M8 3h5l-1 8 6 2 2 4v3H4v-4l3-1z"/>',
  fortitude: '<path d="M12 2 20 5v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z"/>',
  crafting: '<path d="M14 3l7 7-3 3-2-2-8 8-3-3 8-8-2-2z"/>',
};
const STAT_COL = { health: "#e5483f", stamina: "#f0c43c", oxygen: "#7fd8f7", food: "#e08a3a", water: "#3aa9ec", weight: "#cfd99a", torpor: "#a46be6", melee: "#e5483f", speed: "#8fe08a", fortitude: "#c9c9c9", crafting: "#e8b96a" };
const svgIcon = (k, col, cls = "") => `<svg viewBox="0 0 24 24" class="${cls}" fill="${col}">${SVG[k] ?? ""}</svg>`;
const ICON_STAT = [["health", "体力"], ["stamina", "スタミナ"], ["oxygen", "酸素"], ["food", "食料"], ["water", "水分"]];
function statIcon(k, name, v, mx, low) {
  const p = Math.max(0, Math.min(100, v / mx * 100));
  return `<div class="stat${low ? " low" : ""}${p < 99.5 ? " show" : ""}"><span>${name} ${Math.floor(v)} / ${Math.round(mx)}</span><div class="sic">${svgIcon(k, STAT_COL[k], "bg")}<div class="fg" style="position:absolute;inset:0;--e:${100 - p}%">${svgIcon(k, STAT_COL[k])}</div></div></div>`;
}
function drawHud() {
  const cur = me.c.cur;
  let s = "";
  for (const [k, n] of ICON_STAT) {
    if (k === "oxygen" && cur.oxygen >= statMax("oxygen") - 0.5) continue;
    const mx = statMax(k), v = Math.max(0, cur[k] ?? 0);
    s += statIcon(k, n, v, mx, v / mx < 0.2);
  }
  const wt = invWeight(), wm = statMax("weight");
  s += statIcon("weight", "重量", wt, wm, wt > wm);
  if ((cur.torpor ?? 0) > 1) s += statIcon("torpor", "気絶値", cur.torpor, 200, false);
  $("stats").innerHTML = s;
  const L = DATA.LEVEL_XP, lv = me.c.lv, a = L[lv] ?? 0, b = L[lv + 1] ?? a + 1;
  $("xpbar").querySelector("i").style.width = Math.min(100, (me.c.xp - a) / (b - a) * 100) + "%";
  $("xpbar").querySelector("span").textContent = `レベル ${lv}${me.c.freePts ? `  ・  能力値ポイント +${me.c.freePts}` : ""}`;
  const [lat, lon] = latlon(me.x, me.z);
  const hh = Math.floor(W.time / 60), mm = Math.floor(W.time % 60);
  $("info").textContent = `${BIOME_JA[biomeAt(me.x, me.z)] ?? ""}  ${lat.toFixed(1)}, ${lon.toFixed(1)}  ・  ${hh}:${String(mm).padStart(2, "0")}`;
  // 狙っている物
  const tg = me.dead ? null : pickTarget(6);
  const T = $("target"); let hint = "";
  if (tg?.kind === "cr") {
    const c = tg.obj, S = DATA.SPECIES[c.sp];
    let h = `<h4>${c.name ? c.name + " - " : ""}${S.name} - Lv ${c.lv}</h4>`;
    if (c.tamed) h += `<div style="color:#9fe6ff">${c.tamed === me.c.name ? "あなたの生物" : c.tamed + " の生物"}</div>`;
    h += `<div class="bar"><i style="width:${c.hp / c.hpMax * 100}%;background:#e5483f"></i></div>`;
    if (!c.tamed) h += `<div class="bar"><i style="width:${c.torpor / c.torMax * 100}%;background:#a46be6"></i></div>`;
    if (c.ko) h += `<div>気絶中 ・ テイム ${c.tame}%</div><div class="bar"><i style="width:${c.tame}%;background:#5ad06a"></i></div>`;
    T.innerHTML = h; T.classList.remove("hide");
    hint = LOADS[held()] && c.tamed === me.c.name ? "攻撃: 色を塗る" : c.tamed === me.c.name ? "E: 命令・インベントリ" : c.ko ? "E: 餌を入れる" : S.tame?.method === "passive" ? "E: 餌をあげる" : "";
  } else if (tg?.kind === "node") { T.classList.add("hide"); hint = { "ark:bush": "茂み", "ark:rock": "岩", "ark:stone_pickup": "小石", "ark:metal_rock": "金属の岩", "ark:crystal": "水晶", "ark:obsidian_rock": "黒曜石" }[tg.obj.id] ?? (tg.obj.id.includes("tree") ? "木" : ""); }
  else if (tg?.kind === "co") { T.classList.add("hide"); hint = `${DATA.SPECIES[tg.obj.sp]?.name ?? ""}の死体 (殴ると肉と皮)`; }
  else if (tg?.kind === "st") { T.classList.add("hide"); const P = DATA.PIECES[tg.obj.piece]; hint = `${P?.name ?? "死体バッグ"} ・ E: 使う${LOADS[held()] && hasCanvas(tg.obj) ? " ・ 攻撃: 落書き" : ""}`; }
  else { T.classList.add("hide"); if (ghost) hint = ghost.ok ? "攻撃: 置く ・ R: 向き" : "ここには置けない"; else if (me.ride) hint = DATA.SPECIES[W.cr.find((x) => x.id === me.ride)?.sp]?.biped ? "E/F: 降りる ・ X: 二足/四足 ・ 攻撃: かむ・爪" : "E/F: 降りる ・ 攻撃: かむ"; else if (LOADS[held()]) { const L2 = me.c.loads?.[held()]; hint = L2 ? `${itemName(L2.dye)} あと ${L2.n} 回 ・ 攻撃: 建築を塗る` : "染料をつけていない (攻撃で色を落とす)"; } }
  $("hint").textContent = hint;
  $("cross").classList.toggle("on", !!tg);
  const q = me.queue[0];
  $("craftq").textContent = q ? `製作中: ${itemName(q.item)} ×${me.queue.length} (${Math.ceil(q.left)}秒)` : "";
}
function drawHot() {
  const H = $("hot"); H.innerHTML = "";
  me.c.hot.forEach((id, i) => {
    const d = document.createElement("div"); d.className = "slot" + (i === me.c.sel ? " on" : "");
    d.innerHTML = `<span class="k">${(i + 1) % 10}</span>` + (id ? `<div class="ic" style="${iconStyle(id)}"></div><span class="n">${me.c.inv[id] ?? 0}</span>` : "");
    const L = id && me.c.loads?.[id]; if (L) { d.classList.add("ld"); d.style.setProperty("--ld", DYES[L.dye]); }
    if (id && !has(id)) { d.style.opacity = 0.4; }
    d.onpointerdown = (e) => { e.stopPropagation(); me.c.sel = i; drawHot(); };
    H.appendChild(d);
  });
}
let msgT = 0;
function say(s) { const d = document.createElement("div"); d.textContent = s; $("msgs").appendChild(d); setTimeout(() => d.remove(), 6000); while ($("msgs").children.length > 6) $("msgs").firstChild.remove(); }
function pop(s) { if (performance.now() - msgT < 120) return; msgT = performance.now(); say(s); }

// ================= 装備 =================
const EQ_SLOTS = [["head", "頭"], ["torso", "胴"], ["hands", "手"], ["shield", "盾"], ["legs", "脚"], ["feet", "足"]];
function eqSlotOf(id) {
  const k = id?.replace("ark:", "") ?? "";
  if (/shield/.test(k)) return "shield";
  if (!DATA.ARMOR[id] && !/goggles|mask|tank|flippers|helmet/.test(k)) return null;
  if (/hat|helmet|mask|goggles/.test(k)) return "head";
  if (/shirt|chestpiece|tank/.test(k)) return "torso";
  if (/gloves|gauntlets/.test(k)) return "hands";
  if (/pants|leggings/.test(k)) return "legs";
  if (/boots|flippers/.test(k)) return "feet";
  return null;
}
function equip(id) {
  const sl = eqSlotOf(id); if (!sl || !has(id)) return;
  me.c.eq ??= {};
  const old = me.c.eq[sl];
  addItem(id, -1); me.c.eq[sl] = id;
  if (old) addItem(old, 1);
  pop(`${itemName(id)}を装備した`);
}
function unequip(sl) { const id = me.c.eq?.[sl]; if (!id) return; delete me.c.eq[sl]; addItem(id, 1); }
// 見た目の文字 (ほかの人に送る)
function lookStr() { return Object.entries(me?.c?.eq || {}).map(([k, v]) => k + ":" + v.replace("ark:", "")).join(","); }

// ================= インベントリ画面 =================
const ui = { open: false, tab: "inv", left: "inv", sort: 0, cont: null, station: null, q: "" };
function openInv(tab = "inv") { document.body.classList.add("invopen"); ui.open = true; ui.tab = tab; if (ui.station) ui.left = "craft"; $("inv").classList.remove("hide"); document.exitPointerLock?.(); drawInv(); }
function closeInv() { document.body.classList.remove("invopen"); ui.open = false; ui.cont = null; ui.station = null; $("inv").classList.add("hide"); $("pop").classList.add("hide"); $("tip").classList.add("hide"); drawHot(); }
function openContainer(kind, obj) { ui.cont = { kind, id: obj.id, inv: { ...(obj.inv || {}) }, obj }; openInv("inv"); }
function openCreatureMenu(c) { ui.cont = { kind: "cr", id: c.id, inv: { ...(c.inv || {}) }, obj: c, menu: true }; openInv("inv"); }
document.querySelectorAll(".tabs button[data-tab]").forEach((b) => b.onclick = () => { ui.tab = b.dataset.tab; drawInv(); });
$("invClose").onclick = closeInv;
$("srch").oninput = (e) => { ui.q = e.target.value.trim(); drawInv(); };
document.querySelectorAll(".ph2 .lt").forEach((b) => b.onclick = () => { ui.left = b.dataset.left; drawInv(); });
$("tSort").onclick = () => { ui.sort = (ui.sort + 1) % 2; drawInv(); };
$("tAll").onclick = () => { if (!ui.cont) return; for (const [id, n] of Object.entries(me.c.inv)) if (!me.c.hot.includes(id)) xfer(id, n); drawInv(); };
function slotHtml(id, n) { return `<div class="ic" style="${iconStyle(id)}"></div><span class="n">${n}</span>`; }
// 説明 (マウスを乗せた時)
function showTip(e, html) { const t = $("tip"); t.innerHTML = html; t.classList.remove("hide"); const r = e.currentTarget.getBoundingClientRect(); t.style.left = Math.min(innerWidth - 270, r.right + 6) + "px"; t.style.top = Math.min(innerHeight - t.offsetHeight - 6, r.top) + "px"; }
const hideTip = () => $("tip").classList.add("hide");
function itemTip(id, n) {
  const A = DATA.ARMOR[id];
  let h = `<h5>${itemName(id)}</h5><div class="d">重さ ${itemWeight(id)}${n ? ` ・ 合計 ${(itemWeight(id) * n).toFixed(1)}` : ""}</div>`;
  if (A) h += `<div class="r"><span>防御力</span><b>${A.armor}</b></div><div class="r"><span>防寒 / 防暑</span><b>${A.cold} / ${A.heat}</b></div>`;
  const L = me.c.loads?.[id]; if (L) h += `<div class="r"><span>${itemName(L.dye)}</span><b>あと ${L.n} 回</b></div>`;
  if (WATER_CAP[id]) for (const v of (me.c.wl?.[id] || [])) h += `<div class="r"><span>水</span><b>${Math.floor(v)} / ${WATER_CAP[id]}</b></div>`;
  return h;
}
function recipeTip(e) {
  let h = `<h5>${e.name}</h5><div class="d">${e.station ? (DATA.STATION_NAME?.[e.station] ?? "") + "で作る ・ " : ""}${e.time ?? 5}秒</div>`;
  for (const [id, n] of Object.entries(e.recipe)) { const v = me.c.inv[id] ?? 0; h += `<div class="r ${v >= n ? "ok" : "ng"}"><span>${itemName(id)}</span><b>${v} / ${n}</b></div>`; }
  return h;
}
function bindSlot(d, tip, click) { d.onpointerenter = (e) => { if (!isTouch) showTip(e, tip()); }; d.onpointerleave = hideTip; d.onclick = (e) => { hideTip(); click?.(e); }; }
function nearStation(st) {
  for (const s of W.st.values()) {
    if (Math.hypot(s.x - me.x, s.z - me.z) > 5) continue;
    if (st === "mortar" && s.piece === "mortar_pestle") return true;
    if (DATA.PIECES[s.piece]?.st === st) return true;
  }
  return false;
}
function fillEmpty(G, n) { for (let i = 0; i < n; i++) { const d = document.createElement("div"); d.className = "slot empty"; G.appendChild(d); } }
function drawInv() {
  document.querySelectorAll(".tabs button[data-tab]").forEach((b) => b.classList.toggle("on", b.dataset.tab === ui.tab && !b.classList.contains("lvb")));
  const eng = ui.tab === "eng";
  $("cols").classList.toggle("hide", eng); $("pEng").classList.toggle("hide", !eng);
  const L = DATA.LEVEL_XP, lv = me.c.lv, nx = L[lv + 1] ?? (L[lv] ?? 0) + 1;
  $("tabLv").textContent = lv;
  if (eng) return drawEngrams($("pEng"));
  // 左: インベントリ / 作製
  document.querySelectorAll(".ph2 .lt").forEach((b) => b.classList.toggle("on", b.dataset.left === ui.left));
  const G = $("gInv"); G.innerHTML = "";
  if (ui.left === "craft") drawCraftGrid(G);
  else {
    const items = Object.entries(me.c.inv).filter(([id]) => !ui.q || itemName(id).includes(ui.q));
    if (ui.sort) items.sort((x, y) => itemWeight(y[0]) * y[1] - itemWeight(x[0]) * x[1]); else items.sort((x, y) => itemName(x[0]).localeCompare(itemName(y[0]), "ja"));
    for (const [id, n] of items) {
      const d = document.createElement("div"); d.className = "slot"; d.innerHTML = `<div class="ic" style="${iconStyle(id)}"></div><span class="n">x${n}</span><span class="w">${(itemWeight(id) * n).toFixed(1)}</span>`;
      const Ld = me.c.loads?.[id]; if (Ld) { d.classList.add("ld"); d.style.setProperty("--ld", DYES[Ld.dye]); }
      bindSlot(d, () => itemTip(id, n), (e) => itemMenu(id, e));
      G.appendChild(d);
    }
    const cols = Math.max(1, Math.floor((G.clientWidth || 300) / 52));
    fillEmpty(G, Math.max(cols * 7, Math.ceil((items.length + cols) / cols) * cols) - items.length);
  }
  const wt = invWeight(), wm = statMax("weight");
  $("wt").textContent = `${wt.toFixed(1)} / ${Math.round(wm)}`;
  $("wbar").firstElementChild.style.width = Math.min(100, wt / wm * 100) + "%"; $("wbar").classList.toggle("over", wt > wm);
  $("slotsN").textContent = `${Object.keys(me.c.inv).length} / 300`;
  // まん中: 装備と自分の情報 (本家: 左右に防具の欄、まん中に名前・レベル・時間・断熱・防御)
  $("cName").textContent = "YOU";
  for (const side of ["eqL", "eqR"]) {
    const E = $(side); E.innerHTML = "";
    for (const [sl, nm] of EQ_SLOTS.slice(side === "eqL" ? 0 : 3, side === "eqL" ? 3 : 6)) {
      const id = me.c.eq?.[sl], d = document.createElement("div"); d.className = "slot";
      d.innerHTML = id ? `<span class="ar">${(DATA.ARMOR[id]?.armor ?? 0).toFixed(1)}</span><div class="ic" style="${iconStyle(id)}"></div>` : `<span class="lb">${nm}</span>`;
      bindSlot(d, () => (id ? itemTip(id) : `<h5>${nm}</h5><div class="d">防具をえらんで「装備する」</div>`), () => { if (id) { unequip(sl); drawInv(); } });
      E.appendChild(d);
    }
  }
  const eqs = Object.values(me.c.eq || {}), sum = (k) => eqs.reduce((a, id) => a + (DATA.ARMOR[id]?.[k] ?? 0), 0);
  const hh = Math.floor(W.time / 60), mm = Math.floor(W.time % 60);
  $("cInfo").innerHTML = `<b>${me.c.name}</b><div>レベル: ${lv}</div><div>${BIOME_JA[biomeAt(me.x, me.z)] ?? ""}</div><div>時間: ${hh}:${String(mm).padStart(2, "0")}</div><div>断熱力: ${sum("cold").toFixed(1)} / ${sum("heat").toFixed(1)}</div><div>防御: ${sum("armor").toFixed(0)}</div>`;
  $("cExp").textContent = `EXP: ${Math.floor(me.c.xp)} / ${nx}${me.c.ep ? `  ・  エングラムポイント ${me.c.ep}` : ""}`;
  drawStats($("statList"));
  // 右: 自分の姿 か 相手の持ち物
  const P = $("pRight"), R = $("pRemote");
  P.classList.toggle("remote", !!ui.cont);
  if (ui.cont) drawCont(R); else R.innerHTML = "";
}
function drawCraftGrid(G) {
  const st = ui.station;
  const list = engramList().filter((e) => learned(e) && (st ? e.station === st : !e.station || nearStation(e.station)) && (!ui.q || e.name.includes(ui.q)));
  for (const e of list) {
    const can = Object.entries(e.recipe).every(([id, n]) => has(id, n));
    const d = document.createElement("div"); d.className = "slot" + (can ? "" : " dis"); d.innerHTML = `<div class="ic" style="${iconStyle(e.item)}"></div>${(e.count ?? 1) > 1 ? `<span class="n">x${e.count}</span>` : ""}`;
    bindSlot(d, () => recipeTip(e), (ev) => craftMenu(e, ev));
    G.appendChild(d);
  }
  const cols = Math.max(1, Math.floor((G.clientWidth || 300) / 52));
  fillEmpty(G, Math.max(0, cols * 7 - list.length));
}
function itemMenu(id, e) {
  const pp = $("pop"); pp.innerHTML = `<div class="tt">${itemName(id)} ×${me.c.inv[id]} (重さ ${itemWeight(id)})</div>`;
  const btn = (t, fn) => { const b = document.createElement("button"); b.textContent = t; b.onclick = () => { fn(); pp.classList.add("hide"); drawInv(); }; pp.appendChild(b); };
  if (ui.cont) { btn("1つ移す", () => xfer(id, 1)); btn("全部移す", () => xfer(id, me.c.inv[id])); }
  if (eqSlotOf(id)) btn("装備する", () => equip(id));
  if (isFood(id)) btn("食べる・使う", () => eat(id));
  if (WATER_CAP[id]) btn("使う (水を入れる・飲む)", () => useWater(id));
  if (DYES[id]) for (const tool of Object.keys(LOADS)) if (has(tool)) btn(`${itemName(tool)}につける`, () => loadDye(tool, id));
  btn("ホットバーに入れる", () => { const i = me.c.hot.indexOf(id); if (i < 0) { const j = me.c.hot.indexOf(null); me.c.hot[j >= 0 ? j : me.c.sel] = id; } });
  if (me.c.hot.includes(id)) btn("ホットバーから外す", () => { me.c.hot[me.c.hot.indexOf(id)] = null; });
  btn("落とす (1つ)", () => addItem(id, -1));
  const r = e.currentTarget.getBoundingClientRect();
  pp.style.left = Math.min(innerWidth - 170, r.left) + "px"; pp.style.top = Math.min(innerHeight - 260, r.bottom + 4) + "px";
  pp.classList.remove("hide");
}
function xfer(id, n) {
  if (!has(id, n) || n <= 0) return;
  let lv; if (WATER_CAP[id]) { const L = me.c.wl[id] || []; L.sort((a, b) => a - b); lv = L.slice(0, n); me.c.wl[id] = L.slice(n); inv0(id, -n); } else addItem(id, -n);
  act({ k: "xfer", kind: ui.cont.kind, id: ui.cont.id, item: id, dir: "in", n, lv });
  ui.cont.inv[id] = (ui.cont.inv[id] ?? 0) + n;
}
function drawCont(P) {
  const c = ui.cont, obj = c.kind === "st" ? W.st.get(c.id) : W.cr.find((x) => x.id === c.id);
  if (!obj) { closeInv(); return; }
  const k = c.kind === "st" ? pieceKind(obj.piece) : "";
  const name = c.kind === "st" ? (DATA.PIECES[obj.piece]?.name ?? "死体バッグ") : `${obj.name || DATA.SPECIES[obj.sp].name} - Lv ${obj.lv}`;
  let h = `<div class="ph"><b>${name}</b><button class="mid alt" id="cAll" style="padding:4px 10px;font-size:12px">全部取る</button></div>`;
  if (c.kind === "cr") {
    const S = DATA.SPECIES[obj.sp];
    if (obj.ko) h += `<div class="note">気絶中 ・ テイム ${obj.tame ?? 0}% ・ 好きな餌: ${(S.tameDiet || S.diet).slice(0, 4).map(itemName).join("、")}</div><div class="bar"><i style="width:${obj.tame ?? 0}%;background:#5ad06a"></i></div><div class="bar"><i style="width:${obj.torpor / obj.torMax * 100}%;background:#a46be6"></i></div>`;
    else if (obj.tamed === me.c.name) {
      h += `<div class="srow"><span>体力</span><b>${Math.round(obj.hp)} / ${obj.hpMax}</b></div><div class="srow"><span>食料</span><b>${obj.food ?? "?"} / ${obj.foodMax ?? "?"}</b></div><div class="rbtn">`;
      for (const [o, t] of [["follow", "ついてこい"], ["stay", "待て"], ["wander", "放浪"]]) h += `<button data-ord="${o}" style="${obj.order === o ? "border-color:#7fd8f7" : ""}">${t}</button>`;
      h += `<button id="cRide">乗る</button><button id="cName">名前</button><button id="cPaint">色を塗る</button><button id="cFree">逃がす</button></div>`;
    }
  }
  if (k === "campfire" || k === "pot") h += `<div class="rbtn"><button id="cFire">${obj.lit ? "火を消す" : "火をつける"}</button></div><div class="note small">${k === "pot" ? "燃料: わら・木・発火粉。水が25%以上入った皮袋・水瓶・水筒と材料を入れると60秒で料理・キブル・染料ができる (水を25%使う)" : "燃料: 木・わら。生肉を入れると焼ける"}</div>`;
  if (c.kind === "st" && obj.owner === me.c.name) h += `<div class="rbtn"><button id="cDemo">解体する</button>${hasCanvas(obj) ? `<button id="cDraw">落書きする</button>` : ""}</div>`;
  h += `<div class="grid" id="gCont"></div>`;
  P.innerHTML = h;
  const G = $("gCont"), inv = obj.inv || c.inv || {};
  for (const [id, n] of Object.entries(inv)) {
    const d = document.createElement("div"); d.className = "slot"; d.innerHTML = slotHtml(id, n);
    bindSlot(d, () => itemTip(id, n), () => act({ k: "xfer", kind: c.kind, id: c.id, item: id, dir: "out", n }));
    G.appendChild(d);
  }
  fillEmpty(G, Math.max(0, 24 - Object.keys(inv).length));
  $("cAll").onclick = () => { for (const [id, n] of Object.entries(inv)) act({ k: "xfer", kind: c.kind, id: c.id, item: id, dir: "out", n }); };
  P.querySelectorAll("[data-ord]").forEach((b) => b.onclick = () => { act({ k: "order", id: c.id, order: b.dataset.ord }); obj.order = b.dataset.ord; drawInv(); });
  if ($("cRide")) $("cRide").onclick = () => mount(obj);
  if ($("cName")) $("cName").onclick = () => { const n = prompt("名前", obj.name || ""); if (n != null) { act({ k: "order", id: c.id, name: n }); obj.name = n; drawInv(); } };
  if ($("cPaint")) $("cPaint").onclick = () => { closeInv(); openCrPaint(obj); };
  if ($("cFree")) $("cFree").onclick = () => { if (confirm("本当に逃がす？")) { act({ k: "order", id: c.id, release: true }); closeInv(); } };
  if ($("cFire")) $("cFire").onclick = () => { act({ k: "fire", id: c.id }); setTimeout(drawInv, 150); };
  if ($("cDraw")) $("cDraw").onclick = () => { closeInv(); openGraffiti(obj); };
  if ($("cDemo")) $("cDemo").onclick = () => { act({ k: "demolish", id: c.id }); const k2 = obj.piece; if (DATA.PIECES[k2]) addItem("ark:" + k2, 1); closeInv(); };
}
function learned(e) { return e.level <= 1 && !e.ep ? true : me.c.eng.includes(e.id); }
function engramList() { return DATA.ENGRAMS.filter((e) => !e.tek && e.station !== "tek_replicator" && e.station !== "obelisk" && e.level <= 100); }
function drawCraft(P) {
  const st = ui.station;
  P.innerHTML = `<div class="ph"><b>${st ? DATA.STATION_NAME?.[st] ?? "作業台" : "クラフト"}</b></div><div class="grid" id="gCraft"></div><div class="note small" style="margin-top:4px">${st ? "" : "作業台・すり鉢などの物は、近くで「使う」と作れる"}</div>`;
  const G = $("gCraft");
  const list = engramList().filter((e) => learned(e) && (st ? e.station === st : !e.station || (e.station && nearStation(e.station))) && (!ui.q || e.name.includes(ui.q)));
  for (const e of list) {
    const can = Object.entries(e.recipe).every(([id, n]) => has(id, n));
    const d = document.createElement("div"); d.className = "slot" + (can ? "" : " dis"); d.innerHTML = `<div class="ic" style="${iconStyle(e.item)}"></div>${(e.count ?? 1) > 1 ? `<span class="n">${e.count}</span>` : ""}`;
    bindSlot(d, () => recipeTip(e), (ev) => craftMenu(e, ev));
    G.appendChild(d);
  }
  fillEmpty(G, Math.max(0, 24 - list.length));
}
function craftMenu(e, ev) {
  const pp = $("pop"); pp.innerHTML = recipeTip(e).replace("<h5>", '<div class="tt"><b>').replace("</h5>", "</b></div>");
  const btn = (t, n) => { const b = document.createElement("button"); b.textContent = t; b.onclick = () => { for (let i = 0; i < n; i++) if (!craft(e, i > 0)) break; pp.classList.add("hide"); drawInv(); }; pp.appendChild(b); };
  btn("作る", 1); btn("5個作る", 5);
  const r = ev.currentTarget.getBoundingClientRect();
  pp.style.left = Math.min(innerWidth - 180, r.left) + "px"; pp.style.top = Math.min(innerHeight - 300, r.bottom + 4) + "px";
  pp.classList.remove("hide");
}
function craft(e, quiet) {
  if (!Object.entries(e.recipe).every(([id, n]) => has(id, n))) { if (!quiet) say("素材が足りない"); return false; }
  if (me.queue.length >= 10) return false;
  for (const [id, n] of Object.entries(e.recipe)) addItem(id, -n);
  me.queue.push({ item: e.item, n: e.count ?? 1, left: (e.time ?? 5) / (1 + 0.1 * (me.c.pts.crafting ?? 0)), xp: e.xp ?? 1 });
  return true;
}
function craftTick(dt) {
  const q = me.queue[0]; if (!q) return;
  q.left -= dt;
  if (q.left <= 0) { me.queue.shift(); addItem(q.item, q.n); gainXp(q.xp * 2); pop(`${itemName(q.item)}ができた`); }
}
function drawEngrams(P) {
  P.innerHTML = `<div class="ph"><b>エングラム</b><span>エングラムポイント ${me.c.ep}</span></div><div id="engBody" style="overflow:auto;flex:1"></div>`;
  const box = $("engBody"); const byLv = new Map();
  for (const e of engramList()) { if (!byLv.has(e.level)) byLv.set(e.level, []); byLv.get(e.level).push(e); }
  for (const lv of [...byLv.keys()].sort((x, y) => x - y)) {
    const t = document.createElement("div"); t.className = "elv"; t.textContent = `レベル ${lv}`; box.appendChild(t);
    const g = document.createElement("div"); g.className = "egrid"; box.appendChild(g);
    for (const e of byLv.get(lv)) {
      const got = learned(e), lvOk = me.c.lv >= e.level;
      const d = document.createElement("div"); d.className = "slot" + (got ? " learn" : lvOk ? "" : " lock");
      d.innerHTML = `<div class="ic" style="${iconStyle(e.item)}"></div>${got ? "" : `<span class="ep">${e.ep}</span>`}`;
      bindSlot(d, () => `<h5>${e.name}</h5><div class="d">レベル ${e.level} ・ ${e.ep} EP${e.prereq ? " ・ 前に: " + (DATA.ENGRAMS.find((x) => x.id === e.prereq)?.name ?? "") : ""}</div>` + recipeTip(e).replace(/<h5>.*?<\/h5>/, ""), (ev) => engramMenu(e, ev));
      g.appendChild(d);
    }
  }
}
function engramMenu(e, ev) {
  const got = learned(e), lvOk = me.c.lv >= e.level, pre = !e.prereq || me.c.eng.includes(e.prereq) || DATA.ENGRAMS.find((x) => x.id === e.prereq && learned(x));
  const pp = $("pop"); pp.innerHTML = `<div class="tt"><b>${e.name}</b> ・ レベル ${e.level} ・ ${e.ep} EP</div>`;
  const b = document.createElement("button");
  b.textContent = got ? "覚えている" : "覚える";
  b.onclick = () => { pp.classList.add("hide"); if (got) return; if (!lvOk) return say("レベルが足りない"); if (!pre) return say("先に前のエングラムを覚える"); if (me.c.ep < e.ep) return say("エングラムポイントが足りない"); me.c.ep -= e.ep; me.c.eng.push(e.id); drawInv(); };
  pp.appendChild(b);
  const r = ev.currentTarget.getBoundingClientRect();
  pp.style.left = Math.min(innerWidth - 180, r.left) + "px"; pp.style.top = Math.min(innerHeight - 120, r.bottom + 4) + "px";
  pp.classList.remove("hide");
}
function drawStats(P) {
  let h = "";
  const pts = me.c.freePts ?? 0;
  for (const s of STAT()) {
    const cur = me.c.cur[s.key], mx = statMax(s.key);
    let v, f = 1;
    if (s.pct) v = `${(s.base + s.inc * (me.c.pts[s.key] ?? 0)).toFixed(1)} %`;
    else if (s.key === "weight") { const w = invWeight(); v = `${w.toFixed(1)} / ${mx.toFixed(1)}`; f = w / mx; }
    else if (cur != null && s.active) { v = `${cur.toFixed(1)} / ${mx.toFixed(1)}`; f = cur / mx; }
    else v = mx.toFixed(1);
    h += `<div class="srow"><i class="fill" style="width:${Math.max(0, Math.min(1, f)) * 100}%"></i>${svgIcon(s.key, "#fff")}<span>${s.name}</span><b>${v}</b><button data-k="${s.key}" class="${pts > 0 ? "" : "dis"}">+</button></div>`;
  }
  const tor = me.c.cur.torpor ?? 0;
  h += `<div class="srow"><i class="fill" style="width:${tor / 2}%"></i>${svgIcon("torpor", "#fff")}<span>気絶値</span><b>${tor.toFixed(1)} / 200.0</b><button class="dis" style="visibility:hidden">+</button></div>`;
  P.innerHTML = h;
  P.querySelectorAll("button[data-k]").forEach((b) => b.onclick = () => { if (!(me.c.freePts > 0)) return; me.c.freePts--; me.c.pts[b.dataset.k] = (me.c.pts[b.dataset.k] ?? 0) + 1; const k = b.dataset.k; if (me.c.cur[k] != null) me.c.cur[k] += STAT().find((x) => x.key === k).inc; drawInv(); });
}

// ================= キャラクターの絵 (インベントリのまん中) =================
let portraitYaw = 0, pCtx = null;
{ const pc = document.createElement("canvas"); pc.style.cssText = "position:absolute;inset:0;width:100%;height:100%"; $("portrait").appendChild(pc); pCtx = pc.getContext("2d");
  let drag = null; pc.addEventListener("pointerdown", (e) => { drag = e.clientX; pc.setPointerCapture(e.pointerId); }); pc.addEventListener("pointermove", (e) => { if (drag != null) { portraitYaw += (e.clientX - drag) * 0.012; drag = e.clientX; } }); pc.addEventListener("pointerup", () => { drag = null; }); }
function drawPortrait(dt) {
  const el = $("portrait"); if (!ui.open || ui.tab !== "inv" || !el.offsetWidth) return;
  const cv2 = pCtx.canvas, r = el.getBoundingClientRect(), d = gl.cv.width / gl.cv.clientWidth;
  const w = Math.max(2, Math.floor(r.width * d)), h = Math.max(2, Math.floor(r.height * d));
  if (cv2.width !== w || cv2.height !== h) { cv2.width = w; cv2.height = h; }
  const g = gl.g; g.viewport(0, 0, w, h); g.enable(g.SCISSOR_TEST); g.scissor(0, 0, w, h);
  g.clearColor(0, 1, 0, 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.disable(g.SCISSOR_TEST);
  const Y = -2000, eye = [0, Y + 0.98, 3.3];
  const vp = M4.mul(M4.persp(0.66, w / h, 0.1, 50), M4.view(eye, Math.PI, -0.02));
  scene.lit.begin(vp, eye, [0, 1, 0], [1e4, 2e4], 1, [0.6, 0.7, 0.8], [0.4, 0.7, 0.6], performance.now() / 1000);
  scene.drawHuman({ id: "portrait", name: me.c.name, look: lookStr(), x: 0, y: Y, z: 0, yaw: portraitYaw, pitch: 0, move: 0, hold: held(), swing: 0 }, dt);
  pCtx.clearRect(0, 0, w, h); pCtx.drawImage(gl.cv, 0, gl.cv.height - h, w, h, 0, 0, w, h);
  // 背景の緑を抜いて、板の模様が見えるようにする
  const D = pCtx.getImageData(0, 0, w, h), q = D.data;
  for (let i = 0; i < q.length; i += 4) if (q[i + 1] > 250 && q[i] < 5 && q[i + 2] < 5) q[i + 3] = 0;
  pCtx.putImageData(D, 0, 0);
}

// 生物の色を塗る画面の見本 (塗った色でくるくる回る)
let prevCtx = null, prevYaw = 0;
function drawPaintPreview(dt) {
  if (PT.mode !== "cr") return;
  const A = $("pArea"); if (!prevCtx) { const c = document.createElement("canvas"); c.id = "pPrev"; c.style.cssText = "position:absolute;inset:0;width:100%;height:100%"; A.style.position = "relative"; A.prepend(c); prevCtx = c.getContext("2d"); }
  prevCtx.canvas.style.display = "";
  const r = A.getBoundingClientRect(), d = gl.cv.width / gl.cv.clientWidth, w = Math.floor(r.width * d), h = Math.floor(r.height * d);
  if (prevCtx.canvas.width !== w || prevCtx.canvas.height !== h) { prevCtx.canvas.width = w; prevCtx.canvas.height = h; }
  const g = gl.g; g.viewport(0, 0, w, h); g.enable(g.SCISSOR_TEST); g.scissor(0, 0, w, h);
  g.clearColor(0.06, 0.1, 0.13, 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.disable(g.SCISSOR_TEST);
  const c = PT.target, H = c._h || DATA.PHYS[c.sp]?.h || 2, L = Math.max(H * 1.7, (DATA.PHYS[c.sp]?.w || 1) * 1.6, 1.2), Y = -3000;
  prevYaw += dt * 0.5;
  const eye = [0, Y + H * 0.85, L * 2.2];
  const vp = M4.mul(M4.persp(0.7, w / h, 0.1, 400), M4.view(eye, Math.PI, -0.18));
  scene.lit.begin(vp, eye, [0.06, 0.1, 0.13], [1e4, 2e4], 1, [0.6, 0.7, 0.8], [0.4, 0.7, 0.6], performance.now() / 1000);
  scene.drawCreature({ ...c, id: "paintprev", x: 0, y: Y - H * 0.15, z: 0, yaw: prevYaw, move: 0, atk: false, ko: false, hurt: false, saddled: false, paintS: PT.regs.join(",") }, dt);
  prevCtx.drawImage(gl.cv, 0, gl.cv.height - h, w, h, 0, 0, w, h);
}

// ================= 色塗り =================
const hasCanvas = (s) => !!CANVAS_SIZE[s?.piece];
function loadDye(tool, dye) {
  if (!has(dye)) return;
  addItem(dye, -1);
  me.c.loads ??= {}; me.c.loads[tool] = { dye, n: LOADS[tool] };
  pop(`${itemName(tool)}に${itemName(dye)}をつけた (${LOADS[tool]}回)`);
}
// 建築をねらう (壁・床もふくむ。光線と箱)
function pickStructure(maxD = 6) {
  const { o, d } = rayFromCam(); let best = null, bt = maxD;
  for (const s of W.st.values()) {
    if (Math.abs(s.x - me.x) > 12 || Math.abs(s.z - me.z) > 12) continue;
    for (const b of worldBoxes(s)) {
      let t0 = 0, t1 = bt, ok = true;
      for (let k = 0; k < 3 && ok; k++) { const lo = b[k], hi = b[k + 3]; if (Math.abs(d[k]) < 1e-6) { if (o[k] < lo || o[k] > hi) ok = false; continue; } let a = (lo - o[k]) / d[k], c = (hi - o[k]) / d[k]; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) ok = false; }
      if (ok && t0 < bt) { bt = t0; best = { obj: s, t: t0 }; }
    }
  }
  return best;
}
function paintAttack(h) {
  me.atkCd = 0.45; me.swing = 1;
  const tg = pickTarget(5), sp = pickStructure(6);
  if (tg?.kind === "cr" && (!sp || tg.t <= sp.t)) {
    if (tg.obj.tamed !== me.c.name) { say("自分の生物だけ塗れる"); return; }
    openCrPaint(tg.obj); return;
  }
  const s = sp?.obj; if (!s) return;
  if (s.owner && s.owner !== me.c.name) { say("ほかの人の建築は塗れない"); return; }
  if (hasCanvas(s)) { openGraffiti(s); return; }
  const L = me.c.loads?.[h];
  if (L) {
    act({ k: "paint", id: s.id, col: DYES[L.dye] }); s.paint = DYES[L.dye];
    if (--L.n <= 0) { delete me.c.loads[h]; say(`${itemName(h)}の染料がなくなった`); }
    drawHot();
  } else if (s.paint) { act({ k: "paint", id: s.id, col: null }); delete s.paint; pop("色を落とした"); }
  else say(`${itemName(h)}に染料をつける (インベントリで染料をえらぶ)`);
}
const PT = { mode: null, target: null, dye: null, size: 2, erase: false, base: null, orig: null, regs: null };
function dyeList() { return Object.keys(DYES).filter((id) => has(id)); }
function drawDyes(onPick) {
  const D = $("pDyes"); D.innerHTML = "";
  const list = dyeList();
  if (!list.length) D.innerHTML = `<div class="note small">染料を持っていない。調理鍋で実から作れる</div>`;
  for (const id of list) {
    const b = document.createElement("button"); b.className = PT.dye === id && !PT.erase ? "on" : "";
    b.innerHTML = `<i style="background:${DYES[id]}"></i>${itemName(id).replace("の染料", "")} ×${me.c.inv[id]}`;
    b.onclick = () => { PT.dye = id; PT.erase = false; onPick?.(); drawDyes(onPick); drawTools(); };
    D.appendChild(b);
  }
}
function closePaint() { $("paint").classList.add("hide"); PT.mode = null; if (prevCtx) prevCtx.canvas.style.display = "none"; }
$("pClose").onclick = closePaint;
// --- 看板・旗の落書き ---
function openGraffiti(s) {
  const [w, h] = CANVAS_SIZE[s.piece];
  PT.mode = "graffiti"; PT.target = s; PT.erase = false; PT.dye = dyeList()[0] ?? null; if (prevCtx) prevCtx.canvas.style.display = "none";
  PT.base = s.piece.startsWith("metal") ? "#a7a9ab" : (s.piece.includes("flag") || s.piece === "painting_canvas") ? (s.piece === "painting_canvas" ? "#ece6d6" : "#d9cfb6") : "#a58257";
  const cv = $("pCv"); cv.width = w; cv.height = h; const x = cv.getContext("2d");
  x.fillStyle = PT.base; x.fillRect(0, 0, w, h);
  const ready = () => { PT.orig = x.getImageData(0, 0, w, h); updateCost(); };
  if (s.img) { const im = new Image(); im.onload = () => { x.drawImage(im, 0, 0, w, h); ready(); }; im.src = s.img; } else ready();
  $("pTitle").textContent = `${DATA.PIECES[s.piece]?.name ?? ""}に落書き`;
  $("pArea").querySelector("canvas").style.display = ""; $("pArea").querySelector(".reg")?.remove();
  const fit = () => { const A = $("pArea"); const k = Math.max(1, Math.floor(Math.min(A.clientWidth / w, A.clientHeight / h))); cv.style.width = w * k + "px"; cv.style.height = h * k + "px"; };
  $("paint").classList.remove("hide"); document.exitPointerLock?.(); fit();
  drawTools(); drawDyes();
  $("pOk").textContent = "塗る"; $("pOk").onclick = applyGraffiti;
}
function drawTools() {
  const T = $("pTools"); T.innerHTML = "";
  const add = (t, on, fn) => { const b = document.createElement("button"); b.textContent = t; b.className = on ? "on" : ""; b.onclick = fn; T.appendChild(b); };
  if (PT.mode !== "graffiti") return;
  for (const n of [1, 2, 4, 8]) add(`ブラシ ${n}`, PT.size === n && !PT.erase, () => { PT.size = n; PT.erase = false; drawTools(); drawDyes(); });
  add("消しゴム", PT.erase, () => { PT.erase = true; drawTools(); drawDyes(); });
  add("全部消す", false, () => { const x = $("pCv").getContext("2d"); x.fillStyle = PT.base; x.fillRect(0, 0, $("pCv").width, $("pCv").height); updateCost(); });
  add("画像を読み込む", false, () => { const f = document.createElement("input"); f.type = "file"; f.accept = "image/*"; f.onchange = () => { const im = new Image(); im.onload = () => importImage(im); im.src = URL.createObjectURL(f.files[0]); }; f.click(); });
  add("画像を保存", false, () => { const a = document.createElement("a"); a.download = "ark_paint.png"; a.href = $("pCv").toDataURL("image/png"); a.click(); });
}
// 画像を読み込む: 持っている染料の色に置きかえる
function importImage(im) {
  const cv = $("pCv"), x = cv.getContext("2d"), w = cv.width, h = cv.height, list = dyeList();
  if (!list.length) { say("染料がない"); return; }
  x.drawImage(im, 0, 0, w, h);
  const D = x.getImageData(0, 0, w, h), p = D.data;
  for (let i = 0; i < p.length; i += 4) { if (p[i + 3] < 128) { const b = hex2rgb(PT.base); p[i] = b[0] * 255; p[i + 1] = b[1] * 255; p[i + 2] = b[2] * 255; p[i + 3] = 255; continue; } const c = hex2rgb(DYES[nearestDye(p[i], p[i + 1], p[i + 2], list)]); p[i] = c[0] * 255; p[i + 1] = c[1] * 255; p[i + 2] = c[2] * 255; p[i + 3] = 255; }
  x.putImageData(D, 0, 0); updateCost();
}
// 使う染料の数 (変えた点の数で決まる)
function graffitiCost() {
  const cv = $("pCv"), D = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data, O = PT.orig?.data, cnt = {};
  const byHex = {}; for (const id of Object.keys(DYES)) byHex[DYES[id].toLowerCase()] = id;
  for (let i = 0; i < D.length; i += 4) {
    if (O && D[i] === O[i] && D[i + 1] === O[i + 1] && D[i + 2] === O[i + 2]) continue;
    const hx = "#" + [D[i], D[i + 1], D[i + 2]].map((v) => v.toString(16).padStart(2, "0")).join("");
    const id = byHex[hx]; if (id) cnt[id] = (cnt[id] ?? 0) + 1;
  }
  return Object.fromEntries(Object.entries(cnt).map(([id, n]) => [id, Math.ceil(n / PX_PER_DYE)]));
}
function updateCost() {
  if (PT.mode === "graffiti") {
    const c = graffitiCost(), parts = Object.entries(c).map(([id, n]) => `<span style="color:${has(id, n) ? "#8fe08a" : "#ff7a6a"}">${itemName(id)} ${n}</span>`);
    $("pCost").innerHTML = parts.length ? "使う染料: " + parts.join(" ・ ") : "左のブラシで描く。染料は描いた量だけ使う";
  }
}
{
  const cv = $("pCv"); let down = false, last = null;
  const at = (e) => { const r = cv.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / r.width * cv.width), Math.floor((e.clientY - r.top) / r.height * cv.height)]; };
  const dot = (x, y) => { const g = cv.getContext("2d"); g.fillStyle = PT.erase ? PT.base : DYES[PT.dye]; const s = PT.size; g.fillRect(x - Math.floor((s - 1) / 2), y - Math.floor((s - 1) / 2), s, s); };
  const stroke = (a, b) => { const n = Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1])); for (let i = 0; i <= n; i++) dot(Math.round(a[0] + (b[0] - a[0]) * i / n), Math.round(a[1] + (b[1] - a[1]) * i / n)); };
  cv.addEventListener("pointerdown", (e) => { if (PT.mode !== "graffiti" || (!PT.dye && !PT.erase)) return; down = true; cv.setPointerCapture(e.pointerId); last = at(e); dot(...last); });
  cv.addEventListener("pointermove", (e) => { if (!down) return; const p = at(e); stroke(last, p); last = p; });
  const up = () => { if (down) { down = false; updateCost(); } };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
}
function applyGraffiti() {
  const c = graffitiCost();
  for (const [id, n] of Object.entries(c)) if (!has(id, n)) { say(`${itemName(id)}が足りない`); return; }
  for (const [id, n] of Object.entries(c)) addItem(id, -n);
  const img = $("pCv").toDataURL("image/png");
  act({ k: "graffiti", id: PT.target.id, img }); PT.target.img = img;
  closePaint(); pop("落書きした");
}
// --- 生物の色 (体・背中・模様・おなか) ---
function openCrPaint(c) {
  PT.mode = "cr"; PT.target = c; PT.dye = dyeList()[0] ?? null; PT.erase = false;
  PT.regs = (c.paintS || (Array.isArray(c.paint) ? c.paint.join(",") : c.paint) || ",,,").split(",").concat(["", "", "", ""]).slice(0, 4);
  PT.orig = [...PT.regs];
  $("pTitle").textContent = `${c.name || DATA.SPECIES[c.sp].name} の色を塗る`;
  $("pArea").querySelector("canvas").style.display = "none";
  let R = $("pArea").querySelector(".reg"); if (!R) { R = document.createElement("div"); R.className = "reg"; $("pArea").appendChild(R); }
  const draw = () => {
    R.innerHTML = "";
    CR_REGIONS.forEach(([, nm], i) => {
      const b = document.createElement("button"); b.innerHTML = `<i style="background:${PT.regs[i] || "transparent"}"></i>${nm}${PT.regs[i] ? "" : " (元の色)"}`;
      b.onclick = () => { PT.regs[i] = PT.erase ? "" : PT.dye ? DYES[PT.dye] : PT.regs[i]; draw(); };
      R.appendChild(b);
    });
    const cost = crCost(); $("pCost").innerHTML = Object.keys(cost).length ? "使う染料: " + Object.entries(cost).map(([id, n]) => `<span style="color:${has(id, n) ? "#8fe08a" : "#ff7a6a"}">${itemName(id)} ${n}</span>`).join(" ・ ") : "染料をえらんで、塗る場所を押す";
  };
  const T = $("pTools"); T.innerHTML = ""; const er = document.createElement("button"); er.textContent = "元の色に戻す"; er.onclick = () => { PT.erase = !PT.erase; er.className = PT.erase ? "on" : ""; drawDyes(draw); }; T.appendChild(er);
  draw(); drawDyes(draw);
  $("paint").classList.remove("hide"); document.exitPointerLock?.();
  $("pOk").textContent = "塗る"; $("pOk").onclick = () => {
    const cost = crCost();
    for (const [id, n] of Object.entries(cost)) if (!has(id, n)) { say(`${itemName(id)}が足りない`); return; }
    for (const [id, n] of Object.entries(cost)) addItem(id, -n);
    PT.regs.forEach((v, i) => { if (v !== PT.orig[i]) act({ k: "crpaint", id: c.id, region: i, col: v }); });
    closePaint(); pop("色を塗った");
  };
}
function crCost() { const byHex = {}; for (const id of Object.keys(DYES)) byHex[DYES[id]] = id; const c = {}; PT.regs.forEach((v, i) => { if (v && v !== PT.orig[i]) { const id = byHex[v]; c[id] = (c[id] ?? 0) + 1; } }); return c; }

// ================= 入力 =================
let mouseDown = false;
const cv = $("cv");
cv.addEventListener("mousedown", (e) => { if (!isTouch) { if (document.pointerLockElement !== cv) { cv.requestPointerLock?.(); return; } if (e.button === 0) mouseDown = true; if (e.button === 2) doUse(); } });
addEventListener("mouseup", () => { mouseDown = false; });
addEventListener("contextmenu", (e) => e.preventDefault());
addEventListener("mousemove", (e) => { if (document.pointerLockElement === cv) { input.look[0] += e.movementX; input.look[1] += e.movementY; } });
addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT") return;
  keys.add(e.code);
  if (!running) return;
  if (PT.mode) { if (e.code === "Escape") closePaint(); return; }
  if (e.code === "KeyI" || e.code === "Tab") { e.preventDefault(); ui.open ? closeInv() : openInv(); }
  if (e.code === "Escape") { if (ui.open) closeInv(); if (PT.mode) closePaint(); }
  if (e.code === "KeyE") doUse();
  if (e.code === "KeyF" && me.ride) dismount();
  if (e.code === "KeyX" && me.ride) toggleStance();
  if (e.code === "KeyV") me.third = !me.third;
  if (e.code === "KeyR") buildRot = (buildRot + 1) & 3;
  if (e.code === "KeyT" && held() === "ark:bow") { me.tranq = me.tranq === false; say(me.tranq === false ? "石の矢" : "麻酔矢"); }
  if (/^Digit\d$/.test(e.code)) { const n = +e.code.slice(5); me.c.sel = (n + 9) % 10; drawHot(); }
  if (e.code === "KeyM") toggleMenu();
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("wheel", (e) => { if (!running || ui.open) return; me.c.sel = (me.c.sel + (e.deltaY > 0 ? 1 : 9)) % 10; drawHot(); });
// タッチ: 左はスティック、右は視点
const stick = $("stick"), knob = stick.querySelector("i");
let stickId = null, lookId = null, lookLast = null;
stick.addEventListener("pointerdown", (e) => { stickId = e.pointerId; stick.setPointerCapture(e.pointerId); moveStick(e); });
stick.addEventListener("pointermove", (e) => { if (e.pointerId === stickId) moveStick(e); });
const endStick = (e) => { if (e.pointerId !== stickId) return; stickId = null; input.mx = input.mz = 0; knob.style.transform = ""; };
stick.addEventListener("pointerup", endStick); stick.addEventListener("pointercancel", endStick);
function moveStick(e) {
  const r = stick.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2); const L = Math.hypot(dx, dy); if (L > 1) { dx /= L; dy /= L; }
  input.mx = dx; input.mz = -dy; knob.style.transform = `translate(${dx * 45}px,${dy * 45}px)`;
}
cv.addEventListener("pointerdown", (e) => { if (!isTouch) return; lookId = e.pointerId; lookLast = [e.clientX, e.clientY]; });
addEventListener("pointermove", (e) => { if (e.pointerId === lookId && lookLast) { input.look[0] += (e.clientX - lookLast[0]) * 2.2; input.look[1] += (e.clientY - lookLast[1]) * 2.2; lookLast = [e.clientX, e.clientY]; } });
addEventListener("pointerup", (e) => { if (e.pointerId === lookId) { lookId = null; lookLast = null; } });
const hold = (id, on, off) => { const b = $(id); b.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); on(); b.classList.add("on"); }); const up = () => { off?.(); b.classList.remove("on"); }; b.addEventListener("pointerup", up); b.addEventListener("pointercancel", up); b.addEventListener("pointerleave", up); };
hold("tAtk", () => { input.atk = true; }, () => { input.atk = false; });
hold("tJump", () => { input.jump = true; }, () => { input.jump = false; });
hold("tUse", () => doUse());
$("tRun").onclick = () => { input.run = !input.run; $("tRun").classList.toggle("on", input.run); };
$("tView").onclick = () => { me.third = !me.third; };
$("tRot").onclick = () => { buildRot = (buildRot + 1) & 3; };
$("tInv").onclick = () => (ui.open ? closeInv() : openInv());
$("tMenu").onclick = () => toggleMenu();
function toggleMenu() {
  const m = $("menu"); const show = m.classList.contains("hide");
  m.classList.toggle("hide", !show);
  if (show) { document.exitPointerLock?.(); $("menuInfo").textContent = mode === "host" ? `部屋の番号: ${net.code} ・ 参加 ${net.ids().length}人` : mode === "client" ? `部屋 ${net.code} に参加中` : "ひとりで遊んでいます"; }
}
$("mResume").onclick = () => $("menu").classList.add("hide");
const SENS = ["遅い", "普通", "速い"]; $("mSens").textContent = `視点の速さ: ${SENS[[0.6, 1, 1.6].indexOf(sens)] ?? "普通"}`;
$("mSens").onclick = () => { sens = sens === 0.6 ? 1 : sens === 1 ? 1.6 : 0.6; store.set("sens", sens); $("mSens").textContent = `視点の速さ: ${SENS[[0.6, 1, 1.6].indexOf(sens)]}`; };
const DIST = ["近い", "普通", "遠い"]; $("mDist").textContent = `描く距離: ${DIST[dist]}`;
$("mDist").onclick = () => { dist = (dist + 1) % 3; store.set("dist", dist); $("mDist").textContent = `描く距離: ${DIST[dist]}`; };
$("mLeave").onclick = () => { saveAll(); net?.leave(); location.hash = ""; location.reload(); };

boot();
window.__ark = { groundY, equip, openGraffiti, openCrPaint, openInv, closeInv, get me() { return me; }, get sim() { return sim; }, W, get scene() { return scene; }, addItem, gainXp, get ghost() { return ghost; }, place: () => { computeGhost(); me.atkCd = 0; placePiece(); }, doUse };
