import { useEffect, useRef, useState } from "react";
import CinematicAttack from "./CinematicAttack";
import type { BattleSnapshot, PokemonView } from "../shared/types";
export interface AnimationCue {
  id: number;
  kind: "move" | "damage" | "heal" | "switch" | "faint" | "status" | "message";
  side: "p1" | "p2";
  text: string;
  type: string;
  move?: string;
  durationMs?: number;
  hit?: boolean;
  power?: boolean;
  percent?: number;
  pokemon?: PokemonView;
}
const moveTypes: Record<string, string> = {
  Surf: "Water",
  "Hydro Pump": "Water",
  "Fire Spin": "Fire",
  "Razor Leaf": "Grass",
  "Leaf Blade": "Grass",
  Waterfall: "Water",
  "Ice Beam": "Ice",
  "Ice Fang": "Ice",
  Flamethrower: "Fire",
  "Flare Blitz": "Fire",
  "Fire Punch": "Fire",
  Thunderbolt: "Electric",
  "Volt Switch": "Electric",
  "Energy Ball": "Grass",
  "Giga Drain": "Grass",
  "Grass Knot": "Grass",
  "Sludge Bomb": "Poison",
  Psychic: "Psychic",
  "Shadow Ball": "Ghost",
  "Dark Pulse": "Dark",
  Crunch: "Dark",
  "Knock Off": "Dark",
  Earthquake: "Ground",
  "Earth Power": "Ground",
  "Aura Sphere": "Fighting",
  "Close Combat": "Fighting",
  "Focus Blast": "Fighting",
  "Air Slash": "Flying",
  "Dragon Pulse": "Dragon",
  "Dragon Claw": "Dragon",
  "Rock Slide": "Rock",
  "Bullet Punch": "Steel",
  "Heavy Slam": "Steel",
};
export function parseCues(
  lines: string[],
  battle: BattleSnapshot,
): AnimationCue[] {
  const cues: AnimationCue[] = [];
  for (const [i, line] of lines.entries()) {
    const p = line.split("|");
    const side = p[2]?.startsWith("p1") ? "p1" : "p2";
    const name = p[2]?.split(": ")[1];
    if (p[1] === "move") {
      cues.push({
        id: i,
        kind: "move",
        side,
        text: `${name} used ${p[3]}!`,
        type: moveTypes[p[3]] ?? "Normal",
        move: p[3],
        hit: !lines
          .slice(
            i + 1,
            lines.findIndex(
              (l, n) =>
                n > i && (l.startsWith("|move|") || l.startsWith("|turn|")),
            ) > i
              ? lines.findIndex(
                  (l, n) =>
                    n > i && (l.startsWith("|move|") || l.startsWith("|turn|")),
                )
              : undefined,
          )
          .some((l) => l.startsWith("|-miss|") || l.startsWith("|-immune|")),
        power:
          side === "p1" &&
          lines
            .slice(Math.max(0, i - 4), i)
            .some((l) => l.includes("REMATCH POWER:")),
      });
    } else if (["-damage", "-heal"].includes(p[1])) {
      const [hp, max] = p[3].split(" ")[0].split("/").map(Number);
      const percent = max ? Math.ceil((hp / max) * 100) : 0;
      cues.push({
        id: i,
        kind: p[1] === "-heal" ? "heal" : "damage",
        side,
        text: p[1] === "-heal" ? "HP restored!" : "Hit!",
        type: "Normal",
        percent,
      });
    } else if (p[1] === "switch" || p[1] === "drag") {
      const species = p[3].split(",")[0];
      const pokemon = (side === "p1" ? battle.team : battle.opponentTeam).find(
        (v) => v.species === species,
      );
      cues.push({
        id: i,
        kind: "switch",
        side,
        text: `Go, ${species}!`,
        type: "Normal",
        pokemon: pokemon
          ? {
              ...pokemon,
              hp: Number(p[4].split("/")[0]),
              percent: p[4].includes("/")
                ? Math.ceil(
                    (Number(p[4].split("/")[0]) /
                      Number(p[4].split("/")[1].split(" ")[0])) *
                      100,
                  )
                : 0,
              fainted: false,
            }
          : undefined,
      });
    } else if (p[1] === "faint") {
      cues.push({
        id: i,
        kind: "faint",
        side,
        text: `${name} fainted!`,
        type: "Normal",
        percent: 0,
      });
    } else if (
      p[1] === "-supereffective" ||
      p[1] === "-resisted" ||
      p[1] === "-immune" ||
      p[1] === "-miss" ||
      p[1] === "cant"
    ) {
      cues.push({
        id: i,
        kind: "message",
        side,
        text: {
          "-supereffective": "It’s super effective!",
          "-resisted": "It’s not very effective…",
          "-immune": "It doesn’t affect the target!",
          "-miss": "The attack missed!",
          cant: `${name} could not move!`,
        }[p[1]]!,
        type: "Normal",
      });
    } else if (p[1] === "-status") {
      cues.push({
        id: i,
        kind: "status",
        side,
        text: `${name}: ${p[3].toUpperCase()}`,
        type: "Poison",
      });
    }
  }
  return cues;
}
export function useBattleAnimation(battle: BattleSnapshot | null) {
  const [own, setOwn] = useState<PokemonView | null>(null),
    [foe, setFoe] = useState<PokemonView | null>(null),
    [cue, setCue] = useState<AnimationCue | null>(null),
    [animating, setAnimating] = useState(false);
  const previous = useRef({ id: "", length: 0 });
  const queue = useRef<AnimationCue[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(battle);
  latest.current = battle;
  const serial = useRef(0);
  const active = useRef(false);
  function sync(b: BattleSnapshot) {
    setOwn(b.team.find((p) => p.active) ?? null);
    setFoe(b.opponentTeam.find((p) => p.active) ?? null);
  }
  function play() {
    if (!queue.current.length) {
      active.current = false;
      setAnimating(false);
      setCue(null);
      if (latest.current) sync(latest.current);
      return;
    }
    active.current = true;
    setAnimating(true);
    const item = { ...queue.current.shift()!, id: ++serial.current };

    const update = item.side === "p1" ? setOwn : setFoe;
    if (item.kind === "switch" && item.pokemon)
      update({ ...item.pokemon, active: true });
    if (item.percent !== undefined)
      update((p) =>
        p
          ? {
              ...p,
              hp: Math.round((p.maxhp * item.percent!) / 100),
              percent: item.percent!,
              fainted: item.kind === "faint",
            }
          : p,
      );
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const duration = reduced
      ? 20
      : queue.current.length > 14
        ? 130
        : item.kind === "move"
          ? 1100
          : item.kind === "damage"
            ? 330
            : item.kind === "faint"
              ? 1100
              : 280;
    setCue({ ...item, durationMs: duration });
    timer.current = setTimeout(play, duration);
  }
  useEffect(() => {
    if (!battle) return;
    if (previous.current.id !== battle.id) {
      if (timer.current) clearTimeout(timer.current);
      queue.current = [];
      active.current = false;
      setAnimating(false);
      setCue(null);
      sync(battle);
      previous.current = { id: battle.id, length: battle.log.length };
      return;
    }
    if (battle.log.length > previous.current.length) {
      const next = parseCues(battle.log.slice(previous.current.length), battle);
      previous.current.length = battle.log.length;
      queue.current.push(...next);
      if (!active.current) play();
    }
  }, [battle?.id, battle?.log.length]);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return { own, foe, cue, animating };
}
export function AttackEffects({ cue }: { cue: AnimationCue | null }) {
  if (!cue) return null;
  return (
    <>
      <div className="battle-dialogue" key={`text-${cue.id}`} role="status">
        <span className="dialogue-cursor">▶</span>
        {cue.power ? "POWER ×2 · " : ""}
        {cue.text}
        <span className="dialogue-end">▼</span>
      </div>
      {cue.kind === "move" && <CinematicAttack key={cue.id} cue={cue} />}
      {(cue.kind === "damage" || cue.kind === "heal") && (
        <span
          key={`damage-${cue.id}`}
          className={`damage-number damage-${cue.side} ${cue.kind === "heal" ? "healing" : ""}`}
        >
          {cue.kind === "heal" ? "+ HP" : `${cue.percent}% HP`}
        </span>
      )}
    </>
  );
}
