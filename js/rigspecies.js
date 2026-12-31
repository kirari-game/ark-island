// 無料モデル (Quaternius, CC0) を ARK の生物に作り変える: 向き・大きさ・体つき(骨の太さ長さ)・色と模様・動き
import { loadRig, mul } from "./rig.js";
import { DATA, loadImage } from "./assets.js";
import { paletteFrom, defaultPal } from "./creature3d.js";
import { COLOR_FIX } from "./species3d.js";
import { mix3, hashf, Mesher, rotXYZ } from "./lit.js";

// 材質の役わり: body 体 / belly お腹 / eye 目 / mouth 口の中 / ivory 歯・爪・角
const ROLES = {
  trex: { Green: "body", LightGreen: "belly", Black: "eye", Red: "mouth", LightYellow: "ivory" },
  velociraptor: { Brown: "body", LightBrown: "belly", Black: "eye" },
  parasaurolophus: { Green: "body", LightGreen: "belly", LightYellow: "belly", Red: "accent" },
  triceratops: { Purple: "body", LightBrown: "belly", Brown: "ivory" },
  apatosaurus: { Brown: "body", LightBrown: "belly", Black: "eye", Material: "body" },
  stegosaurus: { DarkBrown: "body", LightBrown: "belly", Brown: "accent" },
  wolf: { Wolf: "body" }, dog: { Dog: "body" }, cat: { Grey: "body", White: "belly", Pink: "mouth" },
  piranha: { Brown: "body", LightYellow: "belly", Black: "eye", White: "ivory" },
  eagle: { Wings: "body", Beak: "ivory", Head: "belly", Claws: "eye" },
};
// モデルの向き (度): 頭が +z を向くように回す
const YAW = { mc: 180, trex: 0, velociraptor: 0, parasaurolophus: 0, triceratops: 0, apatosaurus: 0, stegosaurus: 0, wolf: -90, dog: -90, cat: -90, piranha: 0, eagle: 0 };

// 種類ごとの作り変え。bones: 骨の名前 → 太さ・長さの倍率 [横, 縦(骨の向き), 奥]
// ARK のティラノ: 頭が大きく深い・首が太い・腕は小さい・胴と太ももが太い
const REX = { Head: [1.28, 1.2, 1.28], Neck: [1.15, 1.0, 1.15], Shoulders: [1.12, 1, 1.12], Torso: [1.1, 1.0, 1.12], "FrontUpLeg.R": [0.75, 0.8, 0.75], "FrontUpLeg.L": [0.75, 0.8, 0.75], "BackUpLeg.R": [1.15, 1, 1.15], "BackUpLeg.L": [1.15, 1, 1.15] };
const REX_COL = [{ base: [0.4, 0.42, 0.36], light: [0.62, 0.6, 0.52], dark: [0.18, 0.19, 0.17], accent: [0.2, 0.24, 0.18] }, { base: [0.48, 0.3, 0.2], light: [0.7, 0.55, 0.42], dark: [0.24, 0.13, 0.08], accent: [0.32, 0.18, 0.1] }, { base: [0.8, 0.8, 0.8], light: [0.92, 0.92, 0.92], dark: [0.55, 0.55, 0.56], accent: [0.78, 0.08, 0.08] }, { base: [0.24, 0.25, 0.26], light: [0.48, 0.46, 0.42], dark: [0.1, 0.1, 0.11], accent: [0.16, 0.17, 0.18] }];
const REX_INF = [{ c: [0, 1000, 350], r: 450, amt: 0.03, clump: 0.1 }];
// ARK のユタラプトル: 頭と首に羽、体は細身で尾が長い
const RAP = { Head: [1.15, 1.1, 1.15], Neck: [1.05, 1.0, 1.05], Torso: [1.25, 1, 1.25], Hips: [1.2, 1, 1.2], "BackUpLeg.R": [1.25, 1, 1.25], "BackUpLeg.L": [1.25, 1, 1.25] };
// 本家の写真 (IMG_8291・IMG_8292): 頭のとさか羽・首から背中の羽・しっぽの先の扇の羽・腕の羽
const RAP_X = [{ t: "quills", bones: ["Head", "Neck"], len: 0.13, n: 7, r: 0.016 }, { t: "quills", bones: ["Shoulders", "Torso", "Hips", "Tail1", "Tail2", "Tail3"], len: 0.07, n: 7, r: 0.014 },
  { t: "fan", bone: "Tail4", tailTip: true, n: 17, len: 0.3, dir: [0, 0.25, -1], spread: [1.5, 0.5, 0], angle: 1.5, r: 0.016 },
  { t: "fan", bone: "FrontLowLeg.R", n: 8, len: 0.16, dir: [-0.4, -1, -0.5], spread: [0, 0.3, 1.3], angle: 1.3, r: 0.015 }, { t: "fan", bone: "FrontLowLeg.L", n: 8, len: 0.16, dir: [0.4, -1, -0.5], spread: [0, 0.3, 1.3], angle: 1.3, r: 0.015 }];
