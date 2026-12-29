// 全生物の体の設計図 (腰の高さ ≒ 1 で書く。大きさは当たり判定の高さに自動で合わせる)
// 形の型: 獣脚類・鳥脚類・四足恐竜・竜脚類・鳥・翼竜・けもの・類人猿・ワニとトカゲ・カメ・ヘビ・魚と海の生き物・虫とクモ・その他

// ---- 獣脚類 (ティラノなど 2本足の肉食恐竜) ----
function theropod(o = {}) {
  const T = o.tail ?? 2.6, n = o.neck ?? 1, b = o.bulk ?? 1, nl = o.neckUp ?? 1;
  return {
    kind: "walk", pelvis: 4, teeth: o.teeth ?? true, stripes: o.stripes ?? 0.5, stripeFreq: o.stripeFreq, spots: o.spots,
    spine: [[-T, 0.86, 0.025 * b], [-T * 0.74, 0.92, 0.1 * b, 0.13 * b], [-T * 0.5, 0.98, 0.18 * b, 0.24 * b], [-T * 0.25, 1.04, 0.27 * b, 0.36 * b], [0, 1.07, 0.34 * b, 0.46 * b],
      [0.5 * b, 1.04, 0.38 * b, 0.56 * b], [0.5 * b + 0.36 * n, 1.06 + 0.2 * n * nl, 0.24 * b * (o.neckR ?? 1), 0.33 * b * (o.neckR ?? 1)], [0.5 * b + 0.58 * n, 1.08 + 0.38 * n * nl, 0.19 * b * (o.neckR ?? 1), 0.27 * b * (o.neckR ?? 1)]],
    head: { len: o.headLen ?? 0.62, h: o.headH ?? 0.34, w: o.headW ?? 0.22, pitch: o.headPitch ?? 14, tip: o.tip ?? 0.45, taper: o.taper ?? 1.1, beak: o.beak, eye: 0.22, jaw: o.jaw },
    legs: [{ at: 4, style: "digi", r: (o.legR ?? 0.16) * b, x: 0.26 * b, toes: true, sickle: o.sickle, swing: 30, drop: 0.2 }],
    arms: o.arms === 0 ? null : { at: 5, len: o.arms ?? 0.32, r: o.armR ?? 0.05, claws: o.claws ?? 2, clawLen: o.clawLen, feather: o.feather },
    wings: o.wings, extras: o.extras || [],
  };
}
// ---- 鳥脚類 (パラサウロロフス・イグアノドン: 2本でも4本でも歩く草食) ----
function ornitho(o = {}) {
  const s = theropod({ tail: 2.2, neck: 1.2, bulk: 1.05, headLen: 0.5, headH: 0.24, headW: 0.16, tip: 0.55, teeth: false, arms: 0.55, armR: 0.07, claws: 3, beak: 0.12, ...o });
  s.head.pitch = 25; s.legs[0].toes = true; s.stripes = o.stripes ?? 0.7;
  return s;
}
// ---- 四足恐竜 (トリケラ・ステゴ・アンキロ) ----
function quadDino(o = {}) {
  const T = o.tail ?? 1.6, b = o.bulk ?? 1, fh = o.front ?? 0.75;
  return {
    kind: "walk", pelvis: 3, stripes: o.stripes ?? 0.3, spots: o.spots, teeth: false,
    spine: [[-T, 0.6, 0.04 * b], [-T * 0.66, 0.78, 0.14 * b, 0.16 * b], [-T * 0.33, 0.94, 0.28 * b, 0.3 * b], [0, 1.02, 0.46 * b, 0.48 * b], [0.6, 0.96 * (0.5 + fh * 0.6), 0.5 * b, 0.5 * b], [1.05, 0.88 * (0.45 + fh * 0.6), 0.36 * b, 0.4 * b], [1.3, 0.82 * (0.45 + fh * 0.6), 0.24 * b, 0.28 * b]],
    head: { len: o.headLen ?? 0.6, h: o.headH ?? 0.36, w: o.headW ?? 0.28, pitch: o.headPitch ?? 30, tip: 0.35, beak: o.beak ?? 0.1, beakDown: 0.3, eye: 0.3 },
    legs: [{ at: 3, style: "pillar", r: 0.16 * b, x: 0.32 * b, hoof: true, swing: 22 }, { at: 4, style: "front", r: 0.13 * b, x: 0.34 * b, hoof: true, swing: 22, dz: 0.1 }],
    extras: o.extras || [],
  };
}
// ---- 竜脚類 (ブロント・ディプロ・ティタノ) ----
function sauropod(o = {}) {
  const T = o.tail ?? 3.4, N = o.neck ?? 3.0;
  return {
    kind: "walk", pelvis: 4, stripes: 0.35, stripeFreq: 4, teeth: false, tailSway: 0.7,
    spine: [[-T, 0.7, 0.04], [-T * 0.75, 0.82, 0.12], [-T * 0.5, 0.94, 0.24, 0.26], [-T * 0.25, 1.04, 0.38, 0.4], [0, 1.1, 0.55, 0.55], [0.75, 1.05, 0.56, 0.58],
      [0.75 + N * 0.35, 1.05 + N * 0.3 * (o.up ?? 1), 0.26, 0.3], [0.75 + N * 0.7, 1.05 + N * 0.55 * (o.up ?? 1), 0.17, 0.19], [0.75 + N, 1.05 + N * 0.7 * (o.up ?? 1), 0.13, 0.14]],
    head: { len: 0.4, h: 0.2, w: 0.15, pitch: 30, tip: 0.6, eye: 0.35 },
    legs: [{ at: 4, style: "pillar", r: 0.2, x: 0.38, hoof: true, swing: 18 }, { at: 5, style: "pillar", r: 0.18, x: 0.38, hoof: true, swing: 18, dz: 0.05 }],
    extras: o.extras || [],
  };
}
// ---- 鳥 ----
function bird(o = {}) {
  const b = o.bulk ?? 1, n = o.neck ?? 0.6, lf = o.lift ?? 1;
  return {
    kind: "walk", pelvis: 2, stripes: o.stripes ?? 0, teeth: false,
    spine: [[-0.55 * b, 0.95 * b + 0.25, 0.06 * b, 0.05 * b], [-0.35 * b, 1.0 * b + 0.15, 0.3 * b, 0.32 * b], [0, 1.05 * b, 0.42 * b, 0.46 * b], [0.28 * b, 1.12 * b, 0.36 * b, 0.4 * b], [0.4 * b + n * 0.2, 1.2 * b + n * 0.4, 0.16 * b, 0.17 * b], [0.45 * b + n * 0.3, 1.25 * b + n * 0.75, 0.13 * b, 0.13 * b]].map(([z, y, r, ry]) => [z, y - (1 - lf) * 1.0 * b, r, ry]),
    head: { len: o.headLen ?? 0.28, h: o.headH ?? 0.22, w: o.headW ?? 0.18, pitch: o.headPitch ?? -5, tip: 0.6, beak: o.beak ?? 0.25, beakDown: o.beakDown ?? 0.15, jaw: false, eye: 0.35, eyeR: 0.16 },
    legs: [{ at: 2, style: "digi", r: (o.legR ?? 0.06) * b, x: 0.18 * b, toes: true, swing: 32, drop: 0.6 }],
    wings: o.wings ?? { type: "feather", span: 0.5 * b, at: 3, r: 0.05 * b, chord: 0.3 * b, flap: 8 },
    extras: [{ t: "tuft", r: 0.12 * b }, ...(o.extras || [])], fly: o.fly,
  };
}
// ---- 翼竜 (プテラ・ケツァル) と コウモリ ----
function ptero(o = {}) {
  return {
    kind: "walk", pelvis: 1, stripes: 0.2, teeth: o.teeth ?? false,
    spine: [[-0.45, 0.62, 0.03], [0, 0.66, 0.14, 0.16], [0.32, 0.7, 0.16, 0.18], [0.55 + (o.neck ?? 0.4) * 0.5, 0.82 + (o.neck ?? 0.4) * 0.6, 0.07, 0.08], [0.6 + (o.neck ?? 0.4), 0.9 + (o.neck ?? 0.4), 0.06, 0.07]],
    head: { len: o.headLen ?? 0.75, h: o.headH ?? 0.12, w: 0.07, pitch: 10, tip: 0.08, taper: 0.8, eye: 0.15, eyeR: 0.18 },
    legs: [{ at: 1, style: "digi", r: 0.04, x: 0.12, toes: true, swing: 24, drop: 0.4 }],
    wings: { type: "membrane", span: o.span ?? 2.2, at: 2, r: 0.04, chord: o.chord ?? 0.6, flap: o.flap ?? 3.5 },
    extras: o.extras || [], fly: true,
  };
}
// ---- けもの (4本足のほ乳類) ----
function mammal(o = {}) {
  const b = o.bulk ?? 1, L = o.len ?? 1, nk = o.neck ?? 0.5, T = o.tail ?? 0.7;
  return {
    kind: "walk", pelvis: 2, stripes: o.stripes ?? 0, stripeFreq: o.stripeFreq ?? 12, spots: o.spots, teeth: o.teeth ?? false,
    spine: [[-0.55 * L - T, 0.95 - T * 0.4, 0.03 * b], [-0.55 * L - T * 0.4, 1.0, 0.07 * b], [-0.45 * L, 1.05, 0.34 * b, 0.36 * b], [0.1 * L, 1.08, 0.38 * b, 0.4 * b], [0.55 * L, 1.1 * (o.withers ?? 1), 0.36 * b, 0.42 * b],
      [0.55 * L + nk * 0.5, 1.15 + nk * 0.45 * (o.neckUp ?? 1), 0.2 * b * (o.neckR ?? 1), 0.24 * b * (o.neckR ?? 1)], [0.55 * L + nk * 0.8, 1.15 + nk * 0.75 * (o.neckUp ?? 1), 0.16 * b * (o.neckR ?? 1), 0.18 * b * (o.neckR ?? 1)]],
    head: { len: o.headLen ?? 0.45, h: o.headH ?? 0.26, w: o.headW ?? 0.2, pitch: o.headPitch ?? 35, tip: o.tip ?? 0.5, eye: 0.3, jaw: o.jaw },
    legs: [{ at: 2, style: o.rear ?? "digi", r: (o.legR ?? 0.11) * b, x: 0.24 * b, hoof: o.hoof, toes: !o.hoof, swing: 30, drop: 0.3 }, { at: 4, style: "front", r: (o.legR ?? 0.11) * b * 0.95, x: 0.24 * b, hoof: o.hoof, toes: !o.hoof, swing: 30, drop: 0.3 }],
    extras: o.extras || [],
  };
}
// ---- 類人猿・2本足のけもの ----
function ape(o = {}) {
  const b = o.bulk ?? 1;
  return {
    kind: "walk", pelvis: 1, stripes: 0, teeth: false,
    spine: [[-0.15, 0.9, 0.05 * b], [0, 1.0, 0.32 * b, 0.28 * b], [0.05, 1.5, 0.42 * b, 0.32 * b], [0.1, 1.85, 0.38 * b, 0.3 * b], [0.18, 2.0, 0.14 * b, 0.14 * b]],
    head: { len: 0.32 * b, h: 0.3 * b, w: 0.24 * b, pitch: -10, tip: 0.65, eye: 0.45, jaw: true },
    legs: [{ at: 1, style: "pillar", r: 0.13 * b, x: 0.2 * b, toes: true, swing: 26 }],
    arms: { at: 3, len: (o.arms ?? 1.4) * b * 0.75, r: 0.11 * b, claws: 3, clawLen: 0.6, hang: true },
    extras: o.extras || [],
  };
}
// ---- ワニ・トカゲ・両生類 (低くはう) ----
function lizard(o = {}) {
  const L = o.len ?? 1, T = o.tail ?? 1.8, b = o.bulk ?? 1;
  return {
    kind: "walk", pelvis: 3, stripes: o.stripes ?? 0.4, stripeFreq: 14, spots: o.spots ?? 0.2, teeth: o.teeth ?? true, tailSway: 1.6,
    spine: [[-T, 0.32, 0.03 * b], [-T * 0.66, 0.4, 0.12 * b, 0.1 * b], [-T * 0.33, 0.46, 0.24 * b, 0.18 * b], [0, 0.5, 0.36 * b, 0.26 * b], [0.6 * L, 0.52, 0.38 * b, 0.27 * b], [0.95 * L, 0.52, 0.22 * b, 0.18 * b]],
    head: { len: o.headLen ?? 0.8, h: o.headH ?? 0.18, w: o.headW ?? 0.24, pitch: 2, tip: o.tip ?? 0.5, taper: 0.9, eye: 0.25 },
    legs: [{ at: 3, style: "sprawl", r: 0.09 * b, x: 0.3 * b, toes: true, diag: true }, { at: 4, style: "sprawl", r: 0.08 * b, x: 0.3 * b, toes: true }],
    extras: o.extras || [],
  };
}
// ---- ヘビ ----
function snake(o = {}) {
  const sp = [];
  for (let i = 0; i <= 10; i++) { const z = -5 + i * 0.55; sp.push([z, 0.3, 0.07 + 0.28 * Math.sin((i / 10) * Math.PI * 0.85 + 0.1), 0.04 + 0.17 * Math.sin((i / 10) * Math.PI * 0.85 + 0.1)]); }
  return { kind: "swim", pelvis: 5, stripes: 0.6, stripeFreq: 6, spots: 0.4, teeth: true, spine: sp, head: { len: 0.5, h: 0.2, w: 0.24, pitch: 0, tip: 0.5, eye: 0.3 }, legs: [], extras: [] };
}
// ---- 魚・海の生き物 ----
function fish(o = {}) {
  const L = o.len ?? 1, b = o.bulk ?? 1;
  return {
    kind: "swim", pelvis: 2, stripes: o.stripes ?? 0.2, stripeFreq: 6, teeth: o.teeth ?? false,
    spine: [[-1.1 * L, 0.5, 0.03 * b, 0.05 * b], [-0.7 * L, 0.5, 0.12 * b, 0.16 * b], [-0.2 * L, 0.5, 0.26 * b, (o.tall ?? 0.34) * b], [0.3 * L, 0.5, 0.28 * b, (o.tall ?? 0.36) * b], [0.6 * L, 0.5, 0.2 * b, (o.tall ?? 0.28) * b * 0.85]],
    head: { len: o.headLen ?? 0.45 * L, h: o.headH ?? 0.42 * b, w: 0.3 * b, pitch: 0, tip: o.tip ?? 0.35, eye: 0.3, jaw: o.jaw },
    legs: [], fins: { tail: o.tailFin ?? 0.5 * b, tailH: o.tailH, dorsal: o.dorsal ?? 0.3 * b, dorsalAt: 2, side: o.side ?? 0.3 * b, sideAt: 3, side2: o.side2, side2At: 1 },
    extras: o.extras || [],
  };
}
// ---- 長い首の海の生き物 (首長竜) ----
function plesio(o = {}) {
  return {
    kind: "swim", pelvis: 2, stripes: 0.3, teeth: true,
    spine: [[-1.1, 0.5, 0.04], [-0.6, 0.5, 0.2, 0.2], [0, 0.5, 0.42, 0.34], [0.5, 0.5, 0.36, 0.3], [1.0, 0.65, 0.14, 0.14], [1.6, 0.85, 0.1, 0.1]],
    head: { len: 0.4, h: 0.16, w: 0.14, pitch: 0, tip: 0.4, eye: 0.3 },
    legs: [], fins: { tail: 0.1, side: 0.6, sideAt: 3, side2: 0.55, side2At: 1, dorsal: 0 }, extras: [],
  };
}
// ---- 虫・クモ・サソリ ----
function bug(o = {}) {
  const n = o.legs ?? 6, b = o.bulk ?? 1;
  const y0 = o.y ?? 0.26, spine = [[-0.62 * b, y0 + 0.02, 0.06 * b, 0.05 * b], [-0.38 * b, y0 + 0.04, 0.26 * b, 0.22 * b], [-0.08 * b, y0, 0.13 * b, 0.12 * b], [0.12 * b, y0, 0.14 * b, 0.12 * b]];
  const legs = [];
  for (let i = 0; i < n / 2; i++) legs.push({ at: Math.min(3, 2 + (i > 1 ? 1 : 0)), style: "insect", r: 0.025 * b, x: 0.08 * b, dz: (i - (n / 2 - 1) / 2) * 0.07 * b, lean: (i - (n / 2 - 1) / 2) * 0.5, phase: (i % 2) * Math.PI, out: o.out ?? 1 });
  return { kind: "walk", pelvis: 2, stripes: 0.3, spots: 0.2, teeth: false, spine, head: { len: 0.22 * b, h: 0.18 * b, w: 0.2 * b, pitch: 5, tip: 0.6, eye: 0.6, eyeR: 0.2, jaw: false }, legs, wings: o.wings, extras: o.extras || [] };
}
// ---- 長い体の虫 (アースロプレウラ) ----
function centipede() {
  const sp = []; for (let i = 0; i <= 9; i++) sp.push([-2.2 + i * 0.45, 0.32, 0.22, 0.14]);
  const legs = []; for (let i = 1; i < 9; i++) legs.push({ at: i, style: "insect", r: 0.03, x: 0.12, phase: i * 0.7, out: 0.5 });
  return { kind: "walk", pelvis: 4, stripes: 0.8, stripeFreq: 14, spine: sp, head: { len: 0.25, h: 0.16, w: 0.22, pitch: 10, tip: 0.6, jaw: false }, legs, extras: [{ t: "antenna", len: 0.4 }] };
}
// ---- その他 ----
function blobby(o = {}) {   // クラゲ・アンモナイト・カタツムリ・機械
  return { kind: o.kind ?? "bell", pelvis: 1, stripes: 0, spine: [[-0.4, 0.6, 0.1], [0, 0.6, 0.2], [0.3, 0.6, 0.15]], head: { len: 0.1, h: 0.1, w: 0.1, pitch: 0, jaw: false, eyeR: 0.01 }, legs: [], extras: o.extras || [] };
}

