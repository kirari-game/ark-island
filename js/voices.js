// 生き物の鳴き声: 本家の音は使えないので、ブラウザの音 (WebAudio) で似た感じの声を作る
// 声の種類: roar (大型の肉食) / growl (けもの) / screech (小型の恐竜・鳥) / honk (草食の恐竜) / trumpet (象) / bellow (大型草食)
//           moo (牛・サイ) / hiss (は虫類) / chirp (小さな生き物) / caw (鳥) / buzz (虫) / click (クモ・サソリ) / whale (海の大型) / bubble (魚)
let ctx = null, master = null;
export function audioCtx() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination); } catch { return null; } }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}
export function setVolume(v) { audioCtx(); if (master) master.gain.value = v; }

const VOICE = {
  rex: "roar", giga: "roar", alpha_rex: "roar", allo: "roar", carno: "roar", alpha_carnotaurus: "roar", spino: "roar", ceratosaurus: "roar", acrocanthosaurus: "roar", megalosaurus: "roar", yutyrannus: "roar", baryonyx: "roar", cryolophosaurus: "roar",
  raptor: "screech", alpha_raptor: "screech", dilo: "screech", compy: "chirp", troodon: "screech", gallimimus: "screech", oviraptor: "screech", pegomastax: "chirp", microraptor: "screech", terrorbird: "screech", gigantoraptor: "screech", dodo: "chirp", kairuku: "honk", archaeopteryx: "chirp",
  sabertooth: "growl", direwolf: "growl", direbear: "growl", direbear_polar: "growl", thylacoleo: "growl", hyaenodon: "growl", purlovia: "growl", purlovia_polar: "growl", daeodon: "growl", megalania: "hiss", castoroides: "growl", otter: "chirp", cat: "growl", yeti: "growl", gigantopithecus: "growl", megapithecus: "roar", mesopithecus: "chirp", procoptodon: "growl", megatherium: "growl",
  trike: "honk", triceratops: "honk", parasaur: "honk", iguanodon: "honk", stegosaurus: "honk", ankylosaurus: "honk", pachy: "honk", pachyrhinosaurus: "honk", kentrosaurus: "honk", therizinosaur: "honk", moschops: "moo", lystrosaurus: "chirp",
  brontosaurus: "bellow", diplodocus: "bellow", titanosaur: "bellow", paraceratherium: "bellow",
  mammoth: "trumpet", phiomia: "trumpet", deinotherium: "trumpet", woolly_rhino: "moo", doedicurus: "moo", chalicotherium: "moo", megaloceros: "moo", equus: "moo", unicorn: "moo", ovis: "moo",
  sarco: "hiss", kaprosuchus: "hiss", deinosuchus: "hiss", titanoboa: "hiss", dimetrodon: "hiss", carbonemys: "hiss", archelon: "hiss", beelzebufo: "hiss", diplocaulus: "hiss",
  argentavis: "caw", pteranodon: "caw", quetzal: "caw", tapejara: "caw", dimorphodon: "caw", pelagornis: "caw", ichthyornis: "caw", hesperornis: "caw",
  giant_bee: "buzz", meganeura: "buzz", titanomyrma: "buzz", titanomyrma_soldier: "buzz", dung_beetle: "click", arthropluera: "click", araneo: "click", pulmonoscorpius: "click", broodmother: "click", achatina: "bubble", leech: "bubble", leech_diseased: "bubble", trilobite: "click", eurypterid: "click",
  megalodon: "growl", alpha_megalodon: "growl", mosasaurus: "whale", alpha_mosasaurus: "whale", plesiosaur: "whale", basilosaurus: "whale", leedsichthys: "whale", alpha_leedsichthys: "whale", liopleurodon: "whale", ichthyosaurus: "chirp", tusoteuthis: "bubble", alpha_tusoteuthis: "bubble", dunkleosteus: "growl", manta: "bubble",
  angler: "bubble", coelacanth: "bubble", piranha: "bubble", salmon: "bubble", electrophorus: "bubble", ammonite: "bubble", cnidaria: "bubble", xiphactinus: "bubble", helicoprion: "bubble",
};
export function voiceOf(sp) { const k = (sp || "").replace(/^ark:/, ""); return VOICE[k] ?? "growl"; }