const RAP_INF = [{ c: [0, 430, 330], r: 120, amt: 0.04, clump: 0.9 }];
export const RIG_SPECIES = {
  // ---- ティラノ型 (骨の太さ長さ・ふくらみ・色を種類ごとに変える) ----
  // ティラノ (本家の写真 IMG_7730〜7732): 灰緑の体・赤茶・白に赤・黒っぽい の色、頭が大きい
  "ark:rex": { model: "trex", boneRot: { Hips: [18, 0, 0], Neck: [-14, 0, 0], Tail1: [-8, 0, 0] }, stripes: 0.2, stripeFreq: 1.1, bones: REX, inflate: REX_INF, belly: 0.6, variants: REX_COL, backAcc: 0.85, flankSpots: true },
  "ark:alpha_rex": { model: "trex", stripes: 0.6, stripeFreq: 1.1, bones: REX, inflate: REX_INF, belly: 0.6 },
  "ark:giganotosaurus": { model: "trex", stripes: 0.45, stripeFreq: 1.4, bones: { ...REX, Head: [1.05, 1.35, 1.0], Neck: [0.95, 1.15, 0.95], Tail3: [0.9, 1.15, 0.9], Tail4: [0.9, 1.15, 0.9] }, inflate: REX_INF },
  "ark:carcharodontosaurus": { model: "trex", stripes: 0.6, stripeFreq: 1.6, bones: { ...REX, Head: [1.0, 1.3, 1.0] }, inflate: REX_INF },
  "ark:allosaurus": { model: "trex", stripes: 0.7, stripeFreq: 1.8, extras: [{ t: "horns", bone: "Head", pair: true, len: 0.025, side: 0.035, fwd: 0.03, r: 0.012 }], bones: { Head: [0.95, 1.1, 0.95], Neck: [0.85, 1.2, 0.85], Torso: [0.9, 1, 0.9], "FrontUpLeg.R": [1, 1.2, 1], "FrontUpLeg.L": [1, 1.2, 1] } },
  "ark:megalosaurus": { model: "trex", stripes: 0.5, stripeFreq: 1.3, bones: { Head: [1.0, 1.15, 1.0], "FrontUpLeg.R": [1.1, 1.3, 1.1], "FrontUpLeg.L": [1.1, 1.3, 1.1] } },
  "ark:acrocanthosaurus": { model: "trex", stripes: 0.5, stripeFreq: 1.2, bones: { Head: [0.95, 1.2, 0.95], Torso: [0.95, 1, 0.95] }, seat: "Torso", seatShift: 120, extras: [{ t: "sail", bones: ["Tail2", "Tail1", "Back", "Hips"], h: 0.1 }] },
  "ark:yutyrannus": { model: "trex", stripes: 0.2, fur: 0.8, bones: { ...REX, Head: [1.0, 1.1, 1.0] }, inflate: [...REX_INF, { c: [0, 1200, 700], r: 380, amt: 0.07, clump: 0.9 }], extras: [{ t: "quills", bones: ["Head", "Neck", "Shoulders", "Torso", "Hips"], len: 0.07, n: 5 }] },
  // スピノサウルス (本家の写真 IMG_7737): ワニのような細長い口・大きな腕・背中に高い帆 (緑に白い筋)
  "ark:spino": { model: "trex", stripes: 0.55, stripeFreq: 2.2, belly: 0.6, bones: { Head: [0.72, 1.75, 0.72], Neck: [0.85, 1.35, 0.85], Torso: [0.95, 1.05, 0.95], "FrontUpLeg.R": [1.25, 1.7, 1.25], "FrontUpLeg.L": [1.25, 1.7, 1.25], "FrontLowLeg.R": [1.2, 1.4, 1.2], "FrontLowLeg.L": [1.2, 1.4, 1.2], Tail2: [0.9, 1.1, 0.9], Tail3: [0.85, 1.15, 0.85] },
    seat: "Torso", seatShift: 140, extras: [{ t: "sail", bones: ["Tail2", "Tail1", "Hips", "Torso"], h: 0.27, stripes: true }],
    variants: [{ base: [0.24, 0.36, 0.2], light: [0.6, 0.66, 0.5], dark: [0.12, 0.18, 0.1], accent: [0.82, 0.84, 0.76] }, { base: [0.5, 0.34, 0.2], light: [0.75, 0.62, 0.45], dark: [0.25, 0.15, 0.08], accent: [0.85, 0.6, 0.3] }, { base: [0.36, 0.4, 0.44], light: [0.7, 0.72, 0.74], dark: [0.18, 0.2, 0.22], accent: [0.75, 0.3, 0.25] }] },
  // ---- ラプトル型 ----
  "ark:raptor": { model: "velociraptor", belly: 0.45, stripes: 0.75, stripeFreq: 2.6, bones: RAP, inflate: RAP_INF, extras: RAP_X },
  "ark:alpha_raptor": { model: "velociraptor", belly: 0.45, stripes: 0.75, stripeFreq: 2.6, bones: RAP, inflate: RAP_INF, extras: RAP_X },
  "ark:deinonychus": { model: "velociraptor", stripes: 0.3, fur: 0.5, bones: { ...RAP, Head: [1.05, 1.05, 1.05] }, inflate: RAP_INF, extras: [{ t: "quills", bones: ["Head", "Neck", "Shoulders", "Torso", "Back", "Tail1"], len: 0.06, n: 5 }] },
  "ark:troodon": { model: "velociraptor", stripes: 0.5, stripeFreq: 3, bones: { Head: [1.15, 1.05, 1.15], Neck: [0.85, 1.2, 0.85] } },
  "ark:compy": { model: "velociraptor", stripes: 0.8, stripeFreq: 3, bones: { Head: [1.1, 1.0, 1.1], Neck: [0.85, 1.2, 0.85] } },
  "ark:dilophosaur": { model: "velociraptor", stripes: 0.7, stripeFreq: 2, bones: { Head: [1.1, 1.0, 1.1], Neck: [0.9, 1.3, 0.9] }, extras: [{ t: "crests", bone: "Head", len: 0.09, h: 0.07 }, { t: "frill", bone: "Neck", size: 0.12 }] },
  // ---- パラサウロロフス型 ----
  // パラサウロロフス (本家の図鑑と写真 2枚): がっしりした体・後ろにのびるとさか・頭から尾まで赤いトゲの列・緑の体に黄色いおなか
  "ark:parasaur": { model: "parasaurolophus", stripes: 0.35, stripeFreq: 1.6, belly: 0.75, snout: { start: 0.3, len: 0.22, drop: 0.05, taper: -0.1, recolor: 0.2 }, inflate: [{ c: [0, 300, 80], r: 230, amt: 0.07 }, { c: [0, 330, -120], r: 200, amt: 0.05 }],
    bones: { Torso: [1.35, 1, 1.35], Hips: [1.3, 1, 1.3], Shoulders: [1.25, 1, 1.25], Neck: [1.2, 1, 1.2], Head: [1.3, 1.22, 1.3], "BackUpLeg.R": [1.35, 1, 1.35], "BackUpLeg.L": [1.35, 1, 1.35], "BackLowLeg.R": [1.25, 1, 1.25], "BackLowLeg.L": [1.25, 1, 1.25], "FrontUpLeg.R": [1.2, 1, 1.2], "FrontUpLeg.L": [1.2, 1, 1.2], Tail1: [1.3, 0.9, 1.3], Tail2: [1.25, 0.88, 1.25], Tail3: [1.15, 0.85, 1.15], Tail4: [1.05, 0.85, 1.05] },
    extras: [{ t: "ridge", bones: ["Neck", "Shoulders"], dir: [0, 0.2, -1], n: 10, len: 0.03, r: 0.011 }, { t: "quills", bones: ["Hips", "Tail1", "Tail2", "Tail3", "Tail4"], n: 8, step: 0.016, len: 0.03, r: 0.011, ymax: 0.4 }],
    variants: [{ base: [0.36, 0.42, 0.2], light: [0.74, 0.7, 0.4], dark: [0.2, 0.24, 0.1], accent: [0.72, 0.16, 0.1] }, { base: [0.66, 0.48, 0.22], light: [0.86, 0.72, 0.42], dark: [0.38, 0.24, 0.1], accent: [0.74, 0.14, 0.1] }, { base: [0.2, 0.3, 0.18], light: [0.48, 0.58, 0.36], dark: [0.1, 0.16, 0.1], accent: [0.86, 0.45, 0.16] }] },
  "ark:iguanodon": { model: "parasaurolophus", stripes: 0.4, stripeFreq: 1.4, bones: { Torso: [1.25, 1, 1.25], Hips: [1.2, 1, 1.2], Neck: [1.1, 0.8, 1.1] }, noCrest: true },
  // ---- トリケラ・ステゴ・竜脚類 ----
  // トリケラトプス (本家の写真 3枚): がっしりした体・大きな頭・ふちにトゲのあるえり・長い角2本と短い鼻の角・黒っぽいくちばし
  "ark:triceratops": { model: "triceratops", ivory: [0.78, 0.64, 0.42], stripes: 0.3, stripeFreq: 1.4, belly: 0.55, snout: { start: 0.15, len: 0.85, drop: 0.1, taper: 0.22 }, boneRot: { Neck: [-16, 0, 0], Head: [-6, 0, 0] }, frill: { region: [600, 300, 690], scale: 1.35, spikes: 9, len: 0.07, r: 0.016 },
    bones: { Torso: [1.3, 1, 1.3], Hips: [1.25, 1, 1.25], Shoulders: [1.25, 1, 1.25], Head: [1.1, 1.06, 1.1], Neck: [1.2, 1, 1.2], "FrontUpLeg.R": [1.3, 0.9, 1.3], "FrontUpLeg.L": [1.3, 0.9, 1.3], "FrontLowLeg.R": [1.25, 0.9, 1.25], "FrontLowLeg.L": [1.25, 0.9, 1.25], "BackUpLeg.R": [1.3, 0.92, 1.3], "BackUpLeg.L": [1.3, 0.92, 1.3], "BackLowLeg.R": [1.25, 0.92, 1.25], "BackLowLeg.L": [1.25, 0.92, 1.25], Tail1: [1.15, 0.9, 1.15], Tail2: [1.1, 0.85, 1.1] },
    variants: [{ base: [0.66, 0.42, 0.2], light: [0.82, 0.66, 0.4], dark: [0.36, 0.2, 0.1], accent: [0.3, 0.2, 0.12] }, { base: [0.4, 0.5, 0.26], light: [0.68, 0.72, 0.48], dark: [0.2, 0.26, 0.13], accent: [0.22, 0.22, 0.17] }, { base: [0.6, 0.62, 0.36], light: [0.84, 0.82, 0.58], dark: [0.32, 0.34, 0.18], accent: [0.16, 0.2, 0.28] }] },
  // ステゴ (本家の写真 IMG_7659): 白っぽい灰色の体、背中の板は大きな葉の形で茶色
  "ark:stegosaurus": { model: "stegosaurus", stripes: 0.15, stripeFreq: 1.2, belly: 0.5, bones: { Hips: [1.15, 1, 1.15], Torso: [1.12, 1, 1.12], Head: [0.9, 0.95, 0.9] },
    variants: [{ base: [0.72, 0.7, 0.62], light: [0.86, 0.84, 0.76], dark: [0.48, 0.46, 0.4], accent: [0.66, 0.5, 0.32] }, { base: [0.55, 0.6, 0.45], light: [0.78, 0.8, 0.66], dark: [0.32, 0.36, 0.26], accent: [0.72, 0.42, 0.2] }, { base: [0.62, 0.5, 0.4], light: [0.82, 0.72, 0.6], dark: [0.36, 0.28, 0.2], accent: [0.5, 0.3, 0.2] }, { base: [0.46, 0.48, 0.56], light: [0.72, 0.72, 0.78], dark: [0.26, 0.27, 0.32], accent: [0.78, 0.36, 0.3] }],
    accentPlates: true },
  "ark:kentrosaurus": { model: "stegosaurus", stripes: 0.5, stripeFreq: 1.8, bones: { Torso: [0.9, 1, 0.9], Head: [0.9, 0.9, 0.9] } },
  // ブロント (本家の写真 IMG_7734): 首を高く上げる・茶色/灰色/緑
  "ark:brontosaurus": { model: "apatosaurus", stripes: 0.3, stripeFreq: 0.7, belly: 0.5, bones: { Torso: [1.15, 1, 1.15], Hips: [1.1, 1, 1.1], Shoulders: [1.25, 1, 1.25], Neck: [1.55, 1, 1.55], Head: [1.2, 1.05, 1.2] }, inflate: [{ c: [-40, 800, 560], r: 300, amt: 0.06, clump: 0.1 }, { c: [-60, 840, 1000], r: 260, amt: 0.05, clump: 0.1 }, { c: [-75, 920, 1450], r: 230, amt: 0.04, clump: 0.1 }], boneRot: { Shoulders: [15, 0, 0], Neck: [32, 0, 0], Head: [-38, 0, 0] },
    variants: [{ base: [0.42, 0.34, 0.26], light: [0.62, 0.55, 0.45], dark: [0.24, 0.18, 0.13], accent: [0.3, 0.22, 0.16] }, { base: [0.45, 0.45, 0.42], light: [0.66, 0.65, 0.6], dark: [0.25, 0.25, 0.24], accent: [0.32, 0.32, 0.3] }, { base: [0.4, 0.5, 0.3], light: [0.62, 0.68, 0.5], dark: [0.22, 0.3, 0.16], accent: [0.3, 0.38, 0.2] }] },
  "ark:diplodocus": { model: "apatosaurus", stripes: 0.5, stripeFreq: 0.9, bones: { Torso: [0.9, 1, 0.9], Tail3: [0.9, 1.2, 0.9], Tail4: [0.9, 1.25, 0.9], Tail5: [0.9, 1.3, 0.9] } },
  "ark:titanosaur": { model: "apatosaurus", stripes: 0.3, stripeFreq: 0.6, bones: { Torso: [1.25, 1, 1.25], Hips: [1.2, 1, 1.2], Neck: [1.1, 1.2, 1.1] } },
  // ---- けもの ----
  "ark:hyaenodon": { model: "dog", stripes: 0, fur: 0.6, bones: { "Bone.003": [1.15, 1.1, 1.15], "Bone.002": [1.15, 1, 1.15] } },
  // ダイアウルフ (本家の写真 IMG_7630 を見て): 首から胸の毛がふさふさ・頭が大きい・脚と足が太い・しっぽが太い
  // サーベルタイガー (本家の図鑑 IMG_7714・写真 IMG_7715): がっしりした体・短いしっぽ・上あごから下に長い牙
  "ark:sabertooth": { model: "cat", stripes: 0.75, stripeFreq: 2.8, fur: 0.35, seat: "Bone.001", seatShift: 60, belly: 0.7,
    eyes: { bone: "Bone.003", h: 0.4, gap: 0.5, size: 0.08, tilt: 10 }, nose: { bone: "Bone.003", r: 0.026, col: [0.3, 0.22, 0.2] }, fangs: { len: 0.075, r: 0.011, back: 0.2, gap: 0.24 },
    bones: { "Bone": [1.3, 1.0, 1.3], "Bone.001": [1.35, 1.12, 1.35], "Bone.002": [1.4, 1.0, 1.45], "Bone.003": [1.2, 1.1, 1.15], "Bone.014": [1.3, 1, 1.3], "Bone.017": [1.3, 1, 1.3], "Bone.015": [1.25, 1, 1.25], "Bone.018": [1.25, 1, 1.25], "Bone.016": [1.3, 1, 1.3], "Bone.019": [1.3, 1, 1.3], "Bone.008": [1.25, 1, 1.25], "Bone.011": [1.25, 1, 1.25], "Bone.009": [1.15, 1, 1.15], "Bone.012": [1.15, 1, 1.15], "Bone.004": [1.25, 1, 1.25], "Bone.005": [1.2, 1.05, 1.2], "Bone.006": [1.1, 1.05, 1.1], "Bone.007": [1.0, 1.0, 1.0] }, boneRot: { "Bone.004": [-35, 0, 0] },
    inflate: [{ c: [150, 330, -31], r: 140, amt: 0.05, clump: 0.2, ymin: 250 }],
    variants: [{ base: [0.55, 0.45, 0.3], light: [0.8, 0.72, 0.58], dark: [0.25, 0.2, 0.13] }, { base: [0.4, 0.4, 0.38], light: [0.7, 0.7, 0.68], dark: [0.18, 0.18, 0.17] }, { base: [0.62, 0.4, 0.22], light: [0.86, 0.7, 0.52], dark: [0.3, 0.17, 0.08] }, { base: [0.3, 0.26, 0.22], light: [0.55, 0.5, 0.44], dark: [0.12, 0.1, 0.08] }] },
  "ark:direwolf": { model: "wolf", stripes: 0, fur: 0.7, face: {}, socks: 0.27, seat: "Bone.001", seatShift: 80,
    eyes: { bone: "Bone.003", h: 0.34, gap: 0.47, size: 0.09, tilt: 15 }, nose: { bone: "Bone.003", r: 0.024, col: [0.42, 0.29, 0.26] },
    bones: { "Bone": [1.12, 1, 1.12], "Bone.001": [1.12, 1, 1.12], "Bone.002": [1.12, 1.0, 1.15], "Bone.003": [1.06, 1.04, 1.06], "Bone.014": [1.12, 1, 1.12], "Bone.017": [1.12, 1, 1.12], "Bone.015": [1.12, 1, 1.12], "Bone.018": [1.12, 1, 1.12], "Bone.016": [1.2, 1, 1.2], "Bone.019": [1.2, 1, 1.2] },
    // 首まわりの毛を少しだけ (狼の形はそのまま)
    inflate: [{ c: [205, 330, -31], r: 115, amt: 0.065, clump: 0.35, ymin: 300 }, { c: [110, 300, -31], r: 120, amt: 0.04, clump: 0.3, ymin: 270 }, { c: [-410, 230, -31], r: 120, amt: 0.04, clump: 0.2 }],
    // 色の種類: 本家の写真の白っぽい青・茶色 (2枚目の写真)・灰色・黒
    variants: [null, { base: [0.66, 0.53, 0.36], light: [0.86, 0.78, 0.62], dark: [0.32, 0.23, 0.14] }, { base: [0.52, 0.53, 0.55], light: [0.82, 0.82, 0.83], dark: [0.25, 0.25, 0.27] }, { base: [0.2, 0.19, 0.19], light: [0.45, 0.43, 0.42], dark: [0.08, 0.08, 0.08] }],
    eye: [0.85, 0.62, 0.12] },
  "ark:piranha": { model: "piranha", stripes: 0.2, swim: true },
  // ---- マイクラ版で作ったモデル (本家の写真に合わせて作った形) を、なめらかな立体にして使う ----
  "ark:mammoth": { model: "mc_mammoth", yaw: 180, seat: "body" },
  // アルゲンタヴィス (本家の図鑑 IMG_7634): オレンジから赤茶の羽、羽の先は濃い
  "ark:argentavis": { model: "eagle", fly: true, stripes: 0.2, variants: [{ base: [0.72, 0.42, 0.22], light: [0.86, 0.66, 0.46], dark: [0.38, 0.18, 0.1], accent: [0.62, 0.22, 0.12] }, { base: [0.44, 0.32, 0.24], light: [0.75, 0.68, 0.6], dark: [0.2, 0.14, 0.1], accent: [0.3, 0.2, 0.14] }, { base: [0.3, 0.28, 0.27], light: [0.85, 0.84, 0.82], dark: [0.12, 0.12, 0.12], accent: [0.2, 0.2, 0.2] }] },
};

