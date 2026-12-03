import {
  calculate,
  Generations,
  Pokemon as CalcPokemon,
  Move,
  Field,
} from "@smogon/calc";
import { Dex } from "@pkmn/sim";
import type {
  PokemonView,
  LegalAction,
  Lesson,
  HarnessPlan,
  Counterfactual,
} from "../shared/types.js";
import { catalog } from "./catalog.js";
export const PLANNER_VERSION = "public-risk-v1";
export interface KnownPokemon extends PokemonView {
  level: number;
  ability: string;
  item: string;
  nature: string;
  evs: Record<string, number>;
  ivs: Record<string, number>;
  moves: string[];
}
export interface PlanningObservation {
  turn: number;
  powerReady?: boolean;
  own: KnownPokemon[];
  opponent: PokemonView[];
  publicLog: string[];
  legalActions: LegalAction[];
  memories: Lesson[];
  weather?: string;
}
const gen = Generations.get(9);
const profiles = [
  { name: "balanced · neutral stats", nature: "Serious", evs: {} },
  {
    name: "fast offense · max speed",
    nature: "Timid",
    evs: { spa: 252, spe: 252 },
  },
  {
    name: "bulky · HP and defenses",
    nature: "Calm",
    evs: { hp: 252, def: 128, spd: 128 },
  },
];
const weatherNames: Record<string, string> = {
  sunnyday: "Sun",
  raindance: "Rain",
  sandstorm: "Sand",
  snow: "Snow",
  hail: "Hail",
  desolateland: "Harsh Sunshine",
  primordialsea: "Heavy Rain",
};
function known(p: KnownPokemon) {
  return new CalcPokemon(gen, p.species, {
    level: p.level,
    nature: p.nature as never,
    ability: p.ability as never,
    item: p.item as never,
    evs: p.evs,
    ivs: p.ivs,
    boosts: p.boosts ?? {},
    status: p.status as never,
    curHP: Math.max(1, p.hp),
  });
}
function hidden(p: PokemonView, index: number, log: string[]) {
  const profile = profiles[index];
  const stats = Dex.species.get(p.species).baseStats;
  const fast =
    index === 1
      ? {
          nature: stats.atk >= stats.spa ? "Jolly" : "Timid",
          evs:
            stats.atk >= stats.spa
              ? { atk: 252, spe: 252 }
              : { spa: 252, spe: 252 },
        }
      : profile;
  const abilityLog = [...log]
    .reverse()
    .find((l) => l.startsWith(`|-ability|p2a: ${p.name}|`));
  const ability = abilityLog?.split("|")[3] ?? "No Ability";
  const itemLog = [...log]
    .reverse()
    .find(
      (l) =>
        l.startsWith(`|-item|p2a: ${p.name}|`) ||
        l.startsWith(`|-enditem|p2a: ${p.name}|`),
    );
  const item = itemLog?.startsWith("|-item|") ? itemLog.split("|")[3] : "";
  const calc = new CalcPokemon(gen, p.species, {
    level: 50,
    nature: fast.nature as never,
    evs: fast.evs,
    ability: ability as never,
    item: item as never,
    boosts: p.boosts ?? {},
    status: p.status as never,
  });
  calc.originalCurHP = Math.max(
    1,
    Math.round((calc.maxHP() * p.percent) / 100),
  );
  return calc;
}
function speed(p: CalcPokemon) {
  const b = p.boosts.spe ?? 0;
  return (
    p.rawStats.spe *
    (b >= 0 ? (2 + b) / 2 : 2 / (2 - b)) *
    (p.status === "par" ? 0.5 : 1)
  );
}
function threatMoves(foe: PokemonView, log: string[]) {
  const revealed = [
    ...new Set(
      log
        .filter((l) => l.startsWith(`|move|p2a: ${foe.name}|`))
        .map((l) => l.split("|")[3]),
    ),
  ];
  // A public catalog is a prior, not access to the simulator's hidden move slots.
  const prior = catalog.find((p) => p.name === foe.species)?.moves ?? [];
  const generic = foe.types
    .map(
      (t) =>
        Dex.moves
          .all()
          .find(
            (m) =>
              m.type === t &&
              m.category !== "Status" &&
              m.basePower >= 75 &&
              m.basePower <= 95,
          )?.name,
    )
    .filter((m): m is string => !!m);
  return {
    revealed,
    candidates: [...new Set([...revealed, ...prior, ...generic])]
      .filter((m) => Dex.moves.get(m).category !== "Status")
      .slice(0, 6),
  };
}
function accuracy(move: string) {
  const a = Dex.moves.get(move).accuracy;
  return typeof a === "number" ? a / 100 : 1;
}
function round(n: number) {
  return Math.round(n * 10) / 10;
}
export function planBattle(
  o: PlanningObservation,
  budgetMs = 240,
): HarnessPlan {
  const start = performance.now(),
    own = o.own.find((p) => p.active),
    foe = o.opponent.find((p) => p.active);
  let toolCalls = 0,
    scenarios = 0,
    truncated = false;
  const base: HarnessPlan = {
    version: PLANNER_VERSION,
    turn: o.turn,
    actor: own?.species ?? "Waiting",
    target: foe?.species ?? "Waiting",
    recommended: null,
    alternatives: [],
    assumptions: [
      "Opponent EVs and nature are unknown. Three plausible stat profiles are evaluated.",
      "Unrevealed item/ability effects are modeled as neutral. A hidden immunity or item can invalidate the estimate.",
      "Unrevealed moves come from the public catalog and typed priors; they are hypotheses, not observed facts.",
      "Single-turn damage/risk model with a discounted next-attack estimate for switches. Status procs, healing, and future switches are simplified.",
    ],
    revealedMoves: [],
    hypotheses: profiles.map((p) => p.name),
    toolCalls: 0,
    scenarios: 0,
    durationMs: 0,
    budgetMs,
    truncated: false,
    informationBoundary:
      "Own team build + public species, HP, boosts, status, and revealed battle events only.",
    summary: "Waiting for a legal decision.",
  };
  if (!own || !foe || !o.legalActions.length) return base;
  const threats = threatMoves(foe, o.publicLog);
  base.revealedMoves = threats.revealed;
  const field = new Field({ weather: weatherNames[o.weather ?? ""] as never });
  const cache = new Map<
    string,
    { low: number; high: number; mean: number; ko: number }
  >();
  function damage(
    attacker: CalcPokemon,
    defender: CalcPokemon,
    name: string,
    boost = false,
  ) {
    const key = JSON.stringify([
      attacker.name,
      attacker.nature,
      attacker.evs,
      attacker.boosts,
      attacker.item,
      attacker.ability,
      attacker.curHP(),
      attacker.status,
      defender.name,
      defender.nature,
      defender.evs,
      defender.boosts,
      defender.item,
      defender.ability,
      defender.curHP(),
      defender.status,
      name,
      boost,
    ]);
    if (cache.has(key)) return cache.get(key)!;
    if (performance.now() - start > budgetMs)
      throw new Error("planning-budget");
    toolCalls++;
    const result = calculate(
      gen,
      attacker.clone(),
      defender.clone(),
      new Move(
        gen,
        name,
        boost
          ? { overrides: { basePower: Dex.moves.get(name).basePower * 2 } }
          : {},
      ),
      field.clone(),
    );
    const [low, high] = result.range();
    const raw = result.damage;
    const rolls =
      typeof raw === "number"
        ? [raw]
        : Array.isArray(raw[0])
          ? (raw as number[][]).flat()
          : (raw as number[]);
    const acc = accuracy(name);
    const value = {
      low: (low / defender.maxHP()) * 100,
      high: (high / defender.maxHP()) * 100,
      mean: ((low + high) / 2 / defender.maxHP()) * 100 * acc,
      ko:
        (rolls.filter((n) => n >= defender.curHP()).length /
          Math.max(1, rolls.length)) *
        acc,
    };
    cache.set(key, value);
    return value;
  }
  const alternatives: Counterfactual[] = [];
  for (const action of o.legalActions) {
    const actor =
      action.kind === "switch"
        ? o.own[Number(action.command.split(" ")[1]) - 1]
        : own;
    if (!actor) continue;
    const estimates: {
      score: number;
      out: number[];
      incoming: number[];
      ko: number;
      faint: number;
    }[] = [];
    const evidence = o.memories.find(
      (m) =>
        m.actor === actor.species &&
        m.target === foe.species &&
        m.move === action.label &&
        !!m.power === !!o.powerReady,
    );
    try {
      for (let h = 0; h < profiles.length; h++) {
        const mine = known(actor),
          enemy = hidden(foe, h, o.publicLog);
        const attacks =
          action.kind === "move"
            ? [action.label]
            : actor.moves.filter((m) => Dex.moves.get(m).category !== "Status");
        let outgoing = { low: 0, high: 0, mean: 0, ko: 0 };
        for (const move of attacks) {
          const value = damage(
            mine,
            enemy,
            move,
            !!o.powerReady && action.kind === "move",
          );
          if (value.mean > outgoing.mean) outgoing = value;
        }
        if (evidence) {
          const w = Math.min(0.35, evidence.samples / (evidence.samples + 8));
          outgoing = {
            ...outgoing,
            mean: outgoing.mean * (1 - w) + evidence.damage * w,
          };
        }
        const responses = threats.candidates.length
          ? threats.candidates
          : ["Tackle"];
        for (const reply of responses) {
          const incoming = damage(enemy, mine, reply);
          const first =
            action.kind === "move" &&
            (Dex.moves.get(action.label).priority >
              Dex.moves.get(reply).priority ||
              (Dex.moves.get(action.label).priority ===
                Dex.moves.get(reply).priority &&
                speed(mine) >= speed(enemy)));
          const canAttack =
            action.kind === "switch" ? 0 : first ? 1 : 1 - incoming.ko;
          const ko = outgoing.ko * canAttack;
          const faint = incoming.ko * (first ? 1 - outgoing.ko : 1);
          const dealt = Math.min(foe.percent, outgoing.mean) * canAttack;
          const lost =
            Math.min(actor.percent, incoming.mean) *
            (first ? 1 - outgoing.ko : 1);
          const future =
            action.kind === "switch"
              ? Math.min(foe.percent, outgoing.mean) * 0.55 * (1 - incoming.ko)
              : 0;
          const score =
            dealt -
            lost * 0.9 +
            ko * 52 -
            faint * 68 +
            future -
            (action.kind === "switch" ? 7 : 0);
          estimates.push({
            score,
            out: [outgoing.low, outgoing.high],
            incoming: [incoming.low, incoming.high],
            ko,
            faint,
          });
          scenarios++;
        }
      }
    } catch {
      truncated = true;
      break;
    }
    const n = Math.max(1, estimates.length);
    const mean = estimates.reduce((s, e) => s + e.score, 0) / n;
    const worst = Math.min(...estimates.map((e) => e.score));
    const score = 0.7 * mean + 0.3 * worst;
    const ko = estimates.reduce((s, e) => s + e.ko, 0) / n,
      faint = estimates.reduce((s, e) => s + e.faint, 0) / n;
    alternatives.push({
      command: action.command,
      label: action.label,
      kind: action.kind,
      score: round(score),
      damageRange: [
        round(Math.min(...estimates.map((e) => e.out[0]))),
        round(Math.max(...estimates.map((e) => e.out[1]))),
      ],
      incomingRange: [
        round(Math.min(...estimates.map((e) => e.incoming[0]))),
        round(Math.max(...estimates.map((e) => e.incoming[1]))),
      ],
      koProbability: round(ko * 100) / 100,
      faintProbability: round(faint * 100) / 100,
      evidenceSamples: evidence?.samples ?? 0,
      scenarios: estimates.length,
      reason:
        action.kind === "switch"
          ? `Trade one action for ${actor.species}'s matchup; immediate incoming damage is included.`
          : `${Math.round(ko * 100)}% modeled KO chance; ${Math.round(faint * 100)}% modeled faint risk across plausible replies.`,
    });
  }
  alternatives.sort(
    (a, b) => b.score - a.score || a.command.localeCompare(b.command),
  );
  // A partial matrix cannot fairly rank completed candidates against unevaluated ones.
  const complete = !truncated && alternatives.length === o.legalActions.length;
  const best = complete ? alternatives[0] : null;
  return {
    ...base,
    alternatives,
    recommended: best?.command ?? null,
    toolCalls,
    scenarios,
    durationMs: round(performance.now() - start),
    truncated,
    summary: best
      ? `${best.label} has the strongest risk-adjusted score (${best.score}) across ${scenarios} modeled responses. ${best.reason}`
      : "Planning budget or calculator support limit reached; use the validated local-policy fallback.",
  };
}