// 声の元: 基本の高さ (Hz)、長さ、うなりの量、ノイズの量、音の形
const PRESET = {
  roar: { f: 70, f2: 48, dur: 1.6, noise: 0.55, rough: 0.7, wave: "sawtooth", lp: 900 },
  growl: { f: 110, f2: 80, dur: 0.9, noise: 0.45, rough: 0.8, wave: "sawtooth", lp: 1100 },
  screech: { f: 900, f2: 520, dur: 0.45, noise: 0.25, rough: 0.35, wave: "sawtooth", lp: 4200 },
  honk: { f: 170, f2: 140, dur: 0.8, noise: 0.08, rough: 0.15, wave: "square", lp: 1400 },
  bellow: { f: 58, f2: 44, dur: 2.2, noise: 0.12, rough: 0.25, wave: "sawtooth", lp: 600 },
  trumpet: { f: 420, f2: 640, dur: 1.1, noise: 0.15, rough: 0.2, wave: "sawtooth", lp: 3200 },
  moo: { f: 120, f2: 95, dur: 1.0, noise: 0.1, rough: 0.2, wave: "sawtooth", lp: 900 },
  hiss: { f: 0, dur: 0.9, noise: 1.0, rough: 0, lp: 6000, hp: 1800 },
  chirp: { f: 1500, f2: 2100, dur: 0.18, noise: 0.05, rough: 0.05, wave: "triangle", lp: 6000 },
  caw: { f: 600, f2: 420, dur: 0.5, noise: 0.35, rough: 0.5, wave: "sawtooth", lp: 2800 },
  buzz: { f: 180, f2: 180, dur: 0.7, noise: 0.1, rough: 0.0, wave: "sawtooth", lp: 2400, trem: 38 },
  click: { f: 0, dur: 0.35, noise: 1.0, rough: 0, lp: 5000, hp: 2500, clicks: 6 },
  whale: { f: 140, f2: 70, dur: 2.4, noise: 0.05, rough: 0.05, wave: "sine", lp: 800 },
  bubble: { f: 300, f2: 700, dur: 0.25, noise: 0.0, rough: 0, wave: "sine", lp: 2000 },
};
// 鳴く場面: 待機 (idle)・攻撃 (attack)・痛い (hurt)・倒れる (death)
const MOOD = { idle: { pitch: 1.0, len: 1.0, vol: 0.55 }, attack: { pitch: 1.12, len: 0.85, vol: 1.0 }, hurt: { pitch: 1.35, len: 0.45, vol: 0.8 }, death: { pitch: 0.8, len: 1.5, vol: 0.9 } };

