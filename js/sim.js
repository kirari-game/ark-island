// 世界の計算 (部屋を作った人の端末 / ひとりで遊ぶ時は自分の端末で動く)
// 生物・資源の状態・建築・テイムはここで決めて、みんなに配る
import { DATA } from "./assets.js";
import { sampleColumn, biomeAt, chunkNodes, groundY, SEA } from "./terrain.js";
import { FOOD, HERB, CARN, FISH } from "./fooddata.js";
import { POT_ORDER, POT_FUEL, POT_TIME, WATER_CAP, eggsOfSize } from "./cooking.js";

const BERRIES = ["ark:mejoberry", "ark:tintoberry", "ark:amarberry", "ark:azulberry", "ark:narcoberry", "ark:stimberry"];
const COOK = { "ark:raw_meat": "ark:cooked_meat", "ark:raw_prime_meat": "ark:cooked_prime_meat", "ark:raw_fish_meat": "ark:cooked_fish_meat", "ark:raw_prime_fish_meat": "ark:cooked_prime_fish_meat", "ark:raw_mutton": "ark:cooked_lamb_chop" };
const FUEL = { "ark:wood": 30, "ark:thatch": 7, "ark:sparkpowder": 60, "ark:angler_gel": 240 };
const rnd = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rnd(a, b + 1));
const d2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
let NEXT = 1;
const uid = () => (Date.now() % 1e8).toString(36) + (NEXT++).toString(36);

export const toolKind = (id) => !id ? "hand" : /pick/.test(id) ? "pick" : /hatchet|axe|chainsaw/.test(id) ? "hatchet" : /sickle/.test(id) ? "sickle" : "hand";
export const isCarn = (sp) => (DATA.SPECIES[sp]?.diet || []).some((f) => CARN.includes(f));

