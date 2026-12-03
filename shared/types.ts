export type Mode = "harness" | "baseline";
export type Opponent = "tactician" | "aggressor" | "wildcard";
export type Page =
  | "arena"
  | "memory"
  | "history"
  | "evaluation"
  | "settings"
  | "pokedex"
  | "harness"
  | "devices"
  | "attacks"
  | "balls";
export interface PokemonView {
  name: string;
  species: string;
  num: number;
  types: string[];
  hp: number;
  maxhp: number;
  percent: number;
  status: string;
  boosts?: Record<string, number>;
  active: boolean;
  fainted: boolean;
}
export interface LegalAction {
  command: string;
  label: string;
  kind: "move" | "switch";
  type: string;
  power: number;
  pp?: number;
  score: number;
  effectiveness: number;
}
export interface TraceEvent {
  id: number;
  turn: number;
  phase:
    | "observe"
    | "retrieve"
    | "decide"
    | "validate"
    | "act"
    | "reflect"
    | "system";
  message: string;
  at: string;
}
export interface Lesson {
  power?: boolean;
  id: string;
  matchup: string;
  actor: string;
  target: string;
  move: string;
  damage: number;
  samples: number;
  lastBattle: string;
  updatedAt: string;
}
export interface BattleConfig {
  opponent: Opponent;
  mode: Mode;
  seed: number;
  maxTurns: number;
  pace: number;
  team: "kanto" | "electric";
  roster?: number[];
  planning?: boolean;
  opponentRoster?: number[];
  arcade?: boolean;
  control?: "trainer" | "agent";
}
export interface BattleSnapshot {
  id: string;
  config: BattleConfig;
  status: "ready" | "running" | "paused" | "finished" | "stopped" | "error";
  turn: number;
  winner: string | null;
  result: "win" | "loss" | "draw" | null;
  team: PokemonView[];
  opponentTeam: PokemonView[];
  actions: LegalAction[];
  events: TraceEvent[];
  log: string[];
  lastAction: string | null;
  memoriesUsed: number;
  decisions: number;
  fallbacks: number;
  createdAt: string;
  updatedAt: string;
  provider: "local" | "endpoint";
  plan?: HarnessPlan | null;
  gate?: DecisionGate | null;
  capsule?: import("../server/skeptic.js").DecisionCapsule | null;
  attacksExecuted?: number;
  powerReady?: boolean;
  calibration?: {
    checked: number;
    withinRange: number;
    meanAbsoluteError: number | null;
  };
}
export interface BattleRecord {
  id: string;
  config: BattleConfig;
  status: BattleSnapshot["status"];
  turn: number;
  result: BattleSnapshot["result"];
  createdAt: string;
  updatedAt: string;
  decisions: number;
  memoriesUsed: number;
}
export interface Stats {
  battles: number;
  completed: number;
  wins: number;
  winRate: number | null;
  lessons: number;
  decisions: number;
}
export interface Settings {
  memoryEnabled: boolean;
  pace: number;
  maxTurns: number;
}
export interface EvaluationRow {
  seed: number;
  baseline: { result: string; turns: number; decisions: number };
  harness: { result: string; turns: number; decisions: number };
}
export interface Evaluation {
  id: string;
  status: "running" | "complete" | "error";
  opponent: Opponent;
  count: number;
  rows: EvaluationRow[];
  createdAt: string;
  error?: string;
  memorySamples: number;
  comparison?: "memory" | "planner";
  plannerVersion?: string;
}
export interface Bootstrap {
  stats: Stats;
  battles: BattleRecord[];
  lessons: Lesson[];
  settings: Settings;
  active: BattleSnapshot | null;
  evaluation: Evaluation | null;
  provider: "local" | "endpoint";
}

export interface DexEntry {
  num: number;
  name: string;
  types: string[];
  stats: Record<string, number>;
  height: number;
  weight: number;
  abilities: string[];
  battleReady: boolean;
  moves: string[];
}
export interface PokemonAnalytics {
  battles: number;
  wins: number;
  fainted: number;
  moveUses: number;
  observations: number;
  averageDamage: number | null;
}

export interface Counterfactual {
  command: string;
  label: string;
  kind: "move" | "switch";
  score: number;
  damageRange: [number, number];
  incomingRange: [number, number];
  koProbability: number;
  faintProbability: number;
  evidenceSamples: number;
  scenarios: number;
  reason: string;
}
export interface HarnessPlan {
  version: string;
  turn: number;
  actor: string;
  target: string;
  recommended: string | null;
  alternatives: Counterfactual[];
  assumptions: string[];
  revealedMoves: string[];
  hypotheses: string[];
  toolCalls: number;
  scenarios: number;
  durationMs: number;
  budgetMs: number;
  truncated: boolean;
  informationBoundary: string;
  summary: string;
}

export interface DecisionGate {
  version: string;
  proposed: string;
  executed: string | null;
  verdict: "accepted" | "redirected" | "insufficient" | "trainer" | "blocked";
  reason: string;
  scoreGap?: number;
  riskGap?: number;
}
