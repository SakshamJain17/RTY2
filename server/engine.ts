import {
  Battle,
  Dex,
  PRNG,
  extractChannelMessages,
  type Side,
  type Pokemon,
} from "@pkmn/sim";
import { randomUUID } from "node:crypto";
import type {
  BattleConfig,
  BattleSnapshot,
  LegalAction,
  PokemonView,
  TraceEvent,
  Lesson,
  HarnessPlan,
} from "../shared/types.js";
import { teams } from "./teams.js";
import { rankActions } from "./policy.js";
import { requestDecision, modelConfigured } from "./model.js";
import { planBattle, type PlanningObservation } from "./planner.js";
import { checkProposal, makeCapsule, type DecisionCapsule } from "./skeptic.js";
import { Store } from "./store.js";
export function view(p: Pokemon, publicOnly = false): PokemonView {
  return {
    name: p.name,
    species: p.species.name,
    num: p.species.num,
    types: [...p.getTypes()],
    hp: publicOnly ? Math.ceil((p.hp / p.maxhp) * 100) : p.hp,
    maxhp: publicOnly ? 100 : p.maxhp,
    percent: Math.ceil((p.hp / p.maxhp) * 100),
    status: p.status,
    boosts: { ...p.boosts },
    active: p.isActive,
    fainted: p.fainted || p.hp === 0,
  };
}
export function legalActions(side: Side): LegalAction[] {
  const req = side.activeRequest;
  if (!req || req.wait || req.teamPreview) return [];
  const options: LegalAction[] = [];
  if (!req.forceSwitch && "active" in req) {
    for (const [i, m] of req.active[0].moves.entries()) {
      if (!m.disabled && (m.pp === undefined || m.pp > 0)) {
        const move = Dex.moves.get(m.id);
        options.push({
          command: `move ${i + 1}`,
          label: m.move,
          kind: "move",
          type: move.type,
          power: move.basePower,
          pp: m.pp,
          score: 0,
          effectiveness: 1,
        });
      }
    }
  }
  const trapped = !req.forceSwitch && "active" in req && req.active[0].trapped;
  if (!trapped)
    side.pokemon.forEach((p, i) => {
      if (!p.isActive && !p.fainted && p.hp > 0)
        options.push({
          command: `switch ${i + 1}`,
          label: p.species.name,
          kind: "switch",
          type: p.types[0],
          power: 0,
          score: 0,
          effectiveness: 1,
        });
    });
  return options;
}
export class BattleSession {
  readonly id = randomUUID();
  readonly sim: Battle;
  readonly createdAt = new Date().toISOString();
  status: BattleSnapshot["status"] = "ready";
  events: TraceEvent[] = [];
  lastAction: string | null = null;
  decisions = 0;
  memoriesUsed = 0;
  fallbacks = 0;
  busy = false;
  plan: HarnessPlan | null = null;
  capsule: DecisionCapsule | null = null;
  planningObservation: PlanningObservation | null = null;
  attacksExecuted = 0;
  powerQueued = false;
  checked = 0;
  withinRange = 0;
  absoluteError = 0;
  timer: ReturnType<typeof setTimeout> | null = null;
  provider: "local" | "endpoint";
  evaluation: boolean;
  frozenMemories?: Lesson[];
  onUpdate: () => void = () => {};
  constructor(
    readonly owner: string,
    readonly config: BattleConfig,
    readonly store: Store,
    options: { evaluation?: boolean; memories?: Lesson[] } = {},
  ) {
    this.evaluation = !!options.evaluation;
    this.frozenMemories = options.memories;
    this.provider =
      modelConfigured() && !this.evaluation ? "endpoint" : "local";
    const t = teams(config);
    const seed = PRNG.convertSeed([
      config.seed % 65536,
      12345,
      (config.seed * 17) % 65536,
      54321,
    ]);
    this.sim = new Battle({
      formatid: "gen9customgame" as never,
      seed,
      p1: { name: "Rematch", team: t.p1 },
      p2: { name: config.opponent, team: t.p2 },
    });
    this.sim.onEvent(
      "BasePower",
      this.sim.format,
      (basePower: number, pokemon: Pokemon) =>
        pokemon.side.id === "p1" && this.powerQueued
          ? basePower * 2
          : undefined,
    );
    if (this.sim.requestState === "teampreview")
      this.sim.makeChoices("team 123", "team 123");
    this.event(
      "system",
      `Real Showdown battle initialized. Seed ${config.seed}. ${config.mode === "harness" ? "Persistent memory enabled." : "Memory disabled for baseline."}`,
    );
    this.persist();
  }
  event(phase: TraceEvent["phase"], message: string) {
    this.events.push({
      id: (this.events.at(-1)?.id ?? 0) + 1,
      turn: this.sim.turn,
      phase,
      message,
      at: new Date().toISOString(),
    });
    if (this.events.length > 1200) this.events.shift();
  }
  memories() {
    return this.config.mode === "harness"
      ? (this.frozenMemories ?? this.store.lessons(this.owner))
      : [];
  }
  ranked(side = this.sim.sides[0], memory = true) {
    const own = side.active[0],
      foe = side.foe.active[0];
    if (!own || !foe) return legalActions(side);
    return rankActions(
      side.id === "p1" && this.config.arcade
        ? this.threeAttacks(side)
        : legalActions(side),
      view(own),
      view(foe, true),
      side.pokemon.map((p) => view(p)),
      memory ? this.memories() : [],
    );
  }
  threeAttacks(side: Side) {
    const all = legalActions(side);
    return [
      ...all.filter((a) => a.kind === "move").slice(0, 3),
      ...all.filter((a) => a.kind === "switch"),
    ];
  }
  get powerReady() {
    return !!this.config.arcade && this.attacksExecuted % 3 === 2;
  }
  inspect() {
    const own = this.sim.sides[0];
    const observation: PlanningObservation = {
      turn: this.sim.turn,
      own: own.pokemon.map((p) => ({
        ...view(p),
        level: p.level,
        ability: Dex.abilities.get(p.ability).name,
        item: Dex.items.get(p.item).name,
        nature: p.set.nature ?? "Serious",
        evs: { ...p.set.evs },
        ivs: { ...p.set.ivs },
        moves: p.moveSlots
          .filter((m) => m.pp > 0 && !m.disabled)
          .map((m) => Dex.moves.get(m.id).name),
      })),
      opponent: this.sim.sides[1].pokemon.map((p) => view(p, true)),
      publicLog: extractChannelMessages(this.sim.log.join("\n"), [0])[0],
      legalActions: this.config.arcade
        ? this.threeAttacks(own)
        : legalActions(own),
      powerReady: this.powerReady,
      memories: this.memories(),
      weather: this.sim.field.weather,
    };
    this.planningObservation = observation;
    this.plan = planBattle(observation);
    return this.plan;
  }
  snapshot(): BattleSnapshot {
    const result = this.sim.ended
      ? this.sim.winner === "Rematch"
        ? "win"
        : this.sim.winner
          ? "loss"
          : "draw"
      : null;
    const log = extractChannelMessages(this.sim.log.join("\n"), [0])[0].filter(
      (l) => !l.startsWith("|request|") && !l.startsWith("|debug|"),
    );
    return {
      id: this.id,
      config: this.config,
      status: this.status,
      turn: this.sim.turn,
      winner: this.sim.ended ? this.sim.winner || "Draw" : null,
      result,
      team: this.sim.sides[0].pokemon.map((p) => view(p)),
      opponentTeam: this.sim.sides[1].pokemon.map((p) => view(p, true)),
      actions: this.sim.ended ? [] : this.ranked(),
      events: this.events,
      log,
      lastAction: this.lastAction,
      memoriesUsed: this.memoriesUsed,
      decisions: this.decisions,
      fallbacks: this.fallbacks,
      createdAt: this.createdAt,
      updatedAt: new Date().toISOString(),
      provider: this.provider,
      plan: this.plan,
      gate: this.capsule?.gate ?? null,
      capsule: this.capsule,
      attacksExecuted: this.attacksExecuted,
      powerReady: this.powerReady,
      calibration: {
        checked: this.checked,
        withinRange: this.withinRange,
        meanAbsoluteError: this.checked
          ? Math.round((this.absoluteError / this.checked) * 10) / 10
          : null,
      },
    };
  }
  persist() {
    if (!this.evaluation) this.store.saveBattle(this.owner, this.snapshot());
    this.onUpdate();
  }
  async step(manual?: string) {
    if (this.busy) throw new Error("A turn is already being processed");
    if (["finished", "stopped", "error"].includes(this.status))
      throw new Error("This battle has ended");
    this.busy = true;
    try {
      const own = this.sim.sides[0],
        enemy = this.sim.sides[1];
      const ranked = this.ranked();
      const foeBefore = enemy.active[0];
      const actorBefore = own.active[0];
      const before = {
        turn: this.sim.turn,
        actor: actorBefore?.species.name,
        target: foeBefore?.species.name,
        hp: foeBefore?.hp ?? 0,
        maxhp: foeBefore?.maxhp ?? 1,
      };
      const relevant = this.memories().filter(
        (m) =>
          m.actor === before.actor &&
          m.target === before.target &&
          !!m.power === this.powerReady,
      );
      this.event(
        "observe",
        `${before.actor} faces ${before.target}. ${ranked.length} legal actions available.`,
      );
      this.memoriesUsed += relevant.length;
      this.event(
        "retrieve",
        relevant.length
          ? `Retrieved ${relevant.length} matchup observations (${relevant.reduce((n, m) => n + m.samples, 0)} samples).`
          : "No prior evidence for this matchup. Using type and move heuristics.",
      );
      this.plan = null;
      this.planningObservation = null;
      this.capsule = null;
      let selected = ranked[0];
      let summary = selected
        ? `${selected.label}: ${selected.kind === "switch" ? "improve the matchup" : `${selected.effectiveness}× type effectiveness; score ${selected.score.toFixed(1)}`}.`
        : "Waiting for opponent replacement.";
      if (this.config.planning !== false && ranked.length) {
        const report = this.inspect();
        this.plan = report;
        const suggested = ranked.find((a) => a.command === report.recommended);
        this.event(
          "retrieve",
          `Damage tool: ${report.toolCalls} calculations, ${report.scenarios} counterfactual responses, ${report.durationMs} ms. ${report.truncated ? "Budget fallback." : "Public-observation boundary enforced."}`,
        );
        if (suggested) {
          selected = suggested;
          summary = report.summary;
        }
      }
      if (manual) {
        const found = ranked.find((a) => a.command === manual);
        if (!found) throw new Error("Action is not currently legal");
        selected = found;
        summary = `Trainer override: ${found.label}.`;
      } else if (this.provider === "endpoint" && ranked.length) {
        try {
          const d = await requestDecision(
            {
              observation: {
                turn: this.sim.turn,
                own: own.pokemon.map((p) => view(p)),
                opponent: enemy.pokemon.map((p) => view(p, true)),
              },
              legalActions: ranked,
              memories: relevant,
              counterfactuals: this.plan,
            },
            AbortSignal.timeout(8000),
          );
          const found = ranked.find((a) => a.command === d.action);
          if (!found) throw new Error("Endpoint chose an illegal action");
          selected = found;
          summary = d.summary;
        } catch {
          this.fallbacks++;
          this.event(
            "system",
            "Model endpoint failed, timed out, or returned an illegal action. Using validated local fallback.",
          );
        }
      }
      if (this.status === "stopped") return this.snapshot();
      if (selected && this.plan && this.planningObservation) {
        const gate = checkProposal(this.plan, selected.command, ranked.map(a => a.command), !!manual);
        this.capsule = makeCapsule(this.planningObservation, this.plan, gate, !!manual);
        if (gate.executed && gate.executed !== selected.command) {
          selected = ranked.find(a => a.command === gate.executed)!;
          summary = gate.reason;
        }
        this.event("validate", `Skeptic ${gate.verdict}: ${gate.reason}`);
      }
      this.event("decide", summary);
      this.event(
        "validate",
        selected
          ? `${selected.command} is legal. Action and turn budgets checked.`
          : "No action required on this side.",
      );
      const enemyRanked = this.ranked(enemy, false);
      let enemyChoice = enemyRanked[0];
      if (this.config.opponent === "aggressor")
        enemyChoice =
          enemyRanked
            .filter((a) => a.kind === "move")
            .sort((a, b) => b.power - a.power)[0] ?? enemyChoice;
      if (this.config.opponent === "wildcard" && enemyRanked.length)
        enemyChoice =
          enemyRanked[
            (this.config.seed + this.decisions * 7) % enemyRanked.length
          ];
      const logStart = this.sim.log.length;
      this.powerQueued =
        !!selected && selected.kind === "move" && this.powerReady;
      if (this.powerQueued)
        this.sim.add(
          "message",
          `REMATCH POWER: ${selected.label} has 2x base power this attack.`,
        );
      if (selected) {
        if (!this.sim.choose("p1", selected.command))
          throw new Error("Simulator rejected the selected action");
        this.lastAction = selected.label;
        this.decisions++;
      }
      if (enemyChoice && !this.sim.choose("p2", enemyChoice.command))
        throw new Error("Simulator rejected opponent action");
      this.event(
        "act",
        selected
          ? `Submitted ${selected.label}. Simulator resolved the turn.`
          : "Opponent replacement resolved.",
      );
      const boostedAttack = this.powerQueued;
      const newLog = this.sim.log.slice(logStart);
      if (newLog.some((l) => l.startsWith("|move|p1a:")))
        this.attacksExecuted++;
      this.powerQueued = false;
      const executed =
        selected?.kind === "move" &&
        newLog.some(
          (l) =>
            l.startsWith("|move|p1a:") && l.split("|")[3] === selected.label,
        );
      // Only retain clean direct hits. Exclude switching, healing, residual damage, misses, and ambiguous attribution.
      const directDamage = newLog.find(
        (l) => l.startsWith("|-damage|p2a:") && !l.includes("[from]"),
      );
      const immune = newLog.some((l) => l.startsWith("|-immune|p2a:"));
      if (
        executed &&
        (directDamage || immune) &&
        enemy.active[0]?.species.name === before.target &&
        actorBefore?.species.name === before.actor &&
        !newLog.some((l) => l.startsWith("|-heal|p2a:"))
      ) {
        const amount = Math.max(
          0,
          ((before.hp - (enemy.active[0]?.hp ?? 0)) / before.maxhp) * 100,
        );
        const predicted =
          this.plan?.turn === before.turn
            ? this.plan.alternatives.find((a) => a.command === selected.command)
            : null;
        if (predicted && (enemy.active[0]?.hp ?? 0) > 0) {
          const [low, high] = predicted.damageRange;
          const inside = amount >= low && amount <= high;
          this.checked++;
          if (inside) this.withinRange++;
          this.absoluteError += Math.abs(amount - (low + high) / 2);
          this.event(
            "reflect",
            `Prediction audit: ${low}–${high}% modeled, ${amount.toFixed(1)}% observed. ${inside ? "Inside" : "Outside"} the assumed range; ${this.withinRange}/${this.checked} clean, non-KO hits covered.`,
          );
        }
        if (!this.evaluation && this.config.mode === "harness") {
          const lesson = this.store.learn(
            this.owner,
            {
              id: `${before.actor}|${before.target}|${selected.label}${boostedAttack ? "|power2" : ""}`,
              power: boostedAttack,
              matchup: `${before.actor} vs ${before.target}`,
              actor: before.actor!,
              target: before.target!,
              move: selected.label,
              lastBattle: this.id,
              updatedAt: new Date().toISOString(),
            },
            amount,
          );
          this.event(
            "reflect",
            `${selected.label} removed ${amount.toFixed(1)}% HP from ${before.target}. Saved observation ${lesson.samples}; context can affect damage.`,
          );
        } else
          this.event(
            "reflect",
            `${selected.label} removed ${amount.toFixed(1)}% HP. Memory writes disabled for this run.`,
          );
      } else
        this.event(
          "reflect",
          "Recorded battle outcome. No unambiguous damage observation to retain.",
        );
      if (this.sim.ended) {
        this.status = "finished";
        this.event(
          "system",
          this.sim.winner
            ? `${this.sim.winner} won the battle.`
            : "Battle drawn.",
        );
      } else if (
        this.sim.turn >= this.config.maxTurns ||
        this.decisions >= this.config.maxTurns * 3
      ) {
        this.sim.tie();
        this.status = "finished";
        this.event(
          "system",
          "Turn or decision budget reached. Battle recorded as a draw.",
        );
      } else if (this.status === "ready") this.status = "paused";
      this.persist();
      return this.snapshot();
    } catch (e) {
      this.event("system", e instanceof Error ? e.message : "Battle error");
      this.persist();
      throw e;
    } finally {
      this.busy = false;
    }
  }
  run() {
    if (["finished", "stopped", "error"].includes(this.status))
      throw new Error("This battle has ended");
    if (this.status === "running") return;
    this.status = "running";
    this.persist();
    this.schedule();
  }
  private schedule() {
    this.timer = setTimeout(async () => {
      if (this.status !== "running") return;
      try {
        if (!this.busy) await this.step();
      } catch {
        this.status = "error";
        this.persist();
      }
      if (this.status === "running") this.schedule();
    }, this.config.pace);
  }
  pause() {
    if (this.status === "running") {
      this.status = "paused";
      if (this.timer) clearTimeout(this.timer);
      this.persist();
    }
  }
  stop() {
    if (["finished", "stopped", "error"].includes(this.status)) return;
    this.status = "stopped";
    if (this.timer) clearTimeout(this.timer);
    this.event("system", "Battle stopped by trainer.");
    this.persist();
  }
  dispose() {
    if (this.timer) clearTimeout(this.timer);
    this.sim.destroy();
  }
}