export class Sim {
  constructor(cfg = {}) {
    this.cfg = { TamingSpeed: 3, HarvestAmount: 2, XPMult: 1, Difficulty: 5, MaxWild: 22, ...cfg };
    this.cr = new Map();       // 生物
    this.corpses = new Map();  // 死体 (採取できる)
    this.nodes = new Map();    // 資源の状態 key → {u, t}
    this.st = new Map();       // 建築
    this.pl = new Map();       // プレイヤー pid → {name, x,y,z,yaw, hp, dead}
    this.time = 8 * 60;        // ゲーム内の分 (0..1440)
    this.out = () => {};       // (pid|null, msg) を送る
    this.spawnT = 0; this.saveT = 0;
  }
  // ---- 保存 ----
  dump() {
    const clean = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith("_")));
    const tamed = [...this.cr.values()].filter((c) => c.tamed).map((c) => ({ ...clean(c), tgt: null, mounted: null }));
    return { v: 1, time: this.time, st: [...this.st.values()].map((x) => ({ ...x })), tamed, nodes: [...this.nodes.entries()] };
  }
  restore(s) {
    if (!s || s.v !== 1) return;
    this.time = s.time ?? this.time;
    for (const x of s.st || []) this.st.set(x.id, x);
    for (const c of s.tamed || []) this.cr.set(c.id, c);
    for (const [k, v] of s.nodes || []) this.nodes.set(k, v);
  }

  // ---- 生物 ----
  makeCreature(sp, x, y, z, lv) {
    const S = DATA.SPECIES[sp];
    if (!S) return null;
    lv ??= 5 * ri(1, 6 * this.cfg.Difficulty);
    const pts = { health: 0, stamina: 0, oxygen: 0, food: 0, weight: 0, melee: 0 };
    const keys = Object.keys(pts);
    for (let i = 1; i < lv; i++) pts[keys[ri(0, keys.length - 1)]]++;
    const max = {};
    for (const k of keys) max[k] = (S.base[k] ?? 0) + (S.incW[k] ?? 0) * pts[k];
    max.torpor = (S.base.torpor ?? 100) + (S.incW.torpor ?? 0) * (lv - 1);
    const P = DATA.PHYS[sp] || {};
    const c = {
      id: uid(), sp, x, y, z, yaw: rnd(0, Math.PI * 2), lv, pts, max, hp: max.health, torpor: 0, food: max.food * 0.4,
      ko: false, tamed: null, name: "", order: "follow", mode: "neutral", aff: 0, eaten: 0, inv: {}, dmgTaken: 0,
      spd: (P.spd || 0.2) * 43, w: P.w || 1, h: P.h || 1, fly: !!(S.flyer || P.fly), swim: !!(S.waterOnly || (P.swim && !P.fly)),
      move: 0, life: Math.random() * 100, tgt: null, wanderT: 0, atkT: 0, dir: null, hurtT: 0,
    };
    this.cr.set(c.id, c);
    return c;
  }
  spawnAround(p) {
    let near = 0;
    for (const c of this.cr.values()) if (!c.tamed && d2(c, p) < 110 * 110) near++;
    if (near >= this.cfg.MaxWild) return;
    const a = rnd(0, Math.PI * 2), r = rnd(45, 95);
    const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
    const s = sampleColumn(x, z);
    const water = s.wl > s.h + 2;
    const biome = biomeAt(x, z);
    let list = (DATA.SPAWNS[biome] || []);
    list = list.filter(([id]) => { const S = DATA.SPECIES[id]; if (!S) return false; const sw = !!(S.waterOnly || (DATA.PHYS[id]?.swim && !DATA.PHYS[id]?.fly)); return water ? sw : !sw; });
    if (!list.length) return;
    let tot = 0; for (const e of list) tot += e[1];
    let k = Math.random() * tot, pick = list[0];
    for (const e of list) { k -= e[1]; if (k <= 0) { pick = e; break; } }
    const [id, , mn = 1, mx = 1] = pick;
    const n = ri(mn, mx);
    for (let i = 0; i < n; i++) {
      const xx = x + rnd(-4, 4), zz = z + rnd(-4, 4);
      const cs = sampleColumn(xx, zz);
      const yy = water ? rnd(cs.h + 2, cs.wl - 1) : cs.h + 1;
      this.makeCreature(id, xx, yy, zz);
    }
  }
  affNeeded(c) { const t = DATA.SPECIES[c.sp].tame; return t.aff0 + t.affInc * c.lv; }
  koDepletion(c) {
    const t = DATA.SPECIES[c.sp].tame, d0 = t.depl0 ?? 0.3;
    return d0 + Math.exp(0.800403041 * Math.log(Math.max(1, c.lv - 1))) / (22.39671632 / d0);
  }
  te(c) { const t = DATA.SPECIES[c.sp].tame; return 1 / (1 + (t.ineff ?? 1) * c.eaten / 100 + c.dmgTaken / Math.max(1, c.max.health)); }
  bestFood(c) {
    const S = DATA.SPECIES[c.sp];
    for (const f of S.tameDiet || S.diet) if ((c.inv[f] ?? 0) > 0 && (FOOD[f]?.value ?? 0) > 0) return f;
    return null;
  }
  completeTame(c, owner) {
    const te = this.te(c), bonus = Math.floor(c.lv * 0.5 * te);
    c.tamed = owner; c.ko = false; c.torpor = 0; c.aff = 0; c.order = "follow"; c.tgt = null;
    c.lv += bonus; c.te = Math.round(te * 100);
    c.hp = c.max.health;
    this.out(null, { t: "msg", s: `${DATA.SPECIES[c.sp].name} (Lv${c.lv}) が ${owner} にテイムされた！ (効率 ${c.te}%)` });
  }
  hurtCreature(c, dmg, torpor, byPid) {
    if (c.dead) return;
    const S = DATA.SPECIES[c.sp];
    c.hp -= dmg; c.hurtT = 0.3;
    if (!c.tamed && !S.tranqImmune) {
      c.torpor = Math.min(c.max.torpor, c.torpor + torpor * (S.torporMult ?? 1));
      if (c.ko) c.dmgTaken += dmg;
      if (!c.ko && c.torpor >= c.max.torpor && S.tame?.method === "ko") { c.ko = true; c.inv = {}; c.aff = 0; c.eaten = 0; c.koBy = byPid ? this.pl.get(byPid)?.name : null; this.out(byPid, { t: "msg", s: `${S.name}が気絶した！ 餌を入れるとテイムが進む` }); }
    }
    if (byPid && !c.ko) {
      c.tgt = { pid: byPid };
      if (S.ai === "skittish" || S.ai === "passive" || S.ai === "oblivious") c.fleeT = 8;
    }
    if (c.hp <= 0) this.kill(c, byPid);
  }
  kill(c, byPid) {
    c.dead = true; this.cr.delete(c.id);
    const S = DATA.SPECIES[c.sp];
    if (S.corpse && DATA.NODES[S.corpse]) this.corpses.set(c.id, { id: c.id, sp: c.sp, node: S.corpse, x: c.x, y: c.y, z: c.z, yaw: c.yaw, u: 0, until: Date.now() + 10 * 60000 });
    if (byPid) this.out(byPid, { t: "give", items: {}, xp: (S.killXp ?? 4) * (1 + 0.1 * c.lv) * this.cfg.XPMult });
    if (c.tamed) this.out(null, { t: "msg", s: `${c.name || S.name} (Lv${c.lv}) が死んだ…` });
  }
  stepCreature(c, dt) {
    const S = DATA.SPECIES[c.sp];
    c.life += dt;
    if (c.hurtT > 0) c.hurtT -= dt;
    // 気絶中: 気絶値が減る・餌を食べる・テイム
    if (c.ko) {
      c.move = 0;
      c.torpor -= this.koDepletion(c) * dt;
      const t = S.tame;
      c.food -= t.foodBase * t.foodMult * dt;
      const f = this.bestFood(c);
      if (f && c.food <= c.max.food - FOOD[f].value) {
        c.inv[f]--; if (!c.inv[f]) delete c.inv[f];
        c.food += FOOD[f].value; c.eaten++;
        c.aff += FOOD[f].aff * 4 * this.cfg.TamingSpeed;
      }
      if (c.food <= 0) { c.food = 0; c.aff = Math.max(0, c.aff - 5 * dt); }
      if (c.aff >= this.affNeeded(c)) this.completeTame(c, c.koBy || "だれか");
      else if (c.torpor <= 0) { c.torpor = 0; c.ko = false; c.inv = {}; c.aff = 0; c.eaten = 0; }
      return;
    }
    if (c.torpor > 0) c.torpor = Math.max(0, c.torpor - this.koDepletion(c) * dt);
    if (c.atkT > 0) c.atkT -= dt;
    // 目標を決める
    const players = [...this.pl.values()].filter((p) => !p.dead);
    let goal = null, speed = 0;
    const hostile = !c.tamed && (S.ai === "aggressive" || S.ai === "pack_aggressive" || S.ai === "territorial" || (S.ai === "pack_curious" && c.hunt));
    if (c.tamed) {
      const owner = players.find((p) => p.name === c.tamed);
      const tg = c.tgt?.cid ? this.cr.get(c.tgt.cid) : null;
      if (tg && !tg.dead && d2(tg, c) < 40 * 40 && c.order !== "stay") { goal = tg; speed = 1; }
      else {
        c.tgt = null;
        if (owner && c.order === "follow") { const dd = Math.sqrt(d2(owner, c)); if (dd > 5) { goal = owner; speed = dd > 14 ? 1 : 0.6; } if (dd > 120) { c.x = owner.x + 2; c.z = owner.z + 2; c.y = groundY(c.x, c.z); } }
        else if (c.order === "wander") { this.wander(c, dt); goal = c.dir; speed = 0.35; }
      }
      if (c.mounted) { c.move = c.mountMove || 0; this.mountHit(c, dt); return; }
    } else {
      if (c.fleeT > 0) {
        c.fleeT -= dt;
        const p = c.tgt?.pid ? this.pl.get(c.tgt.pid) : players[0];
        if (p) { goal = { x: c.x * 2 - p.x, z: c.z * 2 - p.z }; speed = 1; }
      } else {
        let tp = c.tgt?.pid ? this.pl.get(c.tgt.pid) : null;
        if (tp && (tp.dead || d2(tp, c) > 50 * 50)) { c.tgt = null; tp = null; }
        if (!tp && hostile) {
          const R = S.ai === "territorial" ? 9 : 18;
          for (const p of players) if (d2(p, c) < R * R && (!tp || d2(p, c) < d2(tp, c))) tp = p;
          if (tp) c.tgt = { pid: tp.pid };
        }
        if (!tp && S.ai === "skittish") for (const p of players) if (d2(p, c) < 64) { c.fleeT = 5; c.tgt = { pid: p.pid }; }
        if (tp && S.ai !== "skittish" && S.ai !== "passive") { goal = tp; speed = 1; }
        else { this.wander(c, dt); goal = c.dir; speed = 0.3; }
      }
    }
    // 攻撃
    const tgt = goal && (goal.pid || goal.sp) ? goal : null;
    if (tgt && speed > 0) {
      // かみつく所 = 頭の位置 (体の前)。頭が届く所にいる時だけ当たる
      const hd = Math.max(c.w * 0.55, c.h * 0.55), hx = c.x + Math.sin(c.yaw) * hd, hz = c.z + Math.cos(c.yaw) * hd;
      const reachH = c.w * 0.35 + 1.3, near = d2(tgt, c) < (hd + reachH) * (hd + reachH);
      const dh = (tgt.x - hx) ** 2 + (tgt.z - hz) ** 2;
      if (near) speed = Math.min(speed, 0.25);   // 近くでは向きを合わせながら寄る
      if (dh < reachH * reachH && Math.abs((tgt.y ?? c.y) - c.y) < c.h + 2) {
        speed = 0;
        if (c.atkT <= 0) {
          c.atkT = 1.3; c.atk = 0.6;
          const dmg = (S.base.melee ?? 10) * (1 + 0.05 * (c.pts?.melee ?? 0)) * (c.tamed ? 1 + 0.017 * Math.max(0, c.lv) * 0.3 : 1);
          c.hitAt = { tgt, dmg, t: 0.3 };   // かむ動きの途中で当たる
        }
      }
    }
    if (c.hitAt) {
      c.hitAt.t -= dt;
      if (c.hitAt.t <= 0) {
        const { tgt: tg, dmg } = c.hitAt; c.hitAt = null;
        const hd = Math.max(c.w * 0.55, c.h * 0.55), hx = c.x + Math.sin(c.yaw) * hd, hz = c.z + Math.cos(c.yaw) * hd, rr = c.w * 0.35 + 1.8;
        const P = tg.pid ? this.pl.get(tg.pid) : tg;
        if (P && (P.x - hx) ** 2 + (P.z - hz) ** 2 < rr * rr) {
          if (tg.pid) this.out(tg.pid, { t: "hurt", dmg, from: c.id });
          else this.hurtCreature(tg, dmg, 0, null), tg.tgt = tg.tamed ? { cid: c.id } : tg.tgt;
        }
      }
    }
    if (c.atk > 0) c.atk -= dt;
    // 動く
    if (goal && speed > 0) {
      const dx = goal.x - c.x, dz = goal.z - c.z, L = Math.hypot(dx, dz);
      if (L > 0.5) {
        const want = Math.atan2(dx, dz);
        let da = want - c.yaw; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
        c.yaw += Math.max(-4 * dt, Math.min(4 * dt, da));
        const v = c.spd * speed * (c.tamed ? (S.tamedSpeed ? Math.min(1.6, S.tamedSpeed / 1.5) : 1) : 1);
        const nx = c.x + Math.sin(c.yaw) * v * dt, nz = c.z + Math.cos(c.yaw) * v * dt;
        const s = sampleColumn(nx, nz);
        const water = s.wl > s.h + 1;
        let ok = true;
        if (c.swim && !water) ok = false;
        if (!c.swim && !c.fly && water && s.wl - s.h > 3 && !S.swim) ok = false;
        if (!c.fly && !c.swim && s.h + 1 - c.y > 2.6) ok = false;
        if (ok) { c.x = nx; c.z = nz; c.move = speed; } else { c.dir = null; c.yaw += Math.PI * 0.6; c.move = 0; }
      } else c.move = 0;
    } else c.move = 0;
    const s = sampleColumn(c.x, c.z);
    if (c.swim) c.y = Math.max(s.h + 1.5, Math.min(s.wl - 0.6, c.y + (Math.sin(c.life * 0.3) * 0.2) * dt));
    else if (c.fly && !c.tamed && speed > 0) c.y += ((s.h + 1 + 10) - c.y) * Math.min(1, dt);
    else { const gy = Math.max(s.h + 1, s.wl > s.h ? s.wl + 0.2 - c.h * 0.6 : 0); c.y += (gy - c.y) * Math.min(1, dt * 8); }
  }
  wander(c, dt) {
    c.wanderT -= dt;
    if (c.wanderT <= 0) {
      c.wanderT = rnd(4, 12);
      c.dir = Math.random() < 0.45 ? null : { x: c.x + rnd(-20, 20), z: c.z + rnd(-20, 20) };
    }
  }

  // ---- 毎フレーム (ホスト) ----
  tick(dt) {
    this.time = (this.time + dt * 1440 / 3600) % 1440;   // 1日 = 1時間
    for (const c of [...this.cr.values()]) {
      // 誰からも遠い野生は消す
      let near = Infinity;
      for (const p of this.pl.values()) near = Math.min(near, d2(c, p));
      if (!c.tamed && near > 170 * 170) { this.cr.delete(c.id); continue; }
      if (near < 200 * 200 || c.tamed) this.stepCreature(c, dt);
    }
    this.spawnT -= dt;
    if (this.spawnT <= 0) { this.spawnT = 1.5; for (const p of this.pl.values()) if (!p.dead) this.spawnAround(p); }
    // 資源の復活・死体が消える
    const now = Date.now();
    if ((this.respT = (this.respT ?? 0) - dt) <= 0) {
      this.respT = 5;
      for (const [k, v] of this.nodes) if (v.t && now > v.t) { this.nodes.delete(k); this.out(null, { t: "node", key: k, s: null }); }
      for (const [k, v] of this.corpses) if (now > v.until) this.corpses.delete(k);
    }
    // たき火・調理鍋
    for (const s of this.st.values()) {
      const pot = DATA.PIECES[s.piece]?.kind === "pot";
      if ((s.piece !== "campfire" && !pot) || !s.lit) continue;
      s.burn = (s.burn ?? 0) - dt;
      if (s.burn <= 0) {
        const FU = pot ? POT_FUEL : FUEL;
        const f = Object.keys(FU).find((k) => (s.inv?.[k] ?? 0) > 0);
        if (!f) { s.lit = false; this.out(null, { t: "st", s }); continue; }
        s.inv[f]--; if (!s.inv[f]) delete s.inv[f]; s.burn = FU[f];
      }
      s.cook = (s.cook ?? 0) + dt;
      if (pot) {
        // 料理・キブル・染料 (60 秒。水の入れ物に 25% 以上の水がいて、25% 使う)
        if (s.cook < POT_TIME) continue;
        s.cook = 0;
        const inv = s.inv || {}; s.wl ??= {};
        const wid = Object.keys(WATER_CAP).find((w) => (s.wl[w] || []).some((v) => v >= WATER_CAP[w] * 0.25));
        if (!wid) continue;
        const ok = ([, rc]) => (rc.egg === undefined || eggsOfSize(rc.egg).some((e) => (inv[e] ?? 0) > 0)) && Object.entries(rc.items).every(([id, n]) => (inv[id] ?? 0) >= n);
        const R = POT_ORDER.find(ok); if (!R) continue;
        const take = (id, n) => { inv[id] -= n; if (inv[id] <= 0) delete inv[id]; };
        const [out, rc] = R;
        if (rc.egg !== undefined) take(eggsOfSize(rc.egg).find((e) => (inv[e] ?? 0) > 0), 1);
        for (const [id, n] of Object.entries(rc.items)) take(id, n);
        const L = s.wl[wid], j = L.findIndex((v) => v >= WATER_CAP[wid] * 0.25); L[j] -= WATER_CAP[wid] * 0.25;
        inv[out] = (inv[out] ?? 0) + (rc.n ?? 1);
        s.inv = inv;
        this.out(null, { t: "cont", kind: "st", id: s.id, inv: s.inv, wl: s.wl, lit: s.lit });
        continue;
      }
      if (s.cook >= 20) {
        s.cook = 0;
        const r = Object.keys(COOK).find((k) => (s.inv?.[k] ?? 0) > 0);
        if (r) { s.inv[r]--; if (!s.inv[r]) delete s.inv[r]; s.inv[COOK[r]] = (s.inv[COOK[r]] ?? 0) + 1; this.out(null, { t: "cont", kind: "st", id: s.id, inv: s.inv, lit: s.lit }); }
      }
    }
  }

  // ---- プレイヤーの行動 ----
  action(pid, a) {
    const p = this.pl.get(pid);
    if (!p) return;
    switch (a.k) {
      case "hit": {
        const c = this.cr.get(a.id);
        if (!c || d2(c, p) > 30 * 30) return;
        if (c.tamed && c.tamed === p.name) return;
        this.hurtCreature(c, a.dmg, a.torpor, pid);
        for (const t of this.cr.values()) if (t.tamed === p.name && t.order !== "stay" && t.mode !== "passive" && d2(t, p) < 40 * 40) t.tgt = { cid: c.id };
        break;
      }
      case "harvest": {
        let def, st, pos, isCorpse = a.key.startsWith("c:");
        if (isCorpse) { const cp = this.corpses.get(a.key.slice(2)); if (!cp) return; def = DATA.NODES[cp.node]; st = cp; pos = cp; }
        else {
          const [cx, cz] = a.key.split(",").map(Number);
          const n = chunkNodes(cx, cz).find((x) => x.key === a.key);
          if (!n) return;
          def = DATA.NODES[n.id]; pos = n;
          st = this.nodes.get(a.key) || { u: 0, t: 0 };
          if (st.t) return;
        }
        if (!def || d2(pos, p) > 12 * 12) return;
        const tk = def.yields[a.tool] ? a.tool : "hand";
        const ys = def.yields[tk] || {};
        const items = {};
        for (const [id, [mn, mx]] of Object.entries(ys)) {
          let n = Math.round(rnd(mn, mx) * this.cfg.HarvestAmount);
          if (n <= 0) continue;
          const real = id === "berries" ? BERRIES[ri(0, BERRIES.length - 1)] : id;
          items[real] = (items[real] ?? 0) + n;
        }
        st.u = (st.u ?? 0) + 1;
        const xp = 0.5 * this.cfg.XPMult;
        this.out(pid, { t: "give", items, xp });
        if (isCorpse) { if (st.u >= def.hits) { this.corpses.delete(st.id); } }
        else {
          if (st.u >= def.hits) st.t = Date.now() + (def.respawn ?? 600) * 1000;
          this.nodes.set(a.key, st);
          this.out(null, { t: "node", key: a.key, s: st });
        }
        break;
      }
      case "build": {
        const P = DATA.PIECES[a.piece] ?? (a.piece === "death_bag" ? { kind: "bag", hp: 100 } : null);
        if (!P) return;
        for (const s of this.st.values()) if (s.piece === a.piece && Math.abs(s.x - a.x) < 0.3 && Math.abs(s.y - a.y) < 0.3 && Math.abs(s.z - a.z) < 0.3 && ((s.rot - a.rot) % 2 === 0 || P.kind !== "wall")) return this.out(pid, { t: "give", items: a.refund || {}, msg: "そこには置けない" });
        const s = { id: uid(), piece: a.piece, x: a.x, y: a.y, z: a.z, rot: a.rot, hp: P.hp ?? 1000, owner: p.name, inv: {} };
        this.st.set(s.id, s);
        this.out(null, { t: "st", s });
        break;
      }
      case "demolish": {
        const s = this.st.get(a.id);
        if (!s || (s.owner !== p.name)) return;
        this.st.delete(a.id);
        this.out(null, { t: "stdel", id: a.id });
        if (Object.keys(s.inv || {}).length) this.out(pid, { t: "give", items: s.inv });
        break;
      }
      case "paint": {   // 建築を塗る (col が null なら色を落とす)
        const s = this.st.get(a.id); if (!s || d2(s, p) > 12 * 12) return;
        if (s.owner && s.owner !== p.name) return;
        if (a.col) s.paint = a.col; else delete s.paint;
        this.out(null, { t: "st", s });
        break;
      }
      case "graffiti": {   // 看板・旗の落書き
        const s = this.st.get(a.id); if (!s || d2(s, p) > 12 * 12) return;
        if (s.owner && s.owner !== p.name) return;
        if (typeof a.img === "string" && a.img.length < 200000) s.img = a.img; else delete s.img;
        this.out(null, { t: "st", s });
        break;
      }
      case "crpaint": {   // 生物の色の場所を塗る
        const c = this.cr.get(a.id); if (!c || d2(c, p) > 14 * 14) return;
        if (c.tamed && c.tamed !== p.name) return;
        c.paint ??= ["", "", "", ""];
        if (a.region >= 0 && a.region < 4) c.paint[a.region] = a.col || "";
        break;
      }
      case "door": { const s = this.st.get(a.id); if (!s) return; s.open = !s.open; this.out(null, { t: "st", s }); break; }
      case "fire": { const s = this.st.get(a.id); if (!s) return; s.lit = !s.lit && Object.keys(FUEL).some((k) => (s.inv?.[k] ?? 0) > 0); s.burn = 0; this.out(null, { t: "st", s }); break; }
      case "xfer": {   // 入れ物とのやり取り (建築・生物)
        const box = a.kind === "st" ? this.st.get(a.id) : this.cr.get(a.id);
        if (!box || d2(box, p) > 14 * 14) return;
        box.inv ??= {};
        const cap = WATER_CAP[a.item];   // 水の入れ物は中の水の量もいっしょに動かす
        if (cap) { box.wl ??= {}; box.wl[a.item] ??= []; }
        if (a.dir === "in") { box.inv[a.item] = (box.inv[a.item] ?? 0) + a.n; if (cap) for (let i = 0; i < a.n; i++) box.wl[a.item].push(Math.max(0, Math.min(cap, +(a.lv?.[i] ?? 0)))); }
        else { const have = box.inv[a.item] ?? 0, n = Math.min(have, a.n); if (n <= 0) return; box.inv[a.item] = have - n; if (!box.inv[a.item]) delete box.inv[a.item];
          const lv = cap ? box.wl[a.item].splice(-n, n) : null; this.out(pid, { t: "give", items: { [a.item]: n }, wl: lv ? { [a.item]: lv } : undefined }); }
        this.out(null, { t: "cont", kind: a.kind, id: a.id, inv: box.inv, wl: box.wl });
        break;
      }
      case "order": {
        const c = this.cr.get(a.id);
        if (!c || c.tamed !== p.name) return;
        if (a.order) c.order = a.order;
        if (a.mode) c.mode = a.mode;
        if (a.name != null) c.name = String(a.name).slice(0, 16);
        if (a.release) { c.tamed = null; c.name = ""; }
        break;
      }
      case "feed": {   // パッシブテイム: 手に持った餌をあげる
        const c = this.cr.get(a.id);
        if (!c || c.tamed || c.ko) return;
        const S = DATA.SPECIES[c.sp];
        if (S.tame?.method !== "passive") return;
        const f = FOOD[a.item];
        if (!f || !(S.tameDiet || S.diet).includes(a.item)) return this.out(pid, { t: "give", items: { [a.item]: 1 }, msg: `${S.name}はそれを食べない` });
        if ((c.passiveT ?? 0) > Date.now()) return this.out(pid, { t: "give", items: { [a.item]: 1 }, msg: "まだお腹がすいていない" });
        c.passiveT = Date.now() + 8000; c.eaten++;
        c.aff += f.aff * 4 * this.cfg.TamingSpeed * (S.tame.wakeAff ?? 1);
        c.koBy = p.name;
        this.out(pid, { t: "msg", s: `テイム ${Math.min(100, Math.floor(c.aff / this.affNeeded(c) * 100))}%` });
        if (c.aff >= this.affNeeded(c)) this.completeTame(c, p.name);
        break;
      }
      case "rideatk": {   // 乗っている生き物で攻撃 (スピノは二本足だと強い)
        const c = this.cr.get(a.id);
        if (!c || c.tamed !== p.name || c.mounted !== pid || c.atkT > 0) return;
        const S = DATA.SPECIES[c.sp];
        const hd = Math.max(c.w * 0.55, c.h * 0.55), hx = c.x + Math.sin(c.yaw) * hd, hz = c.z + Math.cos(c.yaw) * hd, rr = c.w * 0.35 + 2.2;
        let best = null, bd = rr * rr;
        for (const o of this.cr.values()) { if (o === c || o.tamed === p.name) continue; const dd = (o.x - hx) ** 2 + (o.z - hz) ** 2; if (dd < bd) { bd = dd; best = o; } }
        for (const [opid, o] of this.pl) { if (opid === pid || o.dead) continue; const dd = (o.x - hx) ** 2 + (o.z - hz) ** 2; if (dd < bd) { bd = dd; best = { pid: opid }; } }
        const stance = c.biped ? (S.bipedAtk ?? 1.4) : 1;
        c.atkT = c.biped ? 0.9 : 1.1; c.atk = 0.6;
        if (best) c.hitAt = { tgt: best, dmg: (S.base.melee ?? 10) * (1 + 0.05 * (c.pts?.melee ?? 0)) * (1 + 0.017 * Math.max(0, c.lv) * 0.3) * stance, t: 0.3 };
        break;
      }
      case "stance": {   // 四本足 ⇔ 二本足 (スピノ)
        const c = this.cr.get(a.id);
        if (!c || c.tamed !== p.name || !DATA.SPECIES[c.sp]?.biped) return;
        c.biped = !!a.biped;
        break;
      }
      case "ride": {   // 乗っている人が動かす
        const c = this.cr.get(a.id);
        if (!c || c.tamed !== p.name) return;
        if (a.off) { c.mounted = null; break; }
        c.mounted = pid; c.x = a.x; c.y = a.y; c.z = a.z; c.yaw = a.yaw; c.mountMove = a.move;
        break;
      }
    }
  }
  mountHit(c, dt) {
    if (c.atkT > 0) c.atkT -= dt;
    if (c.atk > 0) c.atk -= dt;
    if (!c.hitAt) return;
    c.hitAt.t -= dt;
    if (c.hitAt.t > 0) return;
    const { tgt: tg, dmg } = c.hitAt; c.hitAt = null;
    const hd = Math.max(c.w * 0.55, c.h * 0.55), hx = c.x + Math.sin(c.yaw) * hd, hz = c.z + Math.cos(c.yaw) * hd, rr = c.w * 0.35 + 2.4;
    const P = tg.pid ? this.pl.get(tg.pid) : tg;
    if (P && (P.x - hx) ** 2 + (P.z - hz) ** 2 < rr * rr) {
      if (tg.pid) this.out(tg.pid, { t: "hurt", dmg, from: c.id });
      else this.hurtCreature(tg, dmg, 0, null), tg.tgt = tg.tamed ? { cid: c.id } : tg.tgt;
    }
  }
  // ---- みんなに配る状態 ----
  snapFor(pid) {
    const p = this.pl.get(pid);
    const cr = [];
    for (const c of this.cr.values()) {
      if (p && d2(c, p) > 140 * 140) continue;
      cr.push([c.id, c.sp, +c.x.toFixed(2), +c.y.toFixed(2), +c.z.toFixed(2), +c.yaw.toFixed(2), +c.move.toFixed(2), c.lv, Math.round(c.hp), Math.round(c.max.health), Math.round(c.torpor), Math.round(c.max.torpor),
        c.ko ? 1 : 0, c.tamed || "", c.name || "", c.ko ? Math.floor(c.aff / this.affNeeded(c) * 100) : 0, c.atk > 0 ? 1 : 0, c.hurtT > 0 ? 1 : 0, c.order, c.mounted || "", Math.round(c.food), Math.round(c.max.food), (c.tamed && DATA.SPECIES[c.sp]?.saddle && c.inv?.[DATA.SPECIES[c.sp].saddle] > 0) ? 1 : 0, c.paint ? c.paint.join(",") : "", c.biped ? 1 : 0, (c.tamed && DATA.SPECIES[c.sp]?.platform && c.inv?.[DATA.SPECIES[c.sp].platform] > 0) ? 1 : 0]);
    }
    const co = [];
    for (const c of this.corpses.values()) if (!p || d2(c, p) < 140 * 140) co.push([c.id, c.sp, c.x, c.y, c.z, c.yaw]);
    const pl = [...this.pl.entries()].map(([id, q]) => [id, q.name, q.x, q.y, q.z, q.yaw, q.pitch ?? 0, q.move ?? 0, q.dead ? 1 : 0, q.ride || "", q.hold || "", q.swing ?? 0, q.look || ""]);
    return { t: "w", time: Math.round(this.time), cr, co, pl };
  }
  fullFor() { return { t: "full", st: [...this.st.values()], nodes: [...this.nodes.entries()] }; }
}
export { HERB, CARN, FISH, FOOD };
