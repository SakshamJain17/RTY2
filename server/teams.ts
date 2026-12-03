import { packedRoster } from "./catalog.js";
import { Teams } from "@pkmn/sim";
import type { BattleConfig } from "../shared/types.js";
const kanto = `Blastoise @ Sitrus Berry
Ability: Torrent
Level: 50
EVs: 4 HP / 252 SpA / 252 Spe
Modest Nature
- Surf
- Ice Beam
- Dark Pulse
- Aura Sphere

Venusaur @ Sitrus Berry
Ability: Overgrow
Level: 50
EVs: 4 HP / 252 SpA / 252 Spe
Modest Nature
- Energy Ball
- Sludge Bomb
- Earth Power
- Giga Drain

Arcanine @ Sitrus Berry
Ability: Intimidate
Level: 50
EVs: 4 HP / 252 Atk / 252 Spe
Adamant Nature
- Flare Blitz
- Extreme Speed
- Crunch
- Close Combat`;
const electric = `Pikachu @ Light Ball
Ability: Static
Level: 50
EVs: 4 HP / 252 SpA / 252 Spe
Timid Nature
- Thunderbolt
- Grass Knot
- Surf
- Volt Switch

Gengar @ Sitrus Berry
Ability: Cursed Body
Level: 50
EVs: 4 HP / 252 SpA / 252 Spe
Timid Nature
- Shadow Ball
- Sludge Bomb
- Energy Ball
- Thunderbolt

Dragonite @ Sitrus Berry
Ability: Inner Focus
Level: 50
EVs: 4 HP / 252 Atk / 252 Spe
Adamant Nature
- Dragon Claw
- Fire Punch
- Earthquake
- Extreme Speed`;
const opposition = `Charizard @ Sitrus Berry
Ability: Blaze
Level: 50
EVs: 4 HP / 252 SpA / 252 Spe
Timid Nature
- Flamethrower
- Air Slash
- Dragon Pulse
- Focus Blast

Gyarados @ Sitrus Berry
Ability: Intimidate
Level: 50
EVs: 4 HP / 252 Atk / 252 Spe
Adamant Nature
- Waterfall
- Ice Fang
- Earthquake
- Crunch

Raichu @ Sitrus Berry
Ability: Static
Level: 50
EVs: 4 HP / 252 SpA / 252 Spe
Timid Nature
- Thunderbolt
- Grass Knot
- Focus Blast
- Volt Switch`;
export function teams(
  config: Pick<BattleConfig, "team" | "roster" | "opponentRoster">,
) {
  return {
    p1: config.roster
      ? packedRoster(config.roster)
      : Teams.pack(
          Teams.import(config.team === "electric" ? electric : kanto)!,
        ),
    p2: config.opponentRoster
      ? packedRoster(config.opponentRoster)
      : Teams.pack(Teams.import(opposition)!),
  };
}
