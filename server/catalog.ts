import { Dex, Teams } from "@pkmn/sim";
import type { DexEntry, BattleConfig } from "../shared/types.js";
const builds: Record<
  number,
  { moves: string[]; ability: string; item?: string; physical?: boolean }
> = {
  3: {
    moves: ["Energy Ball", "Razor Leaf", "Earth Power", "Giga Drain"],
    ability: "Overgrow",
  },
  6: {
    moves: ["Flamethrower", "Fire Spin", "Air Slash", "Focus Blast"],
    ability: "Blaze",
  },
  9: {
    moves: ["Surf", "Hydro Pump", "Ice Beam", "Aura Sphere"],
    ability: "Torrent",
  },
  25: {
    moves: ["Thunderbolt", "Grass Knot", "Surf", "Volt Switch"],
    ability: "Static",
    item: "Light Ball",
  },
  26: {
    moves: ["Thunderbolt", "Grass Knot", "Focus Blast", "Volt Switch"],
    ability: "Static",
  },
  59: {
    moves: ["Flare Blitz", "Extreme Speed", "Crunch", "Close Combat"],
    ability: "Intimidate",
    physical: true,
  },
  65: {
    moves: ["Psychic", "Shadow Ball", "Energy Ball", "Focus Blast"],
    ability: "Inner Focus",
  },
  68: {
    moves: ["Close Combat", "Rock Slide", "Knock Off", "Bullet Punch"],
    ability: "No Guard",
    physical: true,
  },
  94: {
    moves: ["Shadow Ball", "Sludge Bomb", "Energy Ball", "Thunderbolt"],
    ability: "Cursed Body",
  },
  103: {
    moves: ["Psychic", "Energy Ball", "Sludge Bomb", "Giga Drain"],
    ability: "Chlorophyll",
  },
  130: {
    moves: ["Waterfall", "Ice Fang", "Earthquake", "Crunch"],
    ability: "Intimidate",
    physical: true,
  },
  131: {
    moves: ["Surf", "Ice Beam", "Thunderbolt", "Psychic"],
    ability: "Water Absorb",
  },
  143: {
    moves: ["Body Slam", "Crunch", "Earthquake", "Heavy Slam"],
    ability: "Thick Fat",
    physical: true,
  },
  149: {
    moves: ["Dragon Claw", "Fire Punch", "Earthquake", "Extreme Speed"],
    ability: "Inner Focus",
    physical: true,
  },
};
export const catalog: DexEntry[] = Dex.species
  .all()
  .filter((s) => s.num > 0 && s.num <= 151 && s.name === s.baseSpecies)
  .map((s) => ({
    num: s.num,
    name: s.name,
    types: [...s.types],
    stats: { ...s.baseStats },
    height: s.heightm,
    weight: s.weightkg,
    abilities: Object.values(s.abilities).filter((a): a is string => !!a),
    battleReady: !!builds[s.num],
    moves: builds[s.num]?.moves ?? [],
  }))
  .sort((a, b) => a.num - b.num);
export const readyIds = Object.keys(builds).map(Number);
export function packedRoster(ids: number[]) {
  return Teams.pack(
    ids.map((n) => {
      const s = Dex.species.getByID(
        catalog.find((p) => p.num === n)!.name.toLowerCase() as never,
      );
      const b = builds[n];
      return {
        name: s.name,
        species: s.name,
        item: b.item ?? "Sitrus Berry",
        ability: b.ability,
        moves: b.moves,
        nature: b.physical ? "Adamant" : "Modest",
        level: 50,
        evs: {
          hp: 4,
          atk: b.physical ? 252 : 0,
          def: 0,
          spa: b.physical ? 0 : 252,
          spd: 0,
          spe: 252,
        },
        ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
        gender: "" as const,
        shiny: false,
        happiness: 255,
      };
    }),
  );
}
