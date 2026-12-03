import { createHash } from "node:crypto";
import { planBattle, PLANNER_VERSION, type PlanningObservation } from "./planner.js";
import type { HarnessPlan, DecisionGate } from "../shared/types.js";

export const GATE_VERSION = "risk-gate-v1";
// Fixed policy, not a claim that these scenario fractions are calibrated probabilities.
export function checkProposal(plan: HarnessPlan | null, proposed: string, legal: string[], manual = false): DecisionGate {
  const base = { version: GATE_VERSION, proposed, executed: proposed };
  if (!legal.includes(proposed)) return { ...base, executed: null, verdict: "blocked", reason: "Proposal is not a current legal action." };
  if (manual) return { ...base, verdict: "trainer", reason: "Explicit trainer override; legal-action validation still applies." };
  if (!plan || plan.truncated || !plan.recommended || plan.alternatives.length !== legal.length || plan.alternatives.some(a => !Number.isFinite(a.score)) || new Set(plan.alternatives.map(a => a.command)).size !== legal.length || legal.some(command => !plan.alternatives.some(a => a.command === command)))
    return { ...base, executed: legal[0] ?? null, verdict: "insufficient", reason: "Complete tool evidence unavailable. Legal local fallback is used; no safety claim is made." };
  const candidate = plan.alternatives.find(a => a.command === proposed);
  const best = plan.alternatives.find(a => a.command === plan.recommended);
  if (!candidate || !best) return { ...base, executed: legal[0] ?? null, verdict: "insufficient", reason: "Proposal has no matching calculation." };
  const scoreGap = Math.round((best.score - candidate.score) * 10) / 10;
  const riskGap = Math.round((candidate.faintProbability - best.faintProbability) * 100) / 100;
  if (scoreGap >= 20 && riskGap >= .5 && best.koProbability >= candidate.koProbability)
    return { ...base, executed: best.command, verdict: "redirected", reason: `Reproduced modeled risk: proposal has ${Math.round(riskGap * 100)} percentage points more faint exposure, ${scoreGap} less score, and no KO advantage. Replaced with ${best.label}.`, scoreGap, riskGap };
  return { ...base, verdict: "accepted", reason: "Legal proposal; no qualifying modeled-risk objection under the fixed gate policy.", scoreGap, riskGap };
}
export interface DecisionCapsule {
  schema: "rematch-decision-v1";
  plannerVersion: string;
  gateVersion: string;
  observation: PlanningObservation;
  observationHash: string;
  report: HarnessPlan;
  gate: DecisionGate;
  manual: boolean;
}
export function observationHash(observation: PlanningObservation) {
  return createHash("sha256").update(JSON.stringify(observation)).digest("hex");
}
export function makeCapsule(observation: PlanningObservation, report: HarnessPlan, gate: DecisionGate, manual: boolean): DecisionCapsule {
  return { schema: "rematch-decision-v1", plannerVersion: PLANNER_VERSION, gateVersion: GATE_VERSION, observation: structuredClone(observation), observationHash: observationHash(observation), report: structuredClone(report), gate, manual };
}
export function replayCapsule(c: DecisionCapsule) {
  if (c.schema !== "rematch-decision-v1" || c.plannerVersion !== PLANNER_VERSION || c.gateVersion !== GATE_VERSION) throw new Error("Unsupported capsule or planner/gate version");
  if (observationHash(c.observation) !== c.observationHash) throw new Error("Observation integrity check failed");
  if (c.report.truncated || !c.report.recommended) throw new Error("Incomplete report cannot certify a decision");
  const report = planBattle(c.observation, 10000);
  const gate = checkProposal(report, c.gate.proposed, c.observation.legalActions.map(a => a.command), c.manual);
  const matches = report.version === c.report.version && report.recommended === c.report.recommended && JSON.stringify(report.alternatives) === JSON.stringify(c.report.alternatives) && JSON.stringify(gate) === JSON.stringify(c.gate);
  return { matches, observationHash: c.observationHash, gate, scenarios: report.scenarios, scope: "Reproduces calculations and gate under recorded assumptions; does not prove the actual outcome or authenticity of an unsigned capsule." };
}
