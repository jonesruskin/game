// Everything that can be found frozen in the ice. req = the heat needed to thaw it; size = its footprint radius
// (world units); value = warmth it pays. Kinds decide how it behaves once free (critters hop away, homes light up).
export type Kind = 'critter' | 'plant' | 'thing' | 'home' | 'heart';
export interface ObjType { id: string; name: string; req: number; size: number; kind: Kind }
const T = (id: string, name: string, req: number, size: number, kind: Kind): ObjType => ({ id, name, req, size, kind });
export const CATALOG: ObjType[] = [
  T('flower', 'Snowdrop', 1, 0.45, 'plant'), T('mushroom', 'Toadstool', 2, 0.45, 'plant'), T('rabbit', 'Rabbit', 3, 0.55, 'critter'),
  T('bird', 'Robin', 4, 0.5, 'critter'), T('hedgehog', 'Hedgehog', 5, 0.55, 'critter'), T('bush', 'Berry Bush', 6, 0.9, 'plant'),
  T('duck', 'Duck', 7, 0.6, 'critter'), T('fox', 'Fox', 9, 0.85, 'critter'), T('sheep', 'Sheep', 11, 1.0, 'critter'),
  T('bench', 'Bench', 13, 1.1, 'thing'), T('bike', 'Bicycle', 15, 1.0, 'thing'), T('deer', 'Deer', 18, 1.2, 'critter'),
  T('scarecrow', 'Scarecrow', 21, 1.0, 'thing'), T('cow', 'Cow', 26, 1.5, 'critter'), T('oak', 'Oak Tree', 32, 2.0, 'plant'),
  T('car', 'Little Car', 38, 1.9, 'thing'), T('tractor', 'Tractor', 46, 2.0, 'thing'), T('cabin', 'Cabin', 60, 2.8, 'home'),
  T('boat', 'Fishing Boat', 72, 2.8, 'thing'), T('house', 'Cottage', 88, 3.2, 'home'), T('bus', 'Bus', 105, 3.2, 'thing'),
  T('windmill', 'Windmill', 125, 3.0, 'home'), T('lighthouse', 'Lighthouse', 150, 2.6, 'home'),
  // island specials
  T('pine', 'Pine Tree', 28, 1.8, 'plant'), T('elk', 'Elk', 34, 1.6, 'critter'), T('sled', 'Sled', 12, 1.0, 'thing'),
  T('crab', 'Crab', 5, 0.55, 'critter'), T('seal', 'Seal', 16, 1.2, 'critter'), T('crate', 'Cargo Crate', 30, 1.6, 'thing'), T('crane', 'Harbour Crane', 140, 3.0, 'home'),
  T('lantern', 'Stone Lantern', 14, 0.8, 'thing'), T('koi', 'Koi', 8, 0.6, 'critter'), T('cherry', 'Cherry Tree', 36, 2.0, 'plant'), T('pagoda', 'Pagoda', 160, 3.2, 'home'),
  T('cactus', 'Cactus', 6, 0.6, 'plant'), T('camel', 'Camel', 30, 1.6, 'critter'), T('palm', 'Palm Tree', 40, 1.8, 'plant'), T('tent', 'Desert Tent', 70, 2.6, 'home'),
  T('goat', 'Goat', 12, 0.9, 'critter'), T('yak', 'Yak', 44, 1.7, 'critter'), T('bell', 'Temple Bell', 90, 2.2, 'thing'), T('stupa', 'Stupa', 170, 3.2, 'home'),
  T('lamp', 'Street Lamp', 10, 0.6, 'thing'), T('taxi', 'Taxi', 42, 1.9, 'thing'), T('fountain', 'Fountain', 80, 2.6, 'thing'), T('tram', 'Tram', 130, 3.4, 'thing'), T('tower', 'Apartment Block', 190, 3.6, 'home'),
  T('lizard', 'Fire Lizard', 9, 0.6, 'critter'), T('obsidian', 'Obsidian Spire', 55, 1.6, 'thing'), T('geyser', 'Hot Spring', 110, 2.6, 'thing'),
  T('iceberg', 'Iceberg', 90, 2.4, 'thing'),
  // hearts: one giant at the centre of each island
  T('h_oak', 'The Great Oak', 150, 4.6, 'heart'), T('h_elk', 'The Elk King', 230, 4.6, 'heart'), T('h_whale', 'The Snow Whale', 330, 5.4, 'heart'),
  T('h_koi', 'The Dragon Koi', 450, 5.4, 'heart'), T('h_sphinx', 'The Sand Cat', 600, 5.6, 'heart'), T('h_mammoth', 'The Mammoth', 780, 5.8, 'heart'),
  T('h_clock', 'The Clock Tower', 1000, 5.2, 'heart'), T('h_dragon', 'The Ember Dragon', 1300, 6.4, 'heart'),
];
export const TYPE: Record<string, ObjType> = Object.fromEntries(CATALOG.map((t) => [t.id, t]));