// マイクラ版のモデルから作った立体がある生き物 (tools/mc2m3d.py で作る)
// 目の板が無いマイクラ版のモデルの目 (up = 高さの割合、fwd = 前からの割合、size = 高さに対する大きさ)
const EYE_AUTO = {
  achatina: [{ bone: "head", up: 0.85, fwd: 0.2, size: 0.16 }],
  giant_bee: [{ bone: "head", up: 0.55, fwd: 0.5, size: 0.18, col: [0.06, 0.05, 0.04] }],
  pulmonoscorpius: [{ bone: "body", dir: "front", up: 0.92, x: 0.12, size: 0.05, col: [0.04, 0.03, 0.03] }],
};
export const MC_MODELS = ["achatina", "alpha_carnotaurus", "alpha_leedsichthys", "alpha_megalodon", "alpha_mosasaurus", "alpha_tusoteuthis", "ammonite", "angler", "ankylosaurus", "araneo", "archaeopteryx", "archelon", "argentavis", "arthropluera", "attack_drone", "baryonyx", "basilosaurus", "beelzebufo", "broodmother", "carbonemys", "carnotaurus", "castoroides", "cat", "ceratosaurus", "chalicotherium", "cnidaria", "coelacanth", "cryolophosaurus", "daeodon", "defense_unit", "deinosuchus", "deinotherium", "dimetrodon", "dimorphodon", "diplocaulus", "direbear", "direbear_polar", "dodo", "doedicurus", "dragon", "dung_beetle", "dunkleosteus", "electrophorus", "equus", "eurypterid", "gallimimus", "giant_bee", "gigantopithecus", "gigantoraptor", "helicoprion", "hesperornis", "ichthyornis", "ichthyosaurus", "kairuku", "kaprosuchus", "leech", "leech_diseased", "leedsichthys", "liopleurodon", "lystrosaurus", "mammoth", "manta", "megalania", "megaloceros", "megalodon", "meganeura", "megapithecus", "megatherium", "mesopithecus", "microraptor", "mosasaurus", "moschops", "onyc", "otter", "overseer", "oviraptor", "ovis", "pachy", "pachyrhinosaurus", "paraceratherium", "pegomastax", "pelagornis", "phiomia", "plesiosaur", "procoptodon", "pteranodon", "pulmonoscorpius", "purlovia", "purlovia_polar", "quetzal", "rhyniognatha", "sabertooth", "salmon", "sarco", "spino", "stegosaurus", "tapejara", "terrorbird", "therizinosaur", "thylacoleo", "titanoboa", "titanomyrma", "titanomyrma_soldier", "trilobite", "tusoteuthis", "unicorn", "woolly_rhino", "xiphactinus", "yeti"];
// ステゴ・スピノ・サーベルタイガー・アルゲンタヴィスはマイクラ版の形の方が本家に近いので、こちらを使う
for (const nm of ["stegosaurus", "spino", "sabertooth", "argentavis", "allosaurus", "woolly_rhino", "direbear", "megaloceros", "thylacoleo", "carnotaurus", "baryonyx", "therizinosaur", "gigantopithecus", "castoroides"]) RIG_SPECIES["ark:" + nm] = { model: "mc_" + nm, yaw: 180, seat: "body" };
for (const nm of MC_MODELS) if (!RIG_SPECIES["ark:" + nm]) RIG_SPECIES["ark:" + nm] = { model: "mc_" + nm, yaw: 180, seat: "body" };
const cache = new Map();
export async function rigModel(lit, sp, raw = false, variant = 0, paint = null) {
  const cfg = RIG_SPECIES[sp]; if (!cfg) return null;
  const rig = await loadRig(cfg.model);
  if (rig.meta.vcol) { const S = DATA.SPECIES[sp] || {}; cfg.fly ??= !!S.flyer; cfg.swim ??= !!S.swim; }
  const roles = ROLES[cfg.model] || {};
  // 色: アドオンの絵の色 (または本家の写真から決めた色)
  let pal = defaultPal();
  try { const d = await (await fetch(`assets/ent/${sp.replace("ark:", "")}.json`)).json(); pal = paletteFrom(await loadImage("assets/" + d.tex)); } catch {}
  const fx = COLOR_FIX[sp]; if (fx?.pal) Object.assign(pal, fx.pal); if (fx?.tint) for (const k of ["base", "dark", "accent"]) pal[k] = pal[k].map((v, i) => v * 0.6 + fx.tint[i] * 0.4);
  pal = applyPaint(variantPal(pal, variant, cfg.variants), paint);
  // 骨の倍率
  const bs = {}; for (const [n, v] of Object.entries(cfg.bones || {})) if (rig.idx[n] != null) bs[rig.idx[n]] = v;
  // 向きと大きさ: 立ち止まりの最初の姿で測る
  const idle = rig.has("idle") ? "idle" : Object.keys(rig.clips)[0];
  const rot0 = {}; for (const [nm, r] of Object.entries(cfg.boneRot || {})) if (rig.idx[nm] != null) { const R = rotXYZ(r[0], r[1], r[2]); rot0[rig.idx[nm]] = new Float32Array([R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0, 0, 0, 0, 1]); }
  const S0 = rig.pose([{ name: idle, t: 0, w: 1 }], bs, (i) => rot0[i]);
  const V = rig.verts, n = V.length / 12;
  // 色ちがい (マイクラ版の _c1 _c2 のテクスチャ)
  let vcolArr = null;
  if (rig.meta.vcol && variant) { const keys = Object.keys(rig.meta.variants || {}); const k = keys[(variant - 1) % Math.max(1, keys.length + 1)]; if (k && variant <= keys.length) try { const U = new Float32Array(await (await fetch("assets/m3d/" + rig.meta.variants[k])).arrayBuffer()); if (rig.index) { vcolArr = new Float32Array(rig.index.length * 3); rig.index.forEach((j, t) => { vcolArr[t * 3] = U[j * 3]; vcolArr[t * 3 + 1] = U[j * 3 + 1]; vcolArr[t * 3 + 2] = U[j * 3 + 2]; }); } else vcolArr = U; } catch {} }
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  const P = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const o = i * 12, b0 = V[o + 9] | 0, b1 = V[o + 10] | 0, w = V[o + 11];
    for (let k = 0; k < 3; k++) {
      const m0 = b0 * 16, m1 = b1 * 16;
      const a = S0[m0 + k] * V[o] + S0[m0 + 4 + k] * V[o + 1] + S0[m0 + 8 + k] * V[o + 2] + S0[m0 + 12 + k];
      const c = S0[m1 + k] * V[o] + S0[m1 + 4 + k] * V[o + 1] + S0[m1 + 8 + k] * V[o + 2] + S0[m1 + 12 + k];
      P[i * 3 + k] = a * w + c * (1 - w); mn[k] = Math.min(mn[k], P[i * 3 + k]); mx[k] = Math.max(mx[k], P[i * 3 + k]);
    }
  }
  const yawD = (cfg.yaw ?? YAW[cfg.model] ?? 0) * Math.PI / 180, cy = Math.cos(yawD), sy = Math.sin(yawD);
  const Ph = DATA.PHYS[sp] || {};
  const targetH = Ph.h || 2, hRaw = mx[1] - mn[1], s = targetH / Math.max(1e-6, hRaw);
  const cx0 = (mn[0] + mx[0]) / 2, cz0 = (mn[2] + mx[2]) / 2;
  // N = 回転・大きさ・床に立たせる
  const N = new Float32Array([cy * s, 0, -sy * s, 0, 0, s, 0, 0, sy * s, 0, cy * s, 0, 0, -mn[1] * s, 0, 1]);
  const T0 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -cx0, 0, -cz0, 1]);
  const Nn = mul(N, T0);
  // 色を塗る (立った姿の位置で模様を決める)
  const out = new Float32Array(V);
  let extraGeo = null;
  // 形を変える: 骨のまわりをふくらませる (毛のふさふさ・筋肉)。毛は房になるように少しでこぼこ
  for (const inf of cfg.inflate || []) {
    const amt = inf.amt * hRaw;
    for (let i = 0; i < n; i++) {
      const o = i * 12;
      const dd = Math.hypot(V[o] - inf.c[0], V[o + 1] - inf.c[1], V[o + 2] - inf.c[2]) / inf.r;
      if (dd >= 1) continue;
      let ww = 0.5 + 0.5 * Math.cos(dd * Math.PI);
      if (inf.ymin != null && V[o + 1] < inf.ymin) ww *= Math.max(0, 1 - (inf.ymin - V[o + 1]) / 40);
      const x = V[o] / hRaw, y = V[o + 1] / hRaw, z = V[o + 2] / hRaw;
      const cl = 1 + (inf.clump ?? 0) * (Math.sin(x * 47 + y * 31) * Math.sin(y * 53 - z * 37) * 0.6 + Math.sin(z * 71 + x * 29) * 0.4);
      const d = amt * ww * Math.max(0.2, cl);
      out[o] += V[o + 3] * d; out[o + 1] += V[o + 4] * d; out[o + 2] += V[o + 5] * d;
    }
  }
  // 鼻先をのばす (トリケラ・パラサウロロフスなど): 頭の骨の前の部分だけを前へのばし、少し下げて細くする
  let ROV = null;
  if (cfg.snout) {
    const f = cfg.snout, hb = rig.idx[f.bone ?? "Head"], FXr = Math.abs(cfg.yaw ?? YAW[cfg.model] ?? 0) === 90 ? 0 : 2, SXr = 2 - FXr;
    const G = invert(rig.bind[hb]), z0h = G[12 + FXr];
    const hw = (o) => ((V[o + 9] | 0) === hb ? V[o + 11] : 0) + ((V[o + 10] | 0) === hb ? 1 - V[o + 11] : 0);
    let tipZ = -1e9, midS = 0, nm = 0;
    for (let i = 0; i < n; i++) { const o = i * 12; if (hw(o) > 0.6) { tipZ = Math.max(tipZ, V[o + FXr]); midS += V[o + SXr]; nm++; } }
    midS /= Math.max(1, nm);
    const L = tipZ - z0h, zs = z0h + L * (f.start ?? 0.3);
    const isIv = (o) => (roles[rig.meta.mats[V[o + 6] | 0]] || "body") === "ivory";
    const D = new Float32Array(n * 3), base = [];
    for (let i = 0; i < n; i++) {
      const o = i * 12, w = hw(o); if (w <= 0) continue;
      const t = Math.max(0, Math.min(1, (V[o + FXr] - zs) / Math.max(1e-6, tipZ - zs)));
      const k = w * t;
      D[i * 3 + FXr] = L * (f.len ?? 0.5) * k; D[i * 3 + 1] = -L * (f.drop ?? 0) * k * t;
      D[i * 3 + SXr] = (V[o + SXr] - midS) * -(f.taper ?? 0) * k;
      if (!isIv(o)) base.push(i);
    }
    // 角は形を変えずに、付け根の皮ふと同じだけ動かす (付け根から離れない)
    for (let i = 0; i < n; i++) {
      const o = i * 12; if (!isIv(o) || hw(o) <= 0) continue;
      let bj = -1, bd = 1e18; for (const j of base) { const q = j * 12, d = (V[q] - V[o]) ** 2 + (V[q + 1] - V[o + 1]) ** 2 + (V[q + 2] - V[o + 2]) ** 2; if (d < bd) { bd = d; bj = j; } }
      if (bj >= 0) { D[i * 3] = D[bj * 3]; D[i * 3 + 1] = D[bj * 3 + 1]; D[i * 3 + 2] = D[bj * 3 + 2]; D[i * 3 + SXr] = 0; }
    }
    for (let i = 0; i < n; i++) { const o = i * 12; out[o] += D[i * 3]; out[o + 1] += D[i * 3 + 1]; out[o + 2] += D[i * 3 + 2]; }
    // のばした鼻先の上の色 (とさかの色が鼻までのびないように、体の色にする)
    if (f.recolor) { ROV = new Array(n); for (let i = 0; i < n; i++) { const o = i * 12; if (D[i * 3 + FXr] > L * (f.len ?? 0.5) * f.recolor && (roles[rig.meta.mats[V[o + 6] | 0]] || "body") === "accent") ROV[i] = "body"; } }
  }
  const lenRaw = Math.max(mx[0] - mn[0], mx[2] - mn[2]);
  for (let i = 0; i < n; i++) {
    const o = i * 12, mat = rig.meta.mats[V[o + 6] | 0], role = (ROV && ROV[i]) || roles[mat] || "body";
    const px = (P[i * 3] - cx0) / hRaw, py = (P[i * 3 + 1] - mn[1]) / hRaw, pz = (P[i * 3 + 2] - cz0) / hRaw;
    const ny = V[o + 4];
    let c;
    if (rig.meta.vcol) {   // マイクラ版のモデルから作った物: テクスチャの色 (色ちがいは別の色の表)
      const VC = vcolArr; c = VC ? [VC[i * 3], VC[i * 3 + 1], VC[i * 3 + 2]] : [V[o + 6], V[o + 7], V[o + 8]];
      if (paint && paint.some((v) => v)) { const l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11, reg = l < 0.25 ? 1 : l > 0.6 ? 3 : 0, h = paint[reg] || paint[0]; if (h) { const d = [1, 3, 5].map((j) => parseInt(h.slice(j, j + 2), 16) / 255); c = c.map((v, j) => v * 0.15 + d[j] * (0.25 + l * 1.1) * 0.85); } }
      if (cfg.tint) c = c.map((v, j) => v * (1 - cfg.tint[3]) + cfg.tint[j] * cfg.tint[3]);
    }
    else if (raw) c = rig.meta.matCols[V[o + 6] | 0];
    else if (role === "eye") c = cfg.eye ?? [0.05, 0.04, 0.03];
    else if (role === "mouth") c = [0.55, 0.22, 0.22];
    else if (role === "ivory") c = cfg.ivory ?? [0.88, 0.84, 0.72];
    else {
      c = pal.base;
      if (ny > 0.25) c = mix3(c, pal.dark, Math.min(1, (ny - 0.25)) * 0.55);
      if (role === "belly" || ny < -0.3) c = mix3(c, pal.light, (cfg.belly ?? 1) * (role === "belly" ? 0.85 : Math.min(1, (-ny - 0.3) * 1.8)));
      if (role === "accent") c = mix3(pal.accent, pal.base, cfg.accentPlates ? 0.08 : 0.3);
      const st = cfg.stripes ?? 0.4;
      if (st > 0 && ny > -0.1 && role !== "belly") { const f = (cfg.stripeFreq ?? 1.5) * 10; const v = Math.sin((YAW[cfg.model] ? px : pz) * f + Math.sin(py * 9) * 0.7); if (v > 1 - st * 0.6) c = mix3(c, mix3(pal.dark, pal.accent, 0.4), 0.6 * Math.min(1, (v - (1 - st * 0.6)) * 4)); }
      // 背中の色 (本家の色分け: 頭の上から背中・しっぽの上に別の色が入る、ふちは筋状)
      if (cfg.backAcc && ny > 0.15 && py > 0.42) { const streak = 0.5 + 0.5 * Math.sin(px * 37 + pz * 23 + Math.sin(py * 19) * 2); const k = Math.min(1, (ny - 0.15) * 2.2) * (0.55 + 0.45 * streak); c = mix3(c, pal.accent, cfg.backAcc * k); }
      // わき腹の丸い斑点
      if (cfg.flankSpots && Math.abs(ny) < 0.6 && py > 0.4) { const gx = pz * 9, gy = py * 9, ix = Math.floor(gx), iy = Math.floor(gy); const cx = ix + 0.5 + (hashf(ix, iy, 3) - 0.5) * 0.4, cy2 = iy + 0.5 + (hashf(ix, iy, 5) - 0.5) * 0.4; const d = Math.hypot((gx - cx) * 0.8, gy - cy2); if (hashf(ix, iy, 9) < 0.55 && d < 0.28) c = mix3(c, pal.dark, 0.55); }
      // 足の先の色 (ダイアウルフ: すねから下が白っぽい)
      if (cfg.socks && py < cfg.socks) c = mix3(c, pal.sock ?? [0.9, 0.89, 0.87], Math.min(1, (cfg.socks - py) / 0.05) * 0.8);
      if (cfg.fur) { const m = Math.sin(px * 7.3 + Math.sin(pz * 5) * 1.5) * Math.sin(pz * 6.1 + py * 4.7); if (ny > -0.2 && m > 0.35) c = mix3(c, pal.dark, Math.min(0.55, (m - 0.35) * 1.6)); }
      if (cfg.fur) { const h = hashf(Math.floor(px * 60), Math.floor(py * 60), Math.floor(pz * 60)); c = mix3(c, h > 0.5 ? pal.light : pal.dark, cfg.fur * 0.25 * Math.abs(h - 0.5) * 2); }
      const k = 0.94 + hashf(Math.floor(px * 90), Math.floor(py * 90), Math.floor(pz * 90)) * 0.1; c = c.map((v) => v * k);
    }
    out[o + 6] = c[0]; out[o + 7] = c[1]; out[o + 8] = c[2];
  }
  // 目と鼻を足す (頭の骨の形の大きさから場所を決める)
  let all = extraGeo ?? out;
  // マイクラ版のモデルの目: 目の板があった所の、なめらかにした皮ふの上に目玉を付ける
  // マイクラ版に目の板が無い生き物: 頭 (か体) の形から目の場所を決める
  const ea = rig.meta.vcol && !rig.meta.eyes?.length && !raw && EYE_AUTO[cfg.model.slice(3)];
  if (ea) { rig.meta.eyes = [];
    for (const g of ea) { const bi = rig.idx[g.bone]; if (bi == null) continue; const vs = [];
      for (let i = 0; i < n; i++) { const o = i * 12; if ((V[o + 9] | 0) === bi && V[o + 11] > 0.5) vs.push(o); }
      if (!vs.length) continue; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (const o of vs) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], out[o + k]); hi[k] = Math.max(hi[k], out[o + k]); }
      const S = hi.map((v, k) => v - lo[k]), cx = (lo[0] + hi[0]) / 2, ty = lo[1] + S[1] * g.up, sz = S[1] * g.size, tol = Math.max(sz * 0.6, S[1] * 0.06);
      for (const sd of [-1, 1]) { let pk = -1, bs = -1e9;
        for (const o of vs) { if (Math.abs(out[o + 1] - ty) > tol) continue;
          let sc; if (g.dir === "front") { if (Math.abs(out[o] - (cx + sd * S[0] * g.x)) > tol) continue; sc = -out[o + 2]; }
          else { if (Math.abs(out[o + 2] - (lo[2] + S[2] * g.fwd)) > tol || (out[o] - cx) * sd <= 0 || out[o + 3] * sd < 0.45) continue; sc = (out[o] - cx) * sd; }
          if (sc > bs) { bs = sc; pk = o; } }
        if (pk < 0) continue;
        rig.meta.eyes.push({ bone: bi, p: [out[pk], out[pk + 1], out[pk + 2]], n: g.dir === "front" ? [0, 0, -1] : [sd, 0, 0], h: sz, w: sz, col: g.col ?? [0.1, 0.08, 0.06] }); } } }
  if (rig.meta.vcol && rig.meta.eyes?.length && !raw) {
    const M = new Mesher();
    for (const e of rig.meta.eyes) {
      const r = Math.max(e.h, e.w) / 2, nv = e.n;
      let best = null, bx = -1e9;
      for (let i = 0; i < n; i++) { const o = i * 12, d = [out[o] - e.p[0], out[o + 1] - e.p[1], out[o + 2] - e.p[2]], along = d[0] * nv[0] + d[1] * nv[1] + d[2] * nv[2];
        const side = Math.hypot(d[0] - nv[0] * along, d[1] - nv[1] * along, d[2] - nv[2] * along);
        if (side > Math.max(r * 0.8, 0.7) || Math.abs(along) > Math.max(r * 4, 2.5)) continue; if (along > bx) { bx = along; best = o; } }
      if (best == null) continue;
      const N0 = [out[best + 3], out[best + 4], out[best + 5]], P = [out[best], out[best + 1], out[best + 2]].map((v, k) => v - N0[k] * r * 0.25);
      const ra = Math.max(r * 1.1, 0.6), rb = ra * 0.8, t = ra * 0.45;
      orientedBlob(M, P, N0, t * 0.9, ra * 1.22, rb * 1.25, e.bone, [0.1, 0.08, 0.07]);              // まぶた
      orientedBlob(M, P.map((v, k) => v + N0[k] * t * 0.1), N0, t * 1.1, ra, rb, e.bone, e.col);    // 目の色
      orientedBlob(M, P.map((v, k) => v + N0[k] * t * 0.2), N0, t * 1.12, ra * 0.42, rb * 0.55, e.bone, [0.02, 0.02, 0.02]);   // ひとみ
      orientedBlob(M, P.map((v, k) => v + N0[k] * t * 0.3 + (k === 1 ? rb * 0.3 : 0)), N0, t * 1.1, ra * 0.16, rb * 0.16, e.bone, [0.95, 0.95, 0.92]);   // 光
    }
    const ex = M.data(); const base = all; all = new Float32Array(base.length + ex.length); all.set(base); all.set(ex, base.length);
  }
  if (cfg.eyes || cfg.nose || cfg.frill) {
    const hb = rig.idx[(cfg.eyes || cfg.nose || { bone: cfg.frill.bone ?? "Head" }).bone];
    let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9];
    for (let i = 0; i < n; i++) { const o = i * 12; if ((V[o + 9] | 0) === hb && V[o + 11] > 0.7) for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], out[o + k]); b[k] = Math.max(b[k], out[o + k]); } }
    const M = new Mesher(), yr = (cfg.yaw ?? YAW[cfg.model] ?? 0);
    // 前の向き: 回転 0 なら +z、90 なら +x
    const fx = Math.abs(yr) === 90 ? 0 : 2, sx = Math.abs(yr) === 90 ? 2 : 0;
    const at = (f, u, sd) => { const p = [0, 0, 0]; p[fx] = a[fx] + (b[fx] - a[fx]) * f; p[1] = a[1] + (b[1] - a[1]) * u; p[sx] = (a[sx] + b[sx]) / 2 + (b[sx] - a[sx]) / 2 * sd; return p; };
    // 鼻先 = 頭でいちばん前の点。目 = 鼻先から頭の長さの 4 割ほど後ろの、横のいちばん外の点 (少し上)
    const sgn = 1, fw = (o) => out[o + fx] * sgn;
    let tip = -1, best = -1e9;
    for (let i = 0; i < n; i++) { const o = i * 12; if ((V[o + 9] | 0) === hb && V[o + 11] > 0.6 && fw(o) > best) { best = fw(o); tip = o; } }
    const hl = (b[fx] - a[fx]), mid = (a[sx] + b[sx]) / 2;
    // えり飾り (トリケラ): 頭の後ろ半分の上側を別の色に、ふちにトゲ、くちばしは黒っぽい灰色
    if (cfg.frill && tip >= 0) {
      const f = cfg.frill, noseY = out[tip + 1], topY = b[1], hw = (b[sx] - a[sx]) / 2;
      const mixC = (o, col, k) => { for (let j = 0; j < 3; j++) out[o + 6 + j] += (col[j] - out[o + 6 + j]) * k; };
      const fr = []; let cy = 0, cz = 0, cn = 0;
      const R = f.region;   // えりの範囲 (元のモデルの座標): [y の下限, 前後の下限, 前後の上限]
      for (let i = 0; i < n; i++) { const o = i * 12;
        if ((roles[rig.meta.mats[V[o + 6] | 0]] || "body") === "ivory") continue;   // 角はそのまま
        const inFr = R && (V[o + 9] | 0) !== hb && V[o + 1] > R[0] && V[o + fx] > R[1] && V[o + fx] < R[2];
        if (!inFr && ((V[o + 9] | 0) !== hb || V[o + 11] < 0.4)) continue;
        const u = (out[o + 1] - noseY) / Math.max(1e-3, topY - noseY), back = (best - fw(o)) / hl;
        if (R ? inFr : back > (f.back ?? 0.5) && u > (f.u ?? 0.3)) { mixC(o, pal.accent, 0.85); fr.push(o); cy += out[o + 1]; cz += fw(o); cn++; }
        else if (back < (f.beak ?? 0.13) && u < 0.5) mixC(o, [0.22, 0.22, 0.24], 0.8); }
      if (cn) { cy /= cn; cz /= cn; }
      // えりを大きく広げる (まん中から外へ)
      if (cn && f.scale) for (const o of fr) { out[o + 1] = cy + (out[o + 1] - cy) * f.scale; out[o + sx] = mid + (out[o + sx] - mid) * f.scale; }
      if (cn && f.spikes) { const bins = new Array(f.spikes).fill(null);
        for (const o of fr) { const dy = out[o + 1] - cy, ds = out[o + sx] - mid, ang = Math.atan2(dy, ds), r = Math.hypot(dy, ds); const t = (ang + 0.35) / (Math.PI + 0.7); if (t < 0 || t > 1) continue; const k = Math.min(f.spikes - 1, Math.floor(t * f.spikes)); if (!bins[k] || r > bins[k].r) bins[k] = { o, r, dy, ds }; }
        for (const B of bins) { if (!B) continue; const p0 = [out[B.o], out[B.o + 1], out[B.o + 2]], L = hRaw * f.len, d = [0, B.dy / B.r, 0]; d[sx] = B.ds / B.r; const t2 = p0.map((v, j) => v + d[j] * L); t2[fx] -= sgn * L * 0.35; M.cone(p0, t2, hRaw * f.r, V[B.o + 9] | 0, [0.82, 0.66, 0.42], 7); }
      }
    }
    // 顔の模様 (本家の写真: 鼻すじからおでこへ白い筋・口まわりとほほが白い・耳の内側は黒っぽい)
    if (cfg.face && tip >= 0) {
      const f = cfg.face, noseY = out[tip + 1], earY = b[1], hw = (b[sx] - a[sx]) / 2, W = f.white ?? [0.93, 0.92, 0.9];
      const mixC = (o, col, k) => { for (let j = 0; j < 3; j++) out[o + 6 + j] += (col[j] - out[o + 6 + j]) * k; };
      for (let i = 0; i < n; i++) { const o = i * 12; if ((V[o + 9] | 0) !== hb || V[o + 11] < 0.45) continue;
        const u = (out[o + 1] - noseY) / (earY - noseY), back = (best - fw(o)) / hl, lat = Math.abs(out[o + sx] - mid) / hw, nf = out[o + 3 + fx] * sgn;
        if (u > 0.72 && nf > 0.15 && lat > 0.25) { mixC(o, f.ear ?? [0.16, 0.13, 0.12], 0.85); continue; }
        if (u < 0.62 && back < 0.62 && lat < 0.16 + u * 0.05) mixC(o, W, 0.75 * Math.min(1, (0.62 - u) * 5));
        else if (u < 0.3 && back < 0.5) mixC(o, W, 0.6);
        else if (u > 0.3 && u < 0.5 && back > 0.25 && back < 0.6 && lat > 0.45) mixC(o, W, 0.45); } }
    if (cfg.nose && tip >= 0) { const r = cfg.nose.r * hRaw; const p = [out[tip], out[tip + 1], out[tip + 2]]; p[fx] -= sgn * r * 0.4; const nr = [0, 0, 0]; nr[fx] = r * 0.7; nr[1] = r * 0.6; nr[sx] = r * 0.95; M.blob(p, nr, hb, cfg.nose.col ?? [0.16, 0.12, 0.11], 8); }
    // 牙 (サーベルタイガー): 鼻先から少し後ろの上あごから、下に長くのびる
    if (cfg.fangs && tip >= 0) { const f = cfg.fangs, hw2 = (b[sx] - a[sx]) / 2; for (const sd of [-1, 1]) { const q = [out[tip], out[tip + 1], out[tip + 2]]; q[fx] -= sgn * hl * (f.back ?? 0.2); q[sx] = mid + sd * hw2 * (f.gap ?? 0.25); q[1] -= hRaw * 0.012; const t2 = q.slice(); t2[1] -= hRaw * f.len; t2[fx] -= sgn * hRaw * f.len * 0.12; M.cone(q, t2, hRaw * f.r, hb, [0.9, 0.86, 0.74], 7); } }
    // 目: 鼻先から少し後ろの「おでこと鼻すじの境目」で、前に向いた面 (前 6 : 横 4) に置く
    // 目の場所は本家の写真で測った割合で決める:
    //   高さ = 鼻先から耳の先までの e.h (ダイアウルフ 0.33)、左右の間 = その高さの頭の幅の e.gap (0.45)、大きさ = 頭の幅の e.size (0.08)
    if (cfg.eyes && tip >= 0) {
      const e = cfg.eyes, noseY = out[tip + 1], earY = b[1], ty = noseY + (earY - noseY) * (e.h ?? 0.33);
      let wmin = 1e9, wmax = -1e9;
      for (let i = 0; i < n; i++) { const o = i * 12; if ((V[o + 9] | 0) !== hb || V[o + 11] < 0.5) continue; if (Math.abs(out[o + 1] - ty) > hl * 0.04) continue; if (fw(o) < best - hl * 0.75) continue; wmin = Math.min(wmin, out[o + sx]); wmax = Math.max(wmax, out[o + sx]); }
      const W = wmax - wmin, cm = (wmax + wmin) / 2;
      for (const sd of [-1, 1]) {
        const ts = cm + sd * W * (e.gap ?? 0.45) / 2;
        let pick = -1, f0 = -1e9;
        for (let i = 0; i < n; i++) { const o = i * 12; if ((V[o + 9] | 0) !== hb || V[o + 11] < 0.5) continue; if (Math.abs(out[o + 1] - ty) > hl * 0.05 || Math.abs(out[o + sx] - ts) > hl * 0.05) continue; if (fw(o) > f0) { f0 = fw(o); pick = o; } }
        if (pick < 0) continue;
        const P0 = [out[pick], out[pick + 1], out[pick + 2]]; P0[1] = ty; P0[sx] = ts;
        const N0 = [V[pick + 3], V[pick + 4], V[pick + 5]];
        const ra = W * (e.size ?? 0.08) / 2, rb = ra * 0.55, t = ra * 0.4, tl = -(e.tilt ?? 0) * sd;
        const c0 = P0.map((v, k) => v - N0[k] * t * 0.6);
        orientedBlob(M, c0, N0, t * 0.8, ra * 1.22, rb * 1.3, hb, [0.12, 0.1, 0.1], tl);
        orientedBlob(M, c0, N0, t * 1.35, ra, rb, hb, cfg.eye ?? [0.05, 0.04, 0.03], tl);
        orientedBlob(M, c0.map((v, k) => v + N0[k] * t * 0.1), N0, t * 1.3, ra * 0.22, rb * 0.85, hb, [0.02, 0.02, 0.02], tl);
      }
    }
    const ex = M.data(); const base = all; all = new Float32Array(base.length + ex.length); all.set(base); all.set(ex, base.length);
  }
  // 飾りを足す (帆・羽・えり・とさか・角)。骨の位置の上の背中の高さに付ける
  const yr0 = (cfg.yaw ?? YAW[cfg.model] ?? (cfg.model.startsWith("mc_") ? 180 : 0)), FX = Math.abs(yr0) === 90 ? 0 : 2, SX = Math.abs(yr0) === 90 ? 2 : 0;
  const bonePos = (nm) => { const i = rig.idx[nm]; if (i == null) return null; const G = invert(rig.bind[i]); return { i, p: [G[12], G[13], G[14]] }; };
  const topAt = (p, ymax = 1e9) => { let t = -1e9; for (let i = 0; i < n; i++) { const o = i * 12; if (out[o + 1] < ymax && Math.abs(out[o + FX] - p[FX]) < hRaw * 0.04 && Math.abs(out[o + SX] - p[SX]) < hRaw * 0.04) t = Math.max(t, out[o + 1]); } return t > -1e8 ? t : p[1]; };
  if (cfg.extras?.length) {
    const X = new Mesher(), col = mix3(pal.accent, pal.dark, 0.35), horn = [0.86, 0.82, 0.7];
    for (const e of cfg.extras) {
      if (e.t === "sail") { let pts = e.bones.map(bonePos).filter(Boolean);
        if (e.stripes) { pts.forEach((b) => { b.p = b.p.slice(); b.p[SX] = 0; }); const P2 = []; pts.forEach((b, k) => { P2.push(b); const c = pts[k + 1]; if (c) for (const t of [1 / 3, 2 / 3]) P2.push({ i: t < 0.5 ? b.i : c.i, p: b.p.map((v, j) => v + (c.p[j] - v) * t) }); }); pts = P2; }
        const base = pts.map((b) => { const q = b.p.slice(); q[1] = topAt(b.p) - hRaw * 0.01; return q; });
        const tops = base.map((q, k) => { const r = q.slice(); r[1] += hRaw * e.h * (0.35 + 0.65 * Math.sin(((k + 0.5) / pts.length) * Math.PI)); return r; }).reverse();
        if (!e.stripes) X.plate([...base, ...tops], hRaw * 0.012, [...pts.map((b) => b.i), ...pts.map((b) => b.i).reverse()], col);
        else {   // 筋のある帆 (スピノ): 細い板を色ちがいに並べる
          const T = tops.slice().reverse(), L = (u, v, t) => u.map((x, i) => x + (v[i] - x) * t), n = 2;
          for (let k = 0; k + 1 < base.length; k++) for (let j = 0; j < n; j++) {
            const t0 = j / n, t1 = (j + 1) / n, cc = (k * n + j) % 2 ? mix3(pal.dark, pal.base, 0.5) : pal.accent;
            X.plate([L(base[k], base[k + 1], t0), L(base[k], base[k + 1], t1), L(T[k], T[k + 1], t1), L(T[k], T[k + 1], t0)], hRaw * 0.012, [pts[k].i, pts[k + 1].i, pts[k + 1].i, pts[k].i], cc);
          } } }
      if (e.t === "ridge") {   // 皮ふの上の点に直接トゲを付ける (首など曲がった所でも浮かない)
        for (const nm of e.bones) { const bi = rig.idx[nm]; if (bi == null) continue; const vs = [];
          for (let i = 0; i < n; i++) { const o = i * 12; if ((V[o + 9] | 0) === bi && V[o + 11] > 0.6) vs.push(o); }
          if (!vs.length) continue;
          const d = e.dir.slice(); if (FX === 0) { const t = d[0]; d[0] = d[2]; d[2] = t; }
          const dl = Math.hypot(...d); d.forEach((v, j) => d[j] = v / dl);
          let lo = 1e9, hi = -1e9; for (const o of vs) { lo = Math.min(lo, out[o + 1]); hi = Math.max(hi, out[o + 1]); }
          const nb = e.n ?? 4, best = new Array(nb).fill(null);
          for (const o of vs) { const k = Math.min(nb - 1, Math.floor((out[o + 1] - lo) / Math.max(1e-6, hi - lo) * nb)); const sc = out[o + 3] * d[0] + out[o + 4] * d[1] + out[o + 5] * d[2] - Math.abs(out[o + SX]) / hRaw * 4; if (!best[k] || sc > best[k].sc) best[k] = { o, sc }; }
          for (const B of best) { if (!B) continue; const o = B.o, q = [out[o], out[o + 1], out[o + 2]], nn = [out[o + 3], out[o + 4], out[o + 5]].map((v, j) => v * 0.6 + d[j] * 0.4); const tip = q.map((v, j) => v + nn[j] * hRaw * e.len); X.cone(q.map((v, j) => v - nn[j] * hRaw * 0.004), tip, hRaw * (e.r ?? 0.012), bi, col, 5); } } }
      if (e.t === "quills") { for (const nm of e.bones) { const b = bonePos(nm); if (!b) continue; for (let k = 0; k < (e.n ?? 5); k++) { const q = b.p.slice(); q[FX] += (k - (e.n ?? 5) / 2) * hRaw * (e.step ?? 0.02); q[1] = topAt(q, e.ymax ? b.p[1] + hRaw * e.ymax : 1e9) - hRaw * 0.005; const tip = q.slice(); tip[1] += hRaw * e.len * (0.7 + 0.3 * Math.sin(k * 1.7)); tip[FX] -= hRaw * e.len * 0.8; X.cone(q, tip, hRaw * (e.r ?? 0.012), b.i, k % 2 ? col : mix3(pal.base, pal.accent, 0.5), 5); } } }
      if (e.t === "frill") { const b = bonePos(e.bone); if (!b) continue; const c = b.p.slice(); c[1] = topAt(b.p) - hRaw * e.size * 0.3; const pts = [];
        for (let k = 0; k <= 10; k++) { const a = Math.PI * (k / 10) * 1.6 - Math.PI * 0.3, q = c.slice(); q[SX] += Math.cos(a) * hRaw * e.size; q[1] += Math.sin(a) * hRaw * e.size * 0.8; q[FX] -= hRaw * e.size * 0.25; pts.push(q); }
        X.plate([c, ...pts], hRaw * 0.008, [b.i], mix3(pal.accent, [0.85, 0.55, 0.15], 0.5)); }
      if (e.t === "crests") { const b = bonePos(e.bone); if (!b) continue; for (const sd of [-1, 1]) { const q0 = b.p.slice(); q0[1] = topAt(b.p); q0[SX] += sd * hRaw * 0.02; const q1 = q0.slice(); q1[FX] += hRaw * e.len; const q2 = q0.slice(); q2[FX] += hRaw * e.len * 0.4; q2[1] += hRaw * e.h; X.plate([q0, q2, q1], hRaw * 0.006, [b.i], mix3(pal.accent, [0.8, 0.2, 0.15], 0.4)); } }
      if (e.t === "fan") { const b = bonePos(e.bone); if (!b) continue; if (e.to) { const b2 = bonePos(e.to); if (b2) b.p = b.p.map((v, i) => v + (b2.p[i] - v) * (e.at ?? 0.8)); }
        if (e.tailTip) { let mi = -1, mv = 1e9; for (let i = 0; i < n; i++) { const o = i * 12; if (out[o + FX] < mv) { mv = out[o + FX]; mi = o; } } if (mi >= 0) { b.p = [out[mi], out[mi + 1], out[mi + 2]]; b.i = V[mi + 11] > 0.5 ? V[mi + 9] | 0 : V[mi + 10] | 0; b.p[FX] += hRaw * 0.03; } } const d0 = e.dir, sp = e.spread ?? [1, 0, 0];
        for (const sd of e.pair ? [-1, 1] : [1]) for (let k = 0; k < e.n; k++) { const a = (k / Math.max(1, e.n - 1) - 0.5) * (e.angle ?? 1.2);
          const q0 = b.p.slice(); if (e.pair) q0[SX] = b.p[SX];
          const d = [d0[0] + sp[0] * Math.sin(a), d0[1] + sp[1] * Math.sin(a), d0[2] + sp[2] * Math.sin(a)]; const dl = Math.hypot(...d);
          const L = hRaw * e.len * (0.75 + 0.25 * Math.cos(a * 2));
          const tip = q0.map((v, i) => v + d[i] / dl * L); X.cone(q0, tip, hRaw * (e.r ?? 0.012), b.i, k % 2 ? mix3(pal.accent, pal.light, 0.35) : mix3(pal.accent, pal.dark, 0.2), 5); } }
      if (e.t === "horns") { const b = bonePos(e.bone); if (!b) continue; for (const sd of e.pair ? [-1, 1] : [0]) { const q0 = b.p.slice(); q0[1] = topAt(b.p) - hRaw * 0.005; q0[FX] += hRaw * (e.fwd ?? 0); q0[SX] += sd * hRaw * (e.side ?? 0.03); const tip = q0.slice(); tip[1] += hRaw * e.len; tip[SX] += sd * hRaw * e.len * 0.4; tip[FX] += hRaw * e.len * (e.lean ?? 0); X.cone(q0, tip, hRaw * (e.r ?? 0.015), b.i, horn, 6); } }
    }
    const ex = X.data(); const base = all; all = new Float32Array(base.length + ex.length); all.set(base); all.set(ex, base.length);
  }
  // 乗る所 (サドル): 骨の上の背中の高さ・胴の幅・お腹の高さを形から測る
  const SEATB = { trex: "Hips", velociraptor: "Hips", parasaurolophus: "Hips", triceratops: "Torso", apatosaurus: "Torso", stegosaurus: "Shoulders", wolf: "Bone.001", dog: "Bone.001", eagle: "Bone.001", piranha: "Bone.001" };
  const sb = rig.idx[cfg.seat ?? SEATB[cfg.model]];
  let seat = null, saddleMesh = null, platformMesh = null, platformTop = null;
  if (sb != null) {
    const yr = (cfg.yaw ?? YAW[cfg.model] ?? 0), fx = Math.abs(yr) === 90 ? 0 : 2, sx = Math.abs(yr) === 90 ? 2 : 0;
    const bp = [0, 0, 0]; { const G = invert(rig.bind[sb]); bp[0] = G[12]; bp[1] = G[13]; bp[2] = G[14]; }
    let top = -1e9, bot = 1e9, half = 0; const band = hRaw * 0.12; bp[fx] += cfg.seatShift ?? 0;
    for (let i = 0; i < n; i++) { const o = i * 12; if (Math.abs(out[o + fx] - bp[fx]) > band) continue; if (Math.abs(out[o + sx] - bp[sx]) < hRaw * 0.04) { top = Math.max(top, out[o + 1]); bot = Math.min(bot, out[o + 1]); } }
    for (let i = 0; i < n; i++) { const o = i * 12; if (Math.abs(out[o + fx] - bp[fx]) > band || out[o + 1] < bot || out[o + 1] > top) continue; half = Math.max(half, Math.abs(out[o + sx] - bp[sx])); }
    if (top > -1e8) {
      seat = { bone: sb, p: [bp[0], top, bp[2]], half: half * s }; seat.p[sx] = bp[sx]; seat.p[fx] += cfg.seatShift ?? 0;
      let mcS = null; if (rig.meta.vcol) try { mcS = await loadRig(cfg.model + "_saddle"); } catch {}
      if (mcS) {   // マイクラ版で生き物ごとに作ったサドル
        const SV = mcS.verts; let st = -1e9, fsum = 0, fn = 0; for (let i = 0; i < SV.length; i += 12) { fsum += SV[i + fx]; fn++; } if (fn) bp[fx] = seat.p[fx] = fsum / fn; for (let i = 0; i < SV.length; i += 12) { const bn = mcS.meta.bones[SV[i + 9] | 0]?.name; SV[i + 9] = SV[i + 10] = rig.idx[bn] ?? sb; if (Math.abs(SV[i + sx] - bp[sx]) < hRaw * 0.05 && Math.abs(SV[i + fx] - bp[fx]) < hRaw * 0.07) st = Math.max(st, SV[i + 1]); }
        saddleMesh = lit.mesh(SV);
        if (st > -1e8) seat.p[1] = st - hRaw * 0.015;
        let mcP = null; try { mcP = await loadRig(cfg.model + "_platform"); } catch {}
        if (mcP) {   // 台のサドル (木の床)
          const PV = mcP.verts; let pt = -1e9;
          for (let i = 0; i < PV.length; i += 12) { const bn = mcP.meta.bones[PV[i + 9] | 0]?.name; PV[i + 9] = PV[i + 10] = rig.idx[bn] ?? sb; if (Math.abs(PV[i + sx] - bp[sx]) < hRaw * 0.05 && Math.abs(PV[i + fx] - bp[fx]) < hRaw * 0.07) pt = Math.max(pt, PV[i + 1]); }
          platformMesh = lit.mesh(PV); if (pt > -1e8) platformTop = pt;
        }
      } else {   // 帯は体の切り口の形にそって回す (下に突き出さない)
        const fc = seat.p[fx] + hRaw * 0.22 * 0.05, cy = (top + bot) / 2, NB = 32, rb = new Array(NB).fill(0);
        const limb = new Set(rig.meta.bones.map((b, i) => /leg|thigh|calf|shin|foot|arm|hand|knee|toe/i.test(b.name) ? i : -1));
        for (let i = 0; i < n; i++) { const o = i * 12; if (Math.abs(out[o + fx] - fc) > hRaw * 0.012 || limb.has(V[o + 9] | 0)) continue; const dy = out[o + 1] - cy, dx = out[o + sx] - seat.p[sx];
          const k = ((Math.round(Math.atan2(dy, dx) / (Math.PI * 2) * NB) % NB) + NB) % NB, r = Math.hypot(dx, dy); if (r > rb[k] && r < (top - bot)) rb[k] = r; }
        const ok = rb.some((v) => v > 0); let ring = null;
        if (ok) { for (let it = 0; it < NB; it++) for (let k = 0; k < NB; k++) if (!rb[k]) rb[k] = rb[(k + 1) % NB] || rb[(k + NB - 1) % NB];
          const sm = rb.map((v, k) => (rb[(k + NB - 1) % NB] + v * 2 + rb[(k + 1) % NB]) / 4);
          ring = []; for (let k = 0; k <= NB; k++) { const a = (k % NB) / NB * Math.PI * 2, r = sm[k % NB] * 1.03 + hRaw * 0.004, q = [0, 0, 0]; q[fx] = fc; q[1] = cy + Math.sin(a) * r; q[sx] = seat.p[sx] + Math.cos(a) * r; ring.push(q); } }
        saddleMesh = lit.mesh(makeSaddle(seat.p, half, top, bot, fx, sx, sb, hRaw, ring)); }
    }
  }
  const rot = {}; for (const [nm, r] of Object.entries(cfg.boneRot || {})) if (rig.idx[nm] != null) { const R = rotXYZ(r[0], r[1], r[2]); rot[rig.idx[nm]] = new Float32Array([R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0, 0, 0, 0, 1]); }
  const fb = (re) => { const i = rig.meta.bones.findIndex((b) => re.test(b.name)); return i; };
  const bite = rig.meta.vcol ? { head: fb(/^head$/i), jaw: fb(/^jaw$/i), neck: fb(/^neck$/i) } : null;
  const md = { rig, mesh: lit.mesh(all), seat, saddleMesh, platformMesh, platformTop, rot, bite, N: Nn, bs, height: targetH, length: lenRaw * s, cfg, idle, scale: s, hip: targetH * 0.55 };
  return md;
}
// 姿勢: 動き (立ち止まり・歩き・走り・攻撃・気絶) を混ぜる
export function rigPose(md, st) {
  const r = md.rig, list = [];
  const mv = st.move ?? 0, t = st.t ?? 0;
  const bip = !!(st.biped && r.has("b_walk"));
  if (bip) {   // 二本足の構え
    if (st.ko) list.push({ name: r.has("death") ? "death" : md.idle, t: 99, w: 1, loop: false });
    else if (st.atk && r.has("b_attack")) list.push({ name: "b_attack", t: (st.atkT ?? 0) * r.clips.b_attack.len, w: 1, loop: false });
    else { const wI = Math.max(0, 1 - mv * 2.5), wR = Math.max(0, (mv - 0.6) / 0.4), wW = Math.max(0, 1 - wI - wR); list.push({ name: "b_idle", t, w: wI }, { name: "b_walk", t: st.ph ?? t, w: wW }, { name: "b_run", t: st.ph2 ?? st.ph ?? t, w: wR }); }
  }
  const walk = r.has("walk") ? "walk" : r.has("walking") ? "walking" : r.has("swimming") ? "swimming" : r.has("flying") ? "flying" : md.idle;
  const run = r.has("run") ? "run" : walk;
  if (bip) { /* 上で決めた */ }
  else if (st.ko) list.push({ name: r.has("death") ? "death" : md.idle, t: 99, w: 1, loop: false });
  else if (st.atk && (r.has("attack") || r.has("bite"))) list.push({ name: r.has("attack") ? "attack" : "bite", t: (st.atkT ?? 0) * (r.clips[r.has("attack") ? "attack" : "bite"].len), w: 1, loop: false });
  else if (st.fly && r.has("flying")) list.push({ name: "flying", t, w: 1 });
  else {
    const wIdle = Math.max(0, 1 - mv * 2.5), wRun = Math.max(0, (mv - 0.6) / 0.4), wWalk = Math.max(0, 1 - wIdle - wRun);
    list.push({ name: md.idle, t, w: wIdle }, { name: walk, t: st.ph ?? t, w: wWalk }, { name: run, t: st.ph2 ?? st.ph ?? t, w: wRun });
  }
  // 攻撃の動きが無いモデル (マイクラ版から作った物): 首と頭を前に下げて、あごを開いてかむ
  let bite = null;
  if (st.atk && !st.ko && !(r.has("attack") || r.has("bite")) && md.bite) {
    const a = Math.min(1, Math.max(0, st.atkT ?? 0)), k = Math.sin(a * Math.PI), j = Math.sin(Math.min(1, a * 1.6) * Math.PI);
    bite = {}; const R = (deg) => { const c = Math.cos(deg * Math.PI / 180), s2 = Math.sin(deg * Math.PI / 180); return new Float32Array([1, 0, 0, 0, 0, c, s2, 0, 0, -s2, c, 0, 0, 0, 0, 1]); };
    if (md.bite.neck >= 0) bite[md.bite.neck] = R(-18 * k);
    if (md.bite.head >= 0) bite[md.bite.head] = R(-24 * k);
    if (md.bite.jaw >= 0) bite[md.bite.jaw] = R(-42 * j);
  }
  const hasRot = md.rot && Object.keys(md.rot).length;
  const ex = bite ? (i) => { const a2 = hasRot ? md.rot[i] : null, b2 = bite[i]; return a2 && b2 ? mul(a2, b2) : a2 || b2 || null; } : hasRot ? (i) => md.rot[i] : null;
  const S = r.pose(list, md.bs, ex);
  const o = new Float32Array(S.length);
  for (let i = 0; i < r.nb; i++) o.set(mul(md.N, S.subarray(i * 16, i * 16 + 16)), i * 16);
  return o;
}

