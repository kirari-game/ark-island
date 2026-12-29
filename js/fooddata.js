// マイクラ版 creatures.js から写した餌と武器の数値
export const FOOD = {
  "ark:mejoberry": { value: 30, aff: 30 }, "ark:tintoberry": { value: 20, aff: 20 }, "ark:amarberry": { value: 20, aff: 20 },
  "ark:azulberry": { value: 20, aff: 20 }, "ark:stimberry": { value: -15, aff: 1.5 },
  "ark:longrass": { value: 40, aff: 40 }, "ark:citronal": { value: 40, aff: 40 }, "ark:rockarrot": { value: 40, aff: 60 }, "ark:savoroot": { value: 40, aff: 40 },   // v1.41 仮値
  "ark:bio_toxin": { value: 50, aff: 60 },   // v1.41 仮値
  "ark:raw_meat": { value: 50, aff: 50 }, "ark:cooked_meat": { value: 25, aff: 25 },
  "ark:raw_fish_meat": { value: 25, aff: 20 }, "ark:cooked_fish_meat": { value: 12.5, aff: 10 }, // v1.26 仮値
  "ark:massive_animal_feces": { value: 100, aff: 600 }, "ark:large_animal_feces": { value: 50, aff: 320 }, "ark:medium_animal_feces": { value: 25, aff: 230 },
  "ark:small_animal_feces": { value: 10, aff: 130 }, "ark:human_feces": { value: 8, aff: 115 },   // v1.28 フンコロガシ用 (仮値)
  "ark:raw_mutton": { value: 50, aff: 200 }, "ark:cooked_lamb_chop": { value: 50, aff: 100 },   // v1.49.80 Wiki: 羊肉は生肉の4倍・ラムチョップは2倍
  "ark:raw_prime_meat": { value: 50, aff: 150 }, "ark:cooked_prime_meat": { value: 50, aff: 75 },             // v1.27 仮値
  "ark:raw_prime_fish_meat": { value: 25, aff: 60 }, "ark:cooked_prime_fish_meat": { value: 25, aff: 30 },  // v1.27 仮値
  "ark:angler_gel": { value: 24, aff: 50 }, // Wiki: マンタのテイム専用
  "ark:spoiled_meat": { value: 50, aff: 50 } // v1.24 腐肉を食べる虫の餌。値はWikiで確認できていない仮値
};
export const HERB = ["ark:mejoberry", "ark:tintoberry", "ark:amarberry", "ark:azulberry", "ark:stimberry", "ark:longrass", "ark:citronal", "ark:rockarrot", "ark:savoroot"];
export const CARN = ["ark:raw_mutton", "ark:cooked_lamb_chop", "ark:raw_prime_meat", "ark:raw_meat", "ark:cooked_prime_meat", "ark:cooked_meat", "ark:raw_prime_fish_meat", "ark:raw_fish_meat", "ark:cooked_prime_fish_meat", "ark:cooked_fish_meat"];
export const FISH = ["ark:raw_prime_fish_meat", "ark:raw_fish_meat", "ark:cooked_prime_fish_meat", "ark:cooked_fish_meat"];   // v1.26 魚しか食べない種類
export const WEAPON = {
  "ark:stone_pick": { dmg: 16, torpor: 0 }, "ark:stone_hatchet": { dmg: 20, torpor: 0 }, "ark:spear": { dmg: 24, torpor: 0 },
  "ark:metal_pick": { dmg: 32, torpor: 0 }, "ark:metal_hatchet": { dmg: 40, torpor: 0 }, // Wiki
  "ark:wooden_club": { dmg: 5, torpor: 20 },
  "ark:pike": { dmg: 50, torpor: 0 }, "ark:sword": { dmg: 90, torpor: 0 }, "ark:metal_sickle": { dmg: 50, torpor: 0 },   // v1.49.52 Wiki
  "ark:chainsaw": { dmg: 14, torpor: 0 }, "ark:electric_prod": { dmg: 1, torpor: 0 }, "ark:whip": { dmg: 1, torpor: 0 }   // v1.49.68 鞭 (Wiki: 近接1。効果は gear68.js)   // v1.49.65 Wiki (スタンロッドの気絶値266は siege65.js)
};
export const FIST = { dmg: 8, torpor: 5 }; // 仮値
