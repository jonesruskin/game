// The islands. Each is plain data (seed, size, palette, what is frozen there), so adding one is adding an entry.
export type Flora = 'meadow' | 'pine' | 'coast' | 'cherry' | 'desert' | 'alpine' | 'city' | 'volcanic';
export interface Palette { grass: number; grass2: number; earth: number; sand: number; flowers: number[]; sky: number; water: number; rock: number }
export interface IslandDef { id: string; name: string; seed: number; size: number; flora: Flora; pal: Palette; heart: string; objects: [string, number][]; trees: number; blizzards: number; mult?: number; wisps: number; twist?: Twist }
/** each island's signature toy (see DESIGN.md): icebergs offshore, chain-lighting lanterns, sun-mirrors, bells, fountains, lava vents */
export type Twist = 'icebergs' | 'lanterns' | 'mirrors' | 'bells' | 'fountains' | 'vents';
const P = (grass: number, grass2: number, earth: number, sand: number, flowers: number[], sky: number, water: number, rock: number): Palette => ({ grass, grass2, earth, sand, flowers, sky, water, rock });
export const ISLANDS: IslandDef[] = [
  { id: 'meadow', name: 'Meadow Isle', seed: 11, size: 60, flora: 'meadow', heart: 'h_oak', trees: 26, blizzards: 0, wisps: 2,
    pal: P(0x6fbf4a, 0x9ad35a, 0x7a5a3a, 0xe8d9a8, [0xffe14d, 0xff7aa8, 0xffffff, 0xb48cff], 0x8fd3ff, 0x2f9fd8, 0x9a9488),
    objects: [['flower', 26], ['mushroom', 14], ['rabbit', 12], ['bird', 8], ['hedgehog', 8], ['bush', 10], ['duck', 6], ['fox', 6], ['sheep', 8], ['bench', 4], ['bike', 3], ['deer', 4], ['scarecrow', 3], ['cow', 4], ['oak', 5], ['car', 2], ['tractor', 2], ['cabin', 2], ['windmill', 1]] },
  { id: 'pines', name: 'Pine Village', seed: 23, size: 70, flora: 'pine', heart: 'h_elk', trees: 60, blizzards: 2, wisps: 3,
    pal: P(0x4f9a4a, 0x76b356, 0x6a4b33, 0xd9caa0, [0xffffff, 0xff5a5a, 0x7ac7ff, 0xffd34d], 0x9fcfff, 0x2a8ac6, 0x8a8a90),
    objects: [['flower', 20], ['mushroom', 16], ['rabbit', 12], ['hedgehog', 8], ['bird', 8], ['fox', 10], ['sled', 6], ['deer', 8], ['bench', 4], ['pine', 10], ['elk', 5], ['car', 3], ['cabin', 6], ['house', 3], ['bus', 1], ['windmill', 1]] },
  { id: 'harbour', name: 'Harbour Town', seed: 37, size: 78, flora: 'coast', heart: 'h_whale', trees: 30, blizzards: 2, wisps: 3, twist: 'icebergs',
    pal: P(0x7cc455, 0xa9d870, 0x8a6a48, 0xf0dfae, [0xffffff, 0xffe14d, 0x5ac8ff, 0xff8a5a], 0x8ad8ff, 0x1f9fd0, 0xa0a0a0),
    objects: [['flower', 18], ['crab', 16], ['duck', 10], ['bird', 10], ['seal', 8], ['bench', 6], ['bike', 6], ['lamp', 8], ['crate', 10], ['car', 6], ['boat', 6], ['house', 6], ['bus', 2], ['lighthouse', 1], ['crane', 2]] },
  { id: 'cherry', name: 'Cherry Hills', seed: 41, size: 84, flora: 'cherry', heart: 'h_koi', trees: 40, blizzards: 3, wisps: 4, twist: 'lanterns',
    pal: P(0x83c26a, 0xb6db7d, 0x7c5a44, 0xeadbb0, [0xffb3d1, 0xffffff, 0xff7aa8, 0xffe08a], 0xa9dcff, 0x3aa6cf, 0x8f8a86),
    objects: [['flower', 24], ['koi', 14], ['bird', 10], ['rabbit', 10], ['lantern', 14], ['fox', 8], ['bench', 6], ['deer', 8], ['cherry', 14], ['cabin', 4], ['house', 5], ['pagoda', 3]] },
  { id: 'oasis', name: 'Desert Oasis', seed: 53, size: 90, flora: 'desert', heart: 'h_sphinx', trees: 20, blizzards: 3, wisps: 4, twist: 'mirrors',
    pal: P(0xe3c57a, 0xd9b062, 0xb5874e, 0xf2dfa6, [0xff6a4d, 0xffd34d, 0xffffff, 0xd16aff], 0x9fdcff, 0x1fb3c4, 0xb88a5a),
    objects: [['cactus', 30], ['lizard', 16], ['bird', 8], ['crate', 10], ['camel', 12], ['palm', 14], ['car', 6], ['tent', 8], ['fountain', 3], ['bus', 3], ['windmill', 2]] },
  { id: 'monastery', name: 'Mountain Monastery', seed: 67, size: 96, flora: 'alpine', heart: 'h_mammoth', trees: 50, blizzards: 4, wisps: 5, twist: 'bells',
    pal: P(0x5f9e58, 0x8bbf6a, 0x6a5242, 0xd8cca4, [0xffffff, 0x8a7aff, 0xffd34d, 0xff6a8a], 0xa6d4ff, 0x2f8fc0, 0x8c8a92),
    objects: [['flower', 24], ['goat', 18], ['bird', 10], ['lantern', 12], ['pine', 14], ['yak', 12], ['bell', 6], ['cabin', 6], ['house', 4], ['stupa', 4], ['windmill', 2]] },
  { id: 'city', name: 'The Frozen City', seed: 79, size: 102, flora: 'city', heart: 'h_clock', trees: 30, blizzards: 4, wisps: 5, twist: 'fountains',
    pal: P(0x76b860, 0x9fcf72, 0x6d6158, 0xd9d0b4, [0xffffff, 0xff5a7a, 0xffd34d, 0x6ac8ff], 0x9ad0ff, 0x2a8fc4, 0x9a9aa2),
    objects: [['bird', 14], ['lamp', 22], ['bench', 12], ['bike', 12], ['duck', 8], ['oak', 10], ['taxi', 14], ['car', 10], ['fountain', 6], ['bus', 6], ['tram', 5], ['house', 6], ['tower', 6]] },
  { id: 'volcano', name: 'Volcano Isle', seed: 97, size: 108, flora: 'volcanic', heart: 'h_dragon', trees: 26, blizzards: 5, wisps: 6, twist: 'vents',
    pal: P(0x5a8e4c, 0x83ad5c, 0x4a3a34, 0x8d7f74, [0xff5a2a, 0xffb14d, 0xffffff, 0xff3a6a], 0xb0c8ff, 0x2a7fb4, 0x3e3836),
    objects: [['lizard', 30], ['bird', 10], ['goat', 14], ['palm', 10], ['obsidian', 16], ['yak', 8], ['tent', 6], ['geyser', 8], ['house', 4], ['lighthouse', 2], ['tower', 3]] },
];

/** The daily Frost Island: the same small island for everyone each day, built from the islands already reached. */
export function dailyDef(day: string, unlocked: number): IslandDef {
  let h = 2166136261; for (const ch of day) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); const seed = (h >>> 0) % 100000 + 1000;
  const pool = ISLANDS.slice(0, Math.max(1, unlocked + 1)); const base = pool[seed % pool.length];
  const objs = new Map<string, number>(); pool.forEach((d, k) => d.objects.forEach(([id, n], j) => { if ((seed + k * 7 + j * 3) % 3 !== 0) objs.set(id, Math.max(objs.get(id) || 0, Math.ceil(n * 0.7))); }));
  return { ...base, id: 'daily', name: 'Frost Island', seed, size: 62, heart: base.heart, objects: [...objs.entries()].slice(0, 22), trees: 30, blizzards: 2, wisps: 3, mult: 1 + unlocked * 0.45 };
}