// 色の種類を作る (野生の生物ごとに色が違う)。list があればその色を使う
export function variantPal(pal, v, list) {
  if (list && list.length) { const e = list[v % list.length]; return e ? { ...pal, ...e, accent: e.accent ?? pal.accent } : pal; }
  if (!v) return pal;
  const sh = [0, 16, -18, 30, -28, 8][v % 6], dk = [1, 0.8, 1.12, 0.92, 0.72, 1.18][v % 6];
  const f = (c) => hueShift(c, sh).map((x) => Math.min(1, x * dk));
  return { base: f(pal.base), dark: f(pal.dark), light: hueShift(pal.light, sh * 0.5), accent: hueShift(pal.accent, -sh * 1.5) };
}
function hueShift(c, deg) {
  const [r, g, b] = c, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0; if (d > 1e-6) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + deg + 360) % 360; const sv = mx ? d / mx : 0, vv = mx;
  const C = vv * sv, X = C * (1 - Math.abs(((h / 60) % 2) - 1)), m = vv - C;
  const [a, bb, cc] = h < 60 ? [C, X, 0] : h < 120 ? [X, C, 0] : h < 180 ? [0, C, X] : h < 240 ? [0, X, C] : h < 300 ? [X, 0, C] : [C, 0, X];
  return [a + m, bb + m, cc + m];
}
// サドル: 革の座面・下に敷く布・お腹に回す帯・あぶみ
export function makeSaddle(p, half, top, bot, fx, sx, bone, H, ringIn = null) {
  const M = new Mesher(), L = [0.36, 0.22, 0.12], D = [0.24, 0.15, 0.08], C = [0.55, 0.42, 0.25], R = [0.5, 0.5, 0.52];
  const len = H * 0.22, w = half * 0.9;
  const V3 = (f, y, s2) => { const q = [0, 0, 0]; q[fx] = p[fx] + f; q[1] = y; q[sx] = p[sx] + s2; return q; };
  const rr = (a, b, c) => { const q = [0, 0, 0]; q[fx] = a; q[1] = b; q[sx] = c; return q; };
  M.blob(V3(0, top - H * 0.005, 0), rr(len * 0.6, H * 0.025, w * 0.95), bone, C, 12);   // 敷き布
  M.blob(V3(0, top + H * 0.012, 0), rr(len * 0.42, H * 0.03, w * 0.6), bone, L, 12);      // 座面
  M.blob(V3(len * 0.32, top + H * 0.04, 0), rr(len * 0.08, H * 0.04, w * 0.25), bone, D, 8);   // 前のつかみ
  M.blob(V3(-len * 0.34, top + H * 0.035, 0), rr(len * 0.07, H * 0.035, w * 0.5), bone, D, 8); // 後ろ
  // お腹の帯
  const ring = ringIn ?? []; const cy = (top + bot) / 2, ry = (top - bot) / 2 * 1.04, rx = half * 1.04;
  if (!ringIn) for (let k = 0; k <= 16; k++) { const a = (k / 16) * Math.PI * 2; ring.push(V3(len * 0.05, cy + Math.sin(a) * ry, Math.cos(a) * rx)); }
  M.tube(ring, ring.map(() => [H * 0.008, H * 0.008]), ring.map(() => bone), D, { seg: 5, steps: 1, caps: false });
  // あぶみ
  for (const s2 of [-1, 1]) { const a0 = V3(0, top, s2 * w * 0.85), a1 = V3(0, top - Math.min((top - bot) * 0.45, H * 0.11), s2 * Math.max(w * 1.05, half * 1.1)); M.tube([a0, a1], [[H * 0.005, H * 0.005], [H * 0.005, H * 0.005]], [bone, bone], D, { seg: 4, steps: 1 }); M.blob(a1, rr(H * 0.02, H * 0.008, H * 0.012), bone, R, 6); }
  return M.data();
}
function invert(m) {
  const a = m, inv = new Float32Array(16);
  const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6];
  const b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
  const det = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
  inv[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * det; inv[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * det; inv[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * det; inv[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * det;
  inv[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * det; inv[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * det; inv[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * det; inv[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * det;
  inv[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * det; inv[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * det; inv[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * det; inv[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * det;
  inv[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * det; inv[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * det; inv[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * det; inv[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * det;
  return inv;
}
// 乗る人の位置 (世界の座標): 姿勢の骨の行列 × 背中の点
export function seatWorld(md, bones, M) {
  if (!md.seat) return null;
  const S = bones.subarray(md.seat.bone * 16, md.seat.bone * 16 + 16), p = md.seat.p;
  const x = S[0] * p[0] + S[4] * p[1] + S[8] * p[2] + S[12], y = S[1] * p[0] + S[5] * p[1] + S[9] * p[2] + S[13], z = S[2] * p[0] + S[6] * p[1] + S[10] * p[2] + S[14];
  return [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]];
}

// 向きのある楕円の玉 (n の向きに厚さ t、ほかの2方向に a・b)
function orientedBlob(M, c, n, t, a, b, bone, col, tilt = 0) {
  const nl = Math.hypot(n[0], n[1], n[2]) || 1, N = n.map((v) => v / nl);
  let u = [N[2], 0, -N[0]]; if (Math.hypot(...u) < 1e-3) u = [1, 0, 0]; const ul = Math.hypot(...u); u = u.map((v) => v / ul);
  let w = [N[1] * u[2] - N[2] * u[1], N[2] * u[0] - N[0] * u[2], N[0] * u[1] - N[1] * u[0]];
  if (tilt) { const k = tilt * Math.PI / 180, ck = Math.cos(k), sk = Math.sin(k); const u2 = u.map((v, i) => v * ck + w[i] * sk), w2 = w.map((v, i) => v * ck - u[i] * sk); u = u2; w = w2; }
  const rings = [];
  for (let j = 0; j <= 5; j++) { const ang = -Math.PI / 2 + (j / 5) * Math.PI, k = Math.cos(ang); rings.push({ c: c.map((v, i) => v + N[i] * Math.sin(ang) * t), ax: u, ay: w, rx: Math.max(1e-4, a * k), ry: Math.max(1e-4, b * k), b0: bone }); }
  M.loft(rings, 12, () => col, false);
}

// 染料で塗った色の場所 (体・背中・模様・おなか) を色に重ねる。paint: [hex|"" ×4]
const REG = ["base", "dark", "accent", "light"];
export function applyPaint(pal, paint) {
  if (!paint || !paint.some((v) => v)) return pal;
  const o = { ...pal };
  paint.forEach((h, i) => { if (h) o[REG[i]] = [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255].map((v) => v * 0.85 + 0.03); });
  return o;
}
