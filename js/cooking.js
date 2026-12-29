// 調理鍋のレシピ (マイクラ版 v1.48〜v1.49 と同じ。Wiki・攻略サイトの材料)
// キブル: egg = 卵の大きさ (0 超小型 1 小型 2 中型 3 大型 4 超大型 5 特殊型 6 その他)。どの料理も水 25% がいる
export const EGG_SIZE = {"ark:dodo": 0, "ark:dilophosaur": 0, "ark:kairuku": 0, "ark:lystrosaurus": 0, "ark:parasaur": 0, "ark:archaeopteryx": 1, "ark:compy": 1, "ark:dimorphodon": 1, "ark:gallimimus": 1, "ark:microraptor": 1, "ark:oviraptor": 1, "ark:pachy": 1, "ark:pegomastax": 1, "ark:pteranodon": 1, "ark:tapejara": 3, "ark:raptor": 1, "ark:triceratops": 1, "ark:ankylosaurus": 2, "ark:baryonyx": 2, "ark:carbonemys": 2, "ark:carnotaurus": 2, "ark:dimetrodon": 2, "ark:diplodocus": 2, "ark:ichthyornis": 2, "ark:iguanodon": 2, "ark:kaprosuchus": 2, "ark:pachyrhinosaurus": 2, "ark:pelagornis": 2, "ark:sarco": 2, "ark:stegosaurus": 2, "ark:kentrosaurus": 2, "ark:terrorbird": 2, "ark:deinonychus": 5, "ark:allosaurus": 3, "ark:argentavis": 3, "ark:megalania": 3, "ark:megalosaurus": 3, "ark:moschops": 3, "ark:spino": 3, "ark:titanoboa": 3, "ark:hesperornis": 1, "ark:troodon": 2, "ark:pulmonoscorpius": 2, "ark:yutyrannus": 5, "ark:golden_hesperornis": 5, "ark:angler": 6, "ark:araneo": 6, "ark:arthropluera": 6, "ark:beelzebufo": 6, "ark:diplocaulus": 6, "ark:electrophorus": 6, "ark:tusoteuthis": 6, "ark:acrocanthosaurus": 4, "ark:archelon": 6, "ark:ceratosaurus": 5, "ark:cryolophosaurus": 3, "ark:deinosuchus": 3, "ark:gigantoraptor": 3, "ark:xiphactinus": 3, "ark:brontosaurus": 4, "ark:giganotosaurus": 4, "ark:quetzal": 4, "ark:rex": 4, "ark:therizinosaur": 4, "ark:carcharodontosaurus": 4};
export const KIBBLE_RECIPE = {
  "ark:kibble_basic":   { egg: 0, items: { "ark:mejoberry": 5, "ark:amarberry": 10, "ark:tintoberry": 10, "ark:cooked_meat": 1, "ark:fiber": 5 } },
  "ark:kibble_simple":  { egg: 1, items: { "ark:mejoberry": 5, "ark:rockarrot": 2, "ark:cooked_fish_meat": 1, "ark:fiber": 5 } },
  "ark:kibble_superior": { egg: 3, items: { "ark:prime_jerky": 1, "ark:rare_mushroom": 2, "ark:citronal": 2, "ark:fiber": 5 } },   // v1.49.8 Wiki: 霜降り干し肉1・レアマッシュルーム2・レモン2・大きい卵1・繊維5・水
  "ark:kibble_exceptional": { egg: 4, items: { "ark:mejoberry": 10, "ark:rare_flower": 1, "ark:focal_chili": 1, "ark:fiber": 5 } },
  "ark:kibble_extraordinary": { egg: 5, items: { "ark:honey": 1, "ark:lazarus_chowder": 1, "ark:mejoberry": 10, "ark:fiber": 5 } },   // v1.49.26 Wiki: 特殊型の卵1・繊維5・ハチミツ1・ラザルスチャウダー1・メジョベリー10・水
  "ark:kibble_regular": { egg: 2, items: { "ark:longrass": 2, "ark:savoroot": 2, "ark:jerky": 1, "ark:fiber": 5 } }
};
// v1.49 料理 (卵なし)。材料は Dododex・攻略サイト
export const DISH_RECIPE = {
  "ark:focal_chili": { items: { "ark:cooked_meat": 9, "ark:citronal": 5, "ark:tintoberry": 20, "ark:azulberry": 20, "ark:amarberry": 20, "ark:mejoberry": 10 } },
  "ark:lazarus_chowder": { items: { "ark:cooked_meat": 9, "ark:mejoberry": 10, "ark:longrass": 5, "ark:savoroot": 5, "ark:narcotic": 2 } },
  "ark:algae_sushi": { items: { "ark:archelon_algae": 20, "ark:raw_prime_fish_meat": 3 } },   // v1.49.42 攻略サイト (名前は仮)
  // v1.49.69 染料 (攻略サイトのレシピ。1回で5個 = Wiki。水がいる)
  "ark:dye_black": { n: 5, items: { "ark:narcoberry": 15, "ark:charcoal": 2 } },
  "ark:dye_slate": { n: 5, items: { "ark:narcoberry": 12, "ark:stimberry": 6, "ark:sparkpowder": 1 } },
  "ark:dye_silver": { n: 5, items: { "ark:narcoberry": 6, "ark:stimberry": 12, "ark:gunpowder": 1 } },
  "ark:dye_white": { n: 5, items: { "ark:stimberry": 15, "ark:charcoal": 2 } },
  "ark:dye_red": { n: 5, items: { "ark:tintoberry": 15, "ark:charcoal": 2 } },
  "ark:dye_orange": { n: 5, items: { "ark:amarberry": 9, "ark:tintoberry": 9, "ark:charcoal": 2 } },
  "ark:dye_cantaloupe": { n: 5, items: { "ark:amarberry": 7, "ark:tintoberry": 7, "ark:stimberry": 4, "ark:sparkpowder": 1 } },
  "ark:dye_yellow": { n: 5, items: { "ark:amarberry": 15, "ark:charcoal": 2 } },
  "ark:dye_green": { n: 5, items: { "ark:amarberry": 9, "ark:azulberry": 9, "ark:charcoal": 2 } },
  "ark:dye_cyan": { n: 5, items: { "ark:amarberry": 6, "ark:azulberry": 12, "ark:sparkpowder": 1 } },
  "ark:dye_purple": { n: 5, items: { "ark:azulberry": 9, "ark:tintoberry": 9, "ark:charcoal": 2 } },
  "ark:dye_brick": { n: 5, items: { "ark:tintoberry": 12, "ark:narcoberry": 6, "ark:sparkpowder": 1 } },
  "ark:dye_tangerine": { n: 5, items: { "ark:amarberry": 7, "ark:tintoberry": 7, "ark:narcoberry": 4, "ark:gunpowder": 1 } },
  "ark:dye_tan": { n: 5, items: { "ark:amarberry": 4, "ark:azulberry": 1, "ark:tintoberry": 7, "ark:stimberry": 6, "ark:gunpowder": 1 } },
  "ark:dye_parchment": { n: 5, items: { "ark:amarberry": 12, "ark:stimberry": 6, "ark:gunpowder": 1 } },
  "ark:dye_sky": { n: 5, items: { "ark:azulberry": 12, "ark:stimberry": 6, "ark:gunpowder": 1 } },
  "ark:dye_pink": { n: 5, items: { "ark:tintoberry": 12, "ark:stimberry": 6, "ark:gunpowder": 1 } },
  "ark:dye_magenta": { n: 5, items: { "ark:azulberry": 9, "ark:tintoberry": 9, "ark:sparkpowder": 1 } },
  "ark:dye_brown": { n: 5, items: { "ark:amarberry": 6, "ark:azulberry": 3, "ark:tintoberry": 9, "ark:charcoal": 2 } },
  "ark:dye_mud": { n: 5, items: { "ark:amarberry": 4, "ark:azulberry": 1, "ark:tintoberry": 7, "ark:narcoberry": 6, "ark:sparkpowder": 1 } },
  "ark:dye_olive": { n: 5, items: { "ark:amarberry": 12, "ark:narcoberry": 6, "ark:sparkpowder": 1 } },
  "ark:dye_forest": { n: 5, items: { "ark:amarberry": 7, "ark:azulberry": 7, "ark:narcoberry": 4, "ark:gunpowder": 1 } },
  "ark:dye_blue": { n: 5, items: { "ark:azulberry": 15, "ark:charcoal": 2 } },
  "ark:dye_navy": { n: 5, items: { "ark:azulberry": 12, "ark:narcoberry": 6, "ark:sparkpowder": 1 } },
  "ark:dye_royalty": { n: 5, items: { "ark:azulberry": 7, "ark:tintoberry": 7, "ark:narcoberry": 4, "ark:gunpowder": 1 } },
  // v1.49.68 Wiki (材料は各料理のページ。水がいる)
  "ark:medical_brew": { items: { "ark:tintoberry": 20, "ark:narcotic": 2 } },
  "ark:energy_brew": { items: { "ark:azulberry": 20, "ark:stimulant": 2 } },
  "ark:enduro_stew": { items: { "ark:cooked_meat": 9, "ark:rockarrot": 5, "ark:savoroot": 5, "ark:mejoberry": 10, "ark:stimulant": 2 } },
  "ark:shadow_steak_saute": { items: { "ark:cooked_prime_meat": 3, "ark:mejoberry": 20, "ark:narcotic": 8, "ark:rare_mushroom": 2, "ark:savoroot": 1, "ark:rockarrot": 1 } },
  "ark:battle_tartare": { items: { "ark:raw_prime_meat": 3, "ark:mejoberry": 20, "ark:stimulant": 8, "ark:rare_flower": 2, "ark:citronal": 1, "ark:longrass": 1 } },
  "ark:mindwipe_tonic": { items: { "ark:cooked_prime_meat": 24, "ark:mejoberry": 200, "ark:narcotic": 72, "ark:stimulant": 72, "ark:rare_mushroom": 20, "ark:rare_flower": 20 } },
  "ark:broth_of_enlightenment": { items: { "ark:mejoberry": 10, "ark:rockarrot": 2, "ark:longrass": 2, "ark:savoroot": 2, "ark:citronal": 2, "ark:woolly_rhino_horn": 5, "ark:black_pearl": 1 } },
  "ark:calien_soup": { items: { "ark:citronal": 5, "ark:tintoberry": 20, "ark:amarberry": 20, "ark:mejoberry": 10, "ark:stimulant": 2 } },
  "ark:fria_curry": { items: { "ark:longrass": 5, "ark:rockarrot": 5, "ark:azulberry": 20, "ark:mejoberry": 10, "ark:narcotic": 2 } },
  "ark:sweet_vegetable_cake": { items: { "ark:honey": 2, "ark:sap": 4, "ark:rockarrot": 2, "ark:longrass": 2, "ark:savoroot": 2, "ark:stimulant": 4, "ark:fiber": 25 } }   // v1.49.20 Wiki
};

// 燃料 (Wiki): わら 7.5 秒・木 30 秒・発火粉 60 秒。料理は 60 秒
export const POT_FUEL = { "ark:thatch": 7.5, "ark:wood": 30, "ark:sparkpowder": 60 };
export const POT_TIME = 60;
// 水の入れ物 (入る量)
export const WATER_CAP = { "ark:waterskin": 100, "ark:water_jar": 400, "ark:canteen": 300 };
// 作る順番: キブル → 料理 → 染料
export const POT_ORDER = [...Object.keys(KIBBLE_RECIPE).map((k) => [k, KIBBLE_RECIPE[k]]), ...Object.entries(DISH_RECIPE)];
export const eggsOfSize = (size) => Object.entries(EGG_SIZE).filter(([, s]) => s === size).map(([k]) => "ark:egg_" + k.slice(4));