const Rex = { tail: 2.3, bulk: 1.15, headLen: 0.78, headH: 0.46, headW: 0.3, arms: 0.22, armR: 0.045, legR: 0.18 };
export const SPECIES3D = {
  // 獣脚類
  "ark:rex": theropod(Rex), "ark:alpha_rex": theropod(Rex),
  "ark:giganotosaurus": theropod({ ...Rex, tail: 3, bulk: 1.1, headLen: 0.85, headH: 0.4, headW: 0.22, extras: [{ t: "sail", from: 3, to: 5, h: 0.08 }] }),
  "ark:carcharodontosaurus": theropod({ ...Rex, headLen: 0.82, headW: 0.23, arms: 0.28 }),
  "ark:acrocanthosaurus": theropod({ ...Rex, bulk: 1.05, headLen: 0.75, headW: 0.22, arms: 0.35, extras: [{ t: "sail", from: 2, to: 6, h: 0.22 }] }),
  "ark:allosaurus": theropod({ bulk: 0.95, headLen: 0.65, headH: 0.32, headW: 0.2, arms: 0.4, extras: [{ t: "horn", at: 0.25, up: 0.45, x: 0.1, len: 0.07, r: 0.04, dir: [0.2, 1, 0], mirror: true }] }),
  "ark:carnotaurus": theropod({ bulk: 0.95, headLen: 0.5, headH: 0.36, headW: 0.24, arms: 0.12, armR: 0.04, tip: 0.6, extras: [{ t: "horn", at: 0.15, up: 0.5, x: 0.12, len: 0.18, r: 0.06, dir: [0.8, 0.8, -0.2], mirror: true }] }),
  "ark:alpha_carnotaurus": theropod({ bulk: 0.95, headLen: 0.5, headH: 0.36, headW: 0.24, arms: 0.12, armR: 0.04, tip: 0.6, extras: [{ t: "horn", at: 0.15, up: 0.5, x: 0.12, len: 0.18, r: 0.06, dir: [0.8, 0.8, -0.2], mirror: true }] }),
  "ark:ceratosaurus": theropod({ bulk: 0.9, headLen: 0.62, arms: 0.3, extras: [{ t: "horn", at: 0.75, up: 0.55, len: 0.14, r: 0.04, dir: [0, 1, 0.2] }] }),
  "ark:cryolophosaurus": theropod({ bulk: 0.85, headLen: 0.55, arms: 0.4, extras: [{ t: "crests", h: 0.16 }] }),
  "ark:dilophosaur": theropod({ bulk: 0.7, tail: 2.2, headLen: 0.42, headH: 0.24, headW: 0.14, arms: 0.4, neck: 1.2, extras: [{ t: "crests", h: 0.12 }, { t: "frill", size: 0.35 }] }),
  "ark:megalosaurus": theropod({ bulk: 1.05, headLen: 0.68, arms: 0.4, stripes: 0.6 }),
  "ark:spino": theropod({ tail: 3, bulk: 1.05, headLen: 0.95, headH: 0.24, headW: 0.16, tip: 0.5, arms: 0.7, armR: 0.08, claws: 3, clawLen: 1.6, extras: [{ t: "sail", from: 2, to: 6, h: 0.9 }, { t: "crest", at: 0.45, len: 0.12 }] }),
  "ark:baryonyx": theropod({ bulk: 0.9, headLen: 0.85, headH: 0.22, headW: 0.14, tip: 0.5, arms: 0.55, armR: 0.07, claws: 3, clawLen: 1.6 }),
  "ark:yutyrannus": theropod({ ...Rex, bulk: 1.05, headLen: 0.65, arms: 0.4, spots: 0.4, extras: [{ t: "mane" }, { t: "crest", at: 0.4, len: 0.15 }] }),
  "ark:raptor": theropod({ tail: 2.4, bulk: 0.6, headLen: 0.45, headH: 0.22, headW: 0.14, arms: 0.5, armR: 0.045, claws: 3, sickle: true, neck: 1.3, feather: true, stripes: 0.7, extras: [{ t: "mane" }] }),
  "ark:alpha_raptor": theropod({ tail: 2.4, bulk: 0.6, headLen: 0.45, headH: 0.22, headW: 0.14, arms: 0.5, armR: 0.045, claws: 3, sickle: true, neck: 1.3, feather: true, stripes: 0.7, extras: [{ t: "mane" }] }),
  "ark:deinonychus": theropod({ tail: 2.5, bulk: 0.6, headLen: 0.48, headH: 0.22, headW: 0.14, arms: 0.55, armR: 0.045, claws: 3, sickle: true, neck: 1.3, feather: true, spots: 0.5, extras: [{ t: "mane" }] }),
  "ark:troodon": theropod({ tail: 2.3, bulk: 0.55, headLen: 0.4, headH: 0.2, headW: 0.14, arms: 0.45, armR: 0.035, neck: 1.4, sickle: true, extras: [] }),
  "ark:compy": theropod({ tail: 2.3, bulk: 0.55, headLen: 0.4, headH: 0.2, headW: 0.12, arms: 0.35, armR: 0.035, neck: 1.4, stripes: 0.8 }),
  "ark:microraptor": theropod({ tail: 2.2, bulk: 0.55, headLen: 0.38, headH: 0.2, headW: 0.12, arms: 0.5, armR: 0.03, neck: 1.3, teeth: false, wings: { type: "feather", span: 1.2, at: 5, r: 0.03, chord: 0.45, flap: 10 } }),
  "ark:gallimimus": theropod({ tail: 2.2, bulk: 0.62, neck: 2.2, neckUp: 1.2, neckR: 0.6, headLen: 0.35, headH: 0.18, headW: 0.12, teeth: false, beak: 0.15, arms: 0.5, armR: 0.035, legR: 0.14, stripes: 0.3 }),
  "ark:oviraptor": theropod({ tail: 1.6, bulk: 0.6, neck: 1.6, neckR: 0.7, headLen: 0.32, headH: 0.25, headW: 0.14, teeth: false, beak: 0.08, arms: 0.45, feather: true, extras: [{ t: "crest", at: 0.4, len: 0.15 }, { t: "tuft", r: 0.2 }] }),
  "ark:gigantoraptor": theropod({ tail: 1.6, bulk: 0.75, neck: 1.9, neckR: 0.7, headLen: 0.36, headH: 0.26, headW: 0.15, teeth: false, beak: 0.12, arms: 0.6, feather: true, extras: [{ t: "crest", at: 0.4, len: 0.18 }, { t: "mane" }] }),
  "ark:therizinosaur": theropod({ tail: 1.8, bulk: 0.95, neck: 1.8, neckR: 0.75, headLen: 0.32, headH: 0.22, headW: 0.14, teeth: false, beak: 0.08, arms: 1.0, armR: 0.08, claws: 3, clawLen: 4, feather: true, extras: [{ t: "mane" }] }),
  // 鳥脚類
  "ark:parasaur": ornitho({ extras: [{ t: "crest", at: 0.35, len: 0.75 }] }),
  "ark:iguanodon": ornitho({ bulk: 1.15, headLen: 0.55, extras: [] }),
  "ark:pegomastax": ornitho({ bulk: 0.7, tail: 1.8, headLen: 0.32, headH: 0.22, beak: 0.1, extras: [{ t: "mane" }] }),
  "ark:pachy": ornitho({ bulk: 0.95, headLen: 0.4, headH: 0.3, extras: [{ t: "dome" }] }),
  // 四足恐竜
  "ark:triceratops": quadDino({ headLen: 0.75, headH: 0.42, headW: 0.34, beak: 0.12, extras: [{ t: "frill", size: 0.75 }, { t: "horn", at: 0.25, up: 0.55, x: 0.14, len: 0.42, r: 0.05, dir: [0.15, 0.7, 1], mirror: true }, { t: "horn", at: 0.82, up: 0.4, len: 0.2, r: 0.05, dir: [0, 1, 0.5] }] }),
  "ark:pachyrhinosaurus": quadDino({ headLen: 0.7, headH: 0.4, headW: 0.32, extras: [{ t: "frill", size: 0.55 }, { t: "dome" }] }),
  "ark:stegosaurus": quadDino({ front: 0.5, tail: 1.9, headLen: 0.4, headH: 0.2, headW: 0.16, beak: 0.06, extras: [{ t: "plates", from: 1, to: 5, size: 0.55, double: true }, { t: "spikes", from: 0, to: 0, len: 0.4, r: 0.05 }] }),
  "ark:kentrosaurus": quadDino({ front: 0.55, tail: 1.8, bulk: 0.8, headLen: 0.4, headH: 0.2, headW: 0.15, extras: [{ t: "plates", from: 3, to: 5, size: 0.3, double: true }, { t: "spikes", from: 0, to: 3, len: 0.45, r: 0.04 }] }),
  "ark:ankylosaurus": quadDino({ front: 0.85, bulk: 1.15, headLen: 0.45, headH: 0.28, headW: 0.34, beak: 0.05, extras: [{ t: "shell", at: 3, r: [0.75, 0.42, 0.95], up: 0.2, dz: 0.2 }, { t: "club", r: 0.22 }, { t: "spikes", from: 1, to: 2, len: 0.18, r: 0.04, side: 1, upw: 0.2 }] }),
  "ark:moschops": quadDino({ front: 1.15, tail: 0.4, bulk: 0.95, headLen: 0.4, headH: 0.32, headW: 0.26, beak: 0, stripes: 0.2 }),
  "ark:lystrosaurus": quadDino({ front: 0.95, tail: 0.3, bulk: 0.9, headLen: 0.35, headH: 0.28, headW: 0.24, beak: 0.06, extras: [{ t: "fangs", len: 0.08 }] }),
  // 竜脚類
  "ark:brontosaurus": sauropod({}), "ark:diplodocus": sauropod({ tail: 3.8, neck: 2.6, up: 0.6 }), "ark:titanosaur": sauropod({ tail: 3.2, neck: 3.4, up: 1.1, extras: [{ t: "spikes", from: 2, to: 5, len: 0.15, r: 0.05, side: 0.2, upw: 1 }] }),
  // 鳥
  "ark:dodo": bird({ bulk: 1.1, lift: 0.62, neck: 0.4, beak: 0.28, beakDown: 0.3, headH: 0.24, wings: { type: "feather", span: 0.28, at: 3, r: 0.05, chord: 0.22 } }),
  "ark:kairuku": bird({ bulk: 1, lift: 0.6, neck: 0.3, beak: 0.25, headPitch: -20, wings: { type: "feather", span: 0.35, at: 3, r: 0.05, chord: 0.18 } }),
  "ark:terrorbird": bird({ bulk: 0.9, neck: 1.0, headLen: 0.45, headH: 0.32, beak: 0.35, beakDown: 0.35, legR: 0.08, wings: { type: "feather", span: 0.4, at: 3, r: 0.04, chord: 0.25 } }),
  "ark:argentavis": bird({ bulk: 1, neck: 0.5, beak: 0.2, beakDown: 0.4, fly: true, wings: { type: "feather", span: 2.6, at: 3, r: 0.06, chord: 0.7, flap: 3 } }),
  "ark:pelagornis": bird({ bulk: 0.9, neck: 0.5, beak: 0.5, fly: true, wings: { type: "feather", span: 2.8, at: 3, r: 0.05, chord: 0.55, flap: 3 } }),
  "ark:ichthyornis": bird({ bulk: 0.8, neck: 0.5, beak: 0.25, fly: true, wings: { type: "feather", span: 1.2, at: 3, r: 0.04, chord: 0.4, flap: 9 } }),
  "ark:hesperornis": bird({ bulk: 0.9, neck: 0.7, beak: 0.3, wings: { type: "feather", span: 0.2, at: 3, r: 0.03, chord: 0.15 } }),
  "ark:archaeopteryx": bird({ bulk: 0.8, neck: 0.5, beak: 0.15, fly: true, wings: { type: "feather", span: 1.1, at: 3, r: 0.04, chord: 0.45, flap: 9 }, extras: [{ t: "tuft", r: 0.18 }] }),
  // 翼竜
  "ark:pteranodon": ptero({ extras: [{ t: "crest", at: 0.1, len: 0.6 }] }),
  "ark:quetzal": ptero({ neck: 1.0, headLen: 0.9, span: 3.2, chord: 0.8, flap: 2.2, extras: [{ t: "crest", at: 0.1, len: 0.3 }] }),
  "ark:tapejara": ptero({ headLen: 0.5, headH: 0.16, span: 2.0, extras: [{ t: "crest", at: 0.6, len: 0.5 }] }),
  "ark:dimorphodon": ptero({ headLen: 0.45, headH: 0.2, span: 1.4, chord: 0.45, flap: 6, teeth: true }),
  "ark:onyc": ptero({ neck: 0.1, headLen: 0.22, headH: 0.18, span: 1.3, chord: 0.6, flap: 7, extras: [{ t: "ears", len: 0.12 }] }),
  // けもの
  "ark:mammoth": mammal({ bulk: 1.3, len: 1.1, neck: 0.3, headLen: 0.45, headH: 0.5, headW: 0.38, legR: 0.13, hoof: true, rear: "pillar", withers: 1.12, tail: 0.3, extras: [{ t: "tusk", len: 0.7, r: 0.06, down: 0.45, curl: 0.75 }, { t: "trunk", len: 0.9 }, { t: "hump", at: 4, h: 0.5 }, { t: "ears", len: 0.12, r: 0.12 }] }),
  "ark:woolly_rhino": mammal({ bulk: 1.2, len: 1.1, neck: 0.3, headLen: 0.55, headH: 0.34, headW: 0.28, hoof: true, rear: "pillar", tail: 0.2, headPitch: 50, extras: [{ t: "horn", at: 0.85, up: 0.4, len: 0.6, r: 0.07, dir: [0, 1, 0.8] }, { t: "horn", at: 0.55, up: 0.45, len: 0.25, r: 0.05, dir: [0, 1, 0.4] }, { t: "hump", at: 4, h: 0.35 }] }),
  "ark:sabertooth": mammal({ len: 1.1, neck: 0.4, headLen: 0.35, headH: 0.28, headW: 0.24, stripes: 0.3, spots: 0.2, tail: 0.3, teeth: true, extras: [{ t: "fangs", len: 0.22 }, { t: "ears", len: 0.06 }] }),
  // ダイアウルフ: 本家の画像を見て (胸が深い・首まわりがふさふさ・脚が長い・太い前足・大きな足・垂れたふさふさの尾・立った耳・黄色い目)
  "ark:direwolf": (() => { const s = mammal({ len: 1.05, bulk: 0.95, neck: 0.42, neckUp: 1.1, headLen: 0.4, headH: 0.29, headW: 0.27, tip: 0.5, teeth: false, legR: 0.12, tail: 0.05, headPitch: 12, extras: [{ t: "ruff", from: 4, r: 1.12 }, { t: "bushytail", len: 0.75, r: 0.11 }, { t: "ears2", len: 0.17, r: 0.07 }, { t: "fangs", len: 0.05 }] });
    s.spine = [[-0.62, 1.0, 0.04], [-0.58, 1.03, 0.08], [-0.45, 1.06, 0.25, 0.27], [0.05, 1.08, 0.28, 0.34], [0.5, 1.15, 0.33, 0.44], [0.72, 1.3, 0.2, 0.24], [0.85, 1.42, 0.17, 0.19]];
    Object.assign(s.head, { eyeCol: [0.85, 0.62, 0.12], nose: [0.35, 0.24, 0.2], eyeR: 0.09, eye: 0.32, taper: 1.7, jawLen: 0.85 });
    s.legs[0].r = 0.115; s.legs[0].thigh = 1.6; s.legs[1].r = 0.125; s.legs[1].thigh = 1.3; s.stripes = 0; return s; })(),
  "ark:hyaenodon": mammal({ len: 1, neck: 0.4, bulk: 0.9, headLen: 0.45, teeth: true, spots: 0.5, extras: [{ t: "ears", len: 0.08 }] }),
  "ark:thylacoleo": mammal({ len: 1.1, neck: 0.35, headLen: 0.38, headH: 0.3, stripes: 0.6, teeth: true, extras: [{ t: "ears", len: 0.06 }] }),
  "ark:castoroides": mammal({ bulk: 1.1, len: 1.0, neck: 0.3, headLen: 0.4, headH: 0.34, legR: 0.1, tail: 0.6, withers: 0.85, extras: [{ t: "fangs", len: 0.08 }, { t: "ears", len: 0.04 }] }),
  "ark:equus": mammal({ bulk: 0.75, len: 1.2, neck: 0.9, neckUp: 1.2, headLen: 0.6, headH: 0.25, headW: 0.16, hoof: true, legR: 0.08, tail: 0.6, extras: [{ t: "mane" }, { t: "ears", len: 0.1 }] }),
  "ark:unicorn": mammal({ bulk: 0.75, len: 1.2, neck: 0.9, neckUp: 1.2, headLen: 0.6, headH: 0.25, headW: 0.16, hoof: true, legR: 0.08, tail: 0.6, extras: [{ t: "mane" }, { t: "ears", len: 0.1 }, { t: "horn", at: 0.3, up: 0.5, len: 0.45, r: 0.04, dir: [0, 0.6, 1] }] }),
  "ark:megaloceros": mammal({ bulk: 0.85, len: 1.2, neck: 0.7, neckUp: 1.1, headLen: 0.5, headH: 0.24, headW: 0.17, hoof: true, legR: 0.08, tail: 0.15, extras: [{ t: "antler", size: 0.7 }, { t: "ears", len: 0.08 }] }),
  "ark:paraceratherium": mammal({ bulk: 1.0, len: 1.2, neck: 1.4, neckUp: 1.0, headLen: 0.6, headH: 0.3, headW: 0.2, hoof: true, legR: 0.12, rear: "pillar", tail: 0.3 }),
  "ark:chalicotherium": mammal({ bulk: 1.1, len: 1.0, neck: 0.6, headLen: 0.5, headH: 0.28, withers: 1.3, legR: 0.12, tail: 0.15 }),
  "ark:daeodon": mammal({ bulk: 1.1, len: 1.1, neck: 0.3, headLen: 0.65, headH: 0.34, headW: 0.24, hoof: true, tail: 0.2, withers: 1.15, teeth: true, extras: [{ t: "mane" }, { t: "ears", len: 0.06 }] }),
  "ark:phiomia": mammal({ bulk: 1.05, len: 0.9, neck: 0.25, headLen: 0.4, headH: 0.36, hoof: true, rear: "pillar", tail: 0.2, extras: [{ t: "trunk", len: 0.3 }, { t: "ears", len: 0.06, r: 0.1 }] }),
  "ark:deinotherium": mammal({ bulk: 1.3, len: 1.1, neck: 0.3, headLen: 0.45, headH: 0.46, headW: 0.36, hoof: true, rear: "pillar", tail: 0.3, extras: [{ t: "tusk", len: 0.5, r: 0.06, down: 1.0, curl: -0.2 }, { t: "trunk", len: 0.75 }, { t: "ears", len: 0.12, r: 0.14 }] }),
  "ark:megatherium": mammal({ bulk: 1.3, len: 1.0, neck: 0.4, headLen: 0.4, headH: 0.3, withers: 1.1, legR: 0.14, tail: 0.3 }),
  "ark:direbear": mammal({ bulk: 1.25, len: 1.0, neck: 0.4, headLen: 0.42, headH: 0.32, headW: 0.28, withers: 1.15, legR: 0.13, tail: 0.1, teeth: true, extras: [{ t: "ears", len: 0.06 }, { t: "hump", at: 4, h: 0.3 }] }),
  "ark:direbear_polar": mammal({ bulk: 1.25, len: 1.0, neck: 0.4, headLen: 0.42, headH: 0.32, headW: 0.28, withers: 1.15, legR: 0.13, tail: 0.1, teeth: true, extras: [{ t: "ears", len: 0.06 }, { t: "hump", at: 4, h: 0.3 }] }),
  "ark:ovis": mammal({ bulk: 1.15, len: 0.9, neck: 0.35, headLen: 0.35, headH: 0.24, hoof: true, legR: 0.07, tail: 0.1, extras: [{ t: "horn", at: 0.1, up: 0.5, x: 0.12, len: 0.25, r: 0.05, dir: [1, 0.3, -0.6], mirror: true }, { t: "ears", len: 0.05 }] }),
  "ark:cat": mammal({ bulk: 0.8, len: 1.0, neck: 0.35, headLen: 0.3, headH: 0.26, tail: 0.8, extras: [{ t: "ears", len: 0.1 }] }),
  "ark:otter": mammal({ bulk: 0.7, len: 1.4, neck: 0.35, headLen: 0.3, headH: 0.22, tail: 0.9, legR: 0.07, withers: 0.9, extras: [{ t: "ears", len: 0.03 }] }),
  "ark:purlovia": mammal({ bulk: 0.75, len: 1.3, neck: 0.3, headLen: 0.4, headH: 0.22, tail: 0.3, teeth: true, stripes: 0.4 }),
  "ark:purlovia_polar": mammal({ bulk: 0.75, len: 1.3, neck: 0.3, headLen: 0.4, headH: 0.22, tail: 0.3, teeth: true, stripes: 0.4 }),
  "ark:doedicurus": mammal({ bulk: 1.2, len: 1.0, neck: 0.15, headLen: 0.3, headH: 0.24, legR: 0.13, rear: "pillar", tail: 0.6, extras: [{ t: "shell", at: 3, r: [0.62, 0.55, 0.9], up: 0.15 }, { t: "club", r: 0.2 }] }),
  "ark:procoptodon": { ...ape({ bulk: 0.9, arms: 0.6 }), head: { len: 0.42, h: 0.24, w: 0.18, pitch: 20, tip: 0.5, eye: 0.3, jaw: true }, extras: [{ t: "ears", len: 0.16 }] },
  "ark:mesopithecus": ape({ bulk: 0.7, arms: 1.1, extras: [{ t: "tuft", r: 0.1 }] }),
  "ark:gigantopithecus": ape({ bulk: 1.1, arms: 1.5 }), "ark:megapithecus": ape({ bulk: 1.3, arms: 1.6 }), "ark:yeti": ape({ bulk: 1.2, arms: 1.5 }),
  // ワニ・トカゲ・両生類
  "ark:sarco": lizard({ len: 1.2, tail: 2.2, headLen: 1.1, headH: 0.16, headW: 0.18, tip: 0.35 }),
  "ark:kaprosuchus": lizard({ len: 1.0, tail: 1.8, headLen: 0.7, headH: 0.22, legsUp: true }),
  "ark:deinosuchus": lizard({ len: 1.2, tail: 2.2, headLen: 0.95, headH: 0.2, headW: 0.26, bulk: 1.15 }),
  "ark:megalania": lizard({ len: 1.1, tail: 1.9, headLen: 0.55, headH: 0.18, headW: 0.18, tip: 0.6, spots: 0.5 }),
  "ark:dimetrodon": lizard({ len: 1.0, tail: 1.4, headLen: 0.5, headH: 0.26, headW: 0.2, extras: [{ t: "sail", from: 2, to: 5, h: 0.8 }] }),
  "ark:beelzebufo": { ...lizard({ len: 0.6, tail: 0.1, bulk: 1.5, headLen: 0.5, headH: 0.3, headW: 0.5, teeth: false, spots: 0.6 }), tailSway: 0 },
  "ark:diplocaulus": lizard({ len: 0.8, tail: 1.2, headLen: 0.35, headH: 0.14, headW: 0.5, teeth: false, extras: [{ t: "horn", at: 0.0, up: 0.1, x: 0.25, len: 0.35, r: 0.08, dir: [1, 0, -0.3], mirror: true }] }),
  "ark:carbonemys": lizard({ len: 0.8, tail: 0.3, bulk: 1.1, headLen: 0.35, headH: 0.2, headW: 0.2, teeth: false, extras: [{ t: "shell", at: 3, r: [0.52, 0.3, 0.62], up: 0.45, dz: 0.25 }] }),
  "ark:archelon": { ...fish({ len: 0.9, bulk: 0.8, tall: 0.22, dorsal: 0, side: 0.7, side2: 0.45, tailFin: 0.05, headLen: 0.35 }), extras: [{ t: "shell", at: 2, r: [0.62, 0.26, 0.8], up: 0.3 }] },
  "ark:titanoboa": snake(),
  // 海
  "ark:megalodon": fish({ len: 1.4, bulk: 1, teeth: true, headLen: 0.6, dorsal: 0.45, tailFin: 0.6, jaw: true }),
  "ark:alpha_megalodon": fish({ len: 1.4, bulk: 1, teeth: true, headLen: 0.6, dorsal: 0.45, tailFin: 0.6, jaw: true }),
  "ark:mosasaurus": { ...fish({ len: 1.6, bulk: 0.9, teeth: true, headLen: 0.9, dorsal: 0.1, side: 0.5, side2: 0.45, tailFin: 0.4, jaw: true }), stripes: 0.3 },
  "ark:alpha_mosasaurus": { ...fish({ len: 1.6, bulk: 0.9, teeth: true, headLen: 0.9, dorsal: 0.1, side: 0.5, side2: 0.45, tailFin: 0.4, jaw: true }), stripes: 0.3 },
  "ark:liopleurodon": fish({ len: 1.1, bulk: 1, teeth: true, headLen: 0.7, dorsal: 0, side: 0.6, side2: 0.55, tailFin: 0.15, jaw: true }),
  "ark:plesiosaur": plesio(),
  "ark:ichthyosaurus": fish({ len: 1.2, bulk: 0.8, headLen: 0.6, tip: 0.2, dorsal: 0.35, tailFin: 0.55 }),
  "ark:basilosaurus": fish({ len: 1.8, bulk: 0.8, headLen: 0.6, dorsal: 0.1, tailFin: 0.5, tailH: true, side: 0.3, jaw: true, teeth: true }),
  "ark:dunkleosteus": fish({ len: 1.1, bulk: 1, headLen: 0.55, headH: 0.5, tip: 0.6, dorsal: 0.25, jaw: true, extras: [{ t: "dome" }] }),
  "ark:leedsichthys": fish({ len: 1.6, bulk: 1.1, headLen: 0.6, tip: 0.8, dorsal: 0.3, tailFin: 0.6, jaw: true }),
  "ark:alpha_leedsichthys": fish({ len: 1.6, bulk: 1.1, headLen: 0.6, tip: 0.8, dorsal: 0.3, tailFin: 0.6, jaw: true }),
  "ark:coelacanth": fish({ len: 1, bulk: 0.9, side2: 0.25, spots: 0.5 }),
  "ark:piranha": fish({ len: 0.8, bulk: 1, tall: 0.55, teeth: true, jaw: true }),
  "ark:salmon": fish({ len: 1.2, bulk: 0.8, teeth: true, jaw: true }),
  "ark:electrophorus": { ...fish({ len: 2.2, bulk: 0.6, tall: 0.24, dorsal: 0, side: 0.12, tailFin: 0.2 }), stripes: 0 },
  "ark:xiphactinus": fish({ len: 1.4, bulk: 0.85, teeth: true, jaw: true, headLen: 0.5, tailFin: 0.6 }),
  "ark:helicoprion": fish({ len: 1.3, bulk: 0.85, headLen: 0.55, jaw: true, dorsal: 0.35, tailFin: 0.5 }),
  "ark:manta": { ...fish({ len: 0.7, bulk: 0.8, tall: 0.12, dorsal: 0, side: 1.1, tailFin: 0.05, headLen: 0.2, tip: 0.8 }), stripes: 0 },
  "ark:angler": fish({ len: 0.9, bulk: 1.3, headLen: 0.6, headH: 0.6, teeth: true, jaw: true, extras: [{ t: "antenna", len: 0.6 }] }),
  "ark:tusoteuthis": { ...fish({ len: 1.6, bulk: 0.8, dorsal: 0, side: 0.4, tailFin: 0 }), extras: [{ t: "tentacles", n: 10, r: 0.15, len: 2.5 }] },
  "ark:alpha_tusoteuthis": { ...fish({ len: 1.6, bulk: 0.8, dorsal: 0, side: 0.4, tailFin: 0 }), extras: [{ t: "tentacles", n: 10, r: 0.15, len: 2.5 }] },
  "ark:ammonite": blobby({ kind: "swim", extras: [{ t: "spiral", r: 0.45 }, { t: "tentacles", n: 8, r: 0.08, len: 0.4 }] }),
  "ark:cnidaria": { ...blobby({ extras: [{ t: "bell", r: 0.5, up: 0.05, flat: 0.6 }, { t: "tentacles", down: true, n: 12, r: 0.32, len: 1.4 }] }), spine: [[-0.05, 1.5, 0.05], [0, 1.5, 0.05], [0.05, 1.5, 0.05]] },
  "ark:trilobite": { ...bug({ legs: 8, out: 0.4, bulk: 1 }), extras: [{ t: "shell", at: 1, r: [0.5, 0.2, 0.75], up: 0.3 }] },
  "ark:eurypterid": { ...bug({ legs: 6, out: 0.6, bulk: 0.9 }), extras: [{ t: "pincers", len: 0.4, r: 0.05 }, { t: "stinger", len: 0.4, r: 0.05 }] },
  "ark:leech": { ...snake(), spine: snake().spine.map(([z, y, r, ry]) => [z * 0.25, 0.1, r * 0.8, ry * 0.5]), teeth: false, head: { len: 0.2, h: 0.1, w: 0.12, jaw: false, eyeR: 0.01 } },
  "ark:leech_diseased": { ...snake(), spine: snake().spine.map(([z, y, r, ry]) => [z * 0.25, 0.1, r * 0.8, ry * 0.5]), teeth: false, head: { len: 0.2, h: 0.1, w: 0.12, jaw: false, eyeR: 0.01 } },
  // 虫・クモ
  "ark:araneo": bug({ legs: 8, bulk: 1, out: 1.1 }),
  "ark:broodmother": bug({ legs: 8, bulk: 1.2, out: 1.2 }),
  "ark:pulmonoscorpius": { ...bug({ legs: 8, bulk: 1, out: 0.7 }), extras: [{ t: "pincers", len: 0.6, r: 0.08 }, { t: "stinger", len: 0.5, r: 0.06 }, { t: "spikes", from: 0, to: 0, len: 0.5, r: 0.05, side: 0, upw: 1 }] },
  "ark:dung_beetle": { ...bug({ legs: 6, bulk: 1, out: 0.8 }), extras: [{ t: "shell", at: 0, r: [0.42, 0.32, 0.55], up: 0.3 }, { t: "horn", at: 0.6, up: 0.4, len: 0.2, r: 0.04, dir: [0, 1, 0.5] }] },
  "ark:titanomyrma": { ...bug({ legs: 6, bulk: 0.9 }), extras: [{ t: "mandible" }, { t: "antenna", len: 0.3 }] },
  "ark:titanomyrma_soldier": { ...bug({ legs: 6, bulk: 0.9, wings: { type: "insect", span: 0.8, at: 2, r: 0.01, chord: 0.25 } }), extras: [{ t: "mandible" }, { t: "antenna", len: 0.3 }], fly: true },
  "ark:giant_bee": { ...bug({ legs: 6, bulk: 0.9, wings: { type: "insect", span: 0.45, at: 2, r: 0.01, chord: 0.16 } }), stripes: 0.9, extras: [{ t: "stinger", len: 0.2, r: 0.04 }, { t: "antenna", len: 0.2 }], fly: true },
  "ark:meganeura": { ...bug({ legs: 6, bulk: 0.7, wings: { type: "insect", span: 1.3, at: 2, r: 0.01, chord: 0.2 } }), spine: [[-1.6, 0.6, 0.06], [-0.8, 0.6, 0.08], [-0.1, 0.6, 0.14], [0.2, 0.6, 0.15]], fly: true },
  "ark:rhyniognatha": { ...bug({ legs: 6, bulk: 1.2, wings: { type: "insect", span: 1.5, at: 2, r: 0.01, chord: 0.35 } }), extras: [{ t: "mandible" }], fly: true },
  "ark:arthropluera": centipede(),
  "ark:achatina": { ...blobby({ kind: "walk", extras: [{ t: "shell", at: 1, r: [0.28, 0.34, 0.36], up: 1.6 }, { t: "antenna", len: 0.3 }] }), spine: [[-0.6, 0.1, 0.1, 0.06], [0, 0.12, 0.2, 0.1], [0.45, 0.14, 0.11, 0.09]] },
  // その他
  "ark:dragon": { ...quadDino({ front: 0.9, tail: 3.2, bulk: 1, headLen: 0.7, headH: 0.3, headW: 0.24, beak: 0 }), teeth: true, wings: { type: "membrane", span: 3.2, at: 4, r: 0.08, chord: 1.4, flap: 2 }, extras: [{ t: "horn", at: 0.1, up: 0.5, x: 0.1, len: 0.4, r: 0.05, dir: [0.3, 0.5, -1], mirror: true }, { t: "spikes", from: 0, to: 5, len: 0.2, r: 0.04, side: 0, upw: 1 }], fly: true },
  "ark:overseer": blobby({ kind: "bell", extras: [{ t: "bell", r: 0.8 }] }),
  "ark:attack_drone": blobby({ kind: "bell", extras: [{ t: "bell", r: 0.35 }] }),
  "ark:defense_unit": blobby({ kind: "bell", extras: [{ t: "bell", r: 0.6 }] }),
};
// 色の決まり (アドオンの画像に無い所)
export const COLOR_FIX = {
  // ダイアウルフは本家の画像の色 (青みのある白・耳の内側と背中に濃い毛)
  "ark:direwolf": { pal: { base: [0.74, 0.79, 0.88], light: [0.9, 0.93, 0.98], dark: [0.38, 0.42, 0.52], accent: [0.55, 0.6, 0.7] } },
  // 本家の写真の色: メガロドン (IMG_7729・7728) 背中が青みの灰色でおなかが白、マンモス (IMG_7713) こげ茶の長い毛、
  // プテラノドン (IMG_7658) 灰色の体と赤茶の翼、ケツァルコアトルス (IMG_7778) 茶色の翼
  "ark:megalodon": { pal: { base: [0.36, 0.43, 0.5], light: [0.9, 0.9, 0.88], dark: [0.2, 0.25, 0.31], accent: [0.28, 0.33, 0.4] } },
  "ark:mammoth": { pal: { base: [0.42, 0.3, 0.2], light: [0.6, 0.48, 0.36], dark: [0.24, 0.16, 0.1], accent: [0.34, 0.24, 0.16] } },
  "ark:pteranodon": { pal: { base: [0.55, 0.52, 0.46], light: [0.8, 0.76, 0.66], dark: [0.3, 0.28, 0.25], accent: [0.5, 0.26, 0.2] } },
  "ark:quetzal": { pal: { base: [0.5, 0.45, 0.4], light: [0.78, 0.72, 0.64], dark: [0.28, 0.24, 0.2], accent: [0.52, 0.34, 0.22] } },
  "ark:alpha_rex": { tint: [0.6, 0.1, 0.1] }, "ark:alpha_raptor": { tint: [0.6, 0.1, 0.1] }, "ark:alpha_carnotaurus": { tint: [0.6, 0.1, 0.1] },
  "ark:alpha_megalodon": { tint: [0.6, 0.1, 0.1] }, "ark:alpha_mosasaurus": { tint: [0.6, 0.1, 0.1] }, "ark:alpha_leedsichthys": { tint: [0.6, 0.1, 0.1] }, "ark:alpha_tusoteuthis": { tint: [0.6, 0.1, 0.1] },
};
