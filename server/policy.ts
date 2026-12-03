import { Dex } from "@pkmn/sim";
import type { LegalAction, Lesson, PokemonView } from "../shared/types.js";
export function multiplier(type: string, types: string[]) {
  if (!Dex.getImmunity(type, types)) return 0;
  return 2 ** Dex.getEffectiveness(type, types);
}
export function rankActions(
  actions: LegalAction[],
  own: PokemonView,
  foe: PokemonView,
  team: PokemonView[],
  memories: Lesson[],
): LegalAction[] {
  return actions
    .map((a) => {
      if (a.kind === "switch") {
        const replacement = team[Number(a.command.split(" ")[1]) - 1];
        const incoming = Math.max(
          ...foe.types.map((t) => multiplier(t, own.types)),
        );
        const risk = Math.max(
          ...foe.types.map((t) => multiplier(t, replacement.types)),
        );
        const advantage = Math.max(
          ...replacement.types.map((t) => multiplier(t, foe.types)),
        );
        const score =
          incoming >= 2 && risk < incoming
            ? 100 + (incoming - risk) * 22 + advantage * 8
            : 5 + advantage * 6 - risk * 10;
        return { ...a, score };
      }
      const move = Dex.moves.get(a.label);
      const eff = multiplier(a.type, foe.types);
      const accuracy =
        typeof move.accuracy === "number" ? move.accuracy / 100 : 1;
      const stab = own.types.includes(a.type) ? 1.5 : 1;
      let score = (a.power || 30) * eff * stab * accuracy;
      if (move.priority > 0 && foe.percent < 25) score += 55;
      const lesson = memories.find(
        (m) =>
          m.actor === own.species &&
          m.target === foe.species &&
          m.move === a.label &&
          !m.power,
      );
      // Empirical damage is contextual evidence, never a guaranteed damage prediction.
      if (lesson) {
        const weight = Math.min(0.55, lesson.samples / (lesson.samples + 4));
        score = score * (1 - weight) + lesson.damage * 3 * weight;
      }
      return { ...a, effectiveness: eff, score: Math.round(score * 100) / 100 };
    })
    .sort((a, b) => b.score - a.score || a.command.localeCompare(b.command));
}