let noiseBuf = null;
function noise(c) { if (noiseBuf) return noiseBuf; const n = c.sampleRate * 2; noiseBuf = c.createBuffer(1, n, c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return noiseBuf; }

/** 鳴き声を鳴らす。size = 体の大きさ (m)、dist = 聞く人までの距離 (m) */
export function playVoice(sp, mood = "idle", size = 2, dist = 0) {
  const c = audioCtx(); if (!c) return;
  const P = PRESET[voiceOf(sp)], M = MOOD[mood] ?? MOOD.idle;
  const vol = M.vol * Math.max(0, 1 - dist / (40 + size * 12)); if (vol < 0.02) return;
  const big = Math.min(2.2, Math.max(0.45, Math.pow(size / 3, -0.35)));   // 大きいほど低い
  const t0 = c.currentTime, dur = P.dur * M.len * (0.85 + Math.random() * 0.3) * Math.min(1.6, Math.max(0.6, Math.pow(size / 3, 0.25)));
  const out = c.createGain(); out.gain.value = 0;
  out.gain.setValueAtTime(0, t0); out.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.08, dur * 0.2)); out.gain.setValueAtTime(vol, t0 + dur * 0.6); out.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = P.lp * big; lp.Q.value = 1.2;
  out.connect(lp); lp.connect(master);
  if (P.f > 0) {
    const f0 = P.f * big * M.pitch * (0.95 + Math.random() * 0.1);
    const o = c.createOscillator(); o.type = P.wave; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(20, (P.f2 ?? P.f) * big * M.pitch), t0 + dur);
    const g = c.createGain(); g.gain.value = 1 - P.noise * 0.5; o.connect(g);
    if (P.rough > 0) {   // うなり (声のざらつき)
      const lfo = c.createOscillator(); lfo.frequency.value = 22 + Math.random() * 18; const lg = c.createGain(); lg.gain.value = f0 * 0.12 * P.rough; lfo.connect(lg); lg.connect(o.frequency); lfo.start(t0); lfo.stop(t0 + dur);
      const o2 = c.createOscillator(); o2.type = P.wave; o2.frequency.setValueAtTime(f0 * 1.5 * 1.01, t0); o2.frequency.exponentialRampToValueAtTime(Math.max(20, (P.f2 ?? P.f) * big * M.pitch * 1.5), t0 + dur);
      const g2 = c.createGain(); g2.gain.value = 0.35 * P.rough; o2.connect(g2); g2.connect(out); o2.start(t0); o2.stop(t0 + dur);
    }
    if (P.trem) { const am = c.createOscillator(); am.frequency.value = P.trem; const ag = c.createGain(); ag.gain.value = 0.5; am.connect(ag); ag.connect(g.gain); am.start(t0); am.stop(t0 + dur); }
    g.connect(out); o.start(t0); o.stop(t0 + dur);
  }
  if (P.noise > 0) {
    const n = c.createBufferSource(); n.buffer = noise(c); const ng = c.createGain(); ng.gain.value = P.noise * 0.6;
    const bp = c.createBiquadFilter(); bp.type = P.hp ? "highpass" : "bandpass"; bp.frequency.value = P.hp ?? (P.f * big * 3 || 1000); bp.Q.value = 0.7;
    n.connect(bp); bp.connect(ng); ng.connect(out);
    if (P.clicks) { ng.gain.value = 0; for (let k = 0; k < P.clicks; k++) { const tk = t0 + k * dur / P.clicks; ng.gain.setValueAtTime(P.noise, tk); ng.gain.setValueAtTime(0, tk + 0.015); } }
    n.start(t0, Math.random()); n.stop(t0 + dur);
  }
}

// 生き物ごとに場面の変わり目で鳴く (攻撃の始まり・痛い・倒れた・ときどき待機)
const last = new Map();
export function tickVoices(list, me, sizeOf, dt) {
  const now = performance.now() / 1000;
  for (const c of list) {
    const k = c.id; let L = last.get(k); if (!L) { L = { atk: c.atk, hurt: c.hurt, ko: c.ko, idle: now + 4 + Math.random() * 16, t: 0 }; last.set(k, L); continue; }
    const d = Math.hypot(c.x - me.x, (c.y ?? 0) - (me.y ?? 0), c.z - me.z), sz = sizeOf(c.sp);
    if (c.ko && !L.ko) playVoice(c.sp, "death", sz, d);
    else if (c.hurt && !L.hurt && now - L.t > 0.6) { playVoice(c.sp, "hurt", sz, d); L.t = now; }
    else if (c.atk && !L.atk && now - L.t > 0.8) { playVoice(c.sp, "attack", sz, d); L.t = now; }
    else if (!c.ko && now > L.idle) { if (d < 60) playVoice(c.sp, "idle", sz, d); L.idle = now + 10 + Math.random() * 25; }
    L.atk = c.atk; L.hurt = c.hurt; L.ko = c.ko;
  }
  if (last.size > 400) for (const k of [...last.keys()].slice(0, 100)) last.delete(k);
}

// 試し聞き用: 別の音の箱 (OfflineAudioContext など) に向けて鳴らす
export function useContext(c) { ctx = c; master = c.createGain(); master.gain.value = 0.5; master.connect(c.destination); noiseBuf = null; }
