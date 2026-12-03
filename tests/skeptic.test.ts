import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkProposal, replayCapsule } from "../server/skeptic.js";
import type { HarnessPlan, Counterfactual } from "../shared/types.js";
import { BattleSession } from "../server/engine.js";
import { Store } from "../server/store.js";
const action = (command: string, score: number, faint: number, ko: number): Counterfactual => ({ command, label: command, kind: "move", score, damageRange: [10, 20], incomingRange: [10, 30], koProbability: ko, faintProbability: faint, evidenceSamples: 0, scenarios: 3, reason: "Test fixture" });
const plan: HarnessPlan = { version: "test", turn: 1, actor: "A", target: "B", recommended: "move 1", alternatives: [action("move 1", 50, .1, .4), action("move 2", 10, .8, .3)], assumptions: [], revealedMoves: [], hypotheses: [], toolCalls: 6, scenarios: 6, durationMs: 1, budgetMs: 240, truncated: false, informationBoundary: "public", summary: "fixture" };
test("skeptic redirects only a qualifying risk objection; preserves tradeoffs and trainer control", () => {
  const legal = ["move 1", "move 2"];
  assert.equal(checkProposal(plan, "move 2", legal).executed, "move 1");
  assert.equal(checkProposal(plan, "move 2", legal).verdict, "redirected");
  const tradeoff = structuredClone(plan);
  tradeoff.alternatives[1].koProbability = .8;
  assert.equal(checkProposal(tradeoff, "move 2", legal).verdict, "accepted");
  assert.equal(checkProposal(plan, "move 2", legal, true).verdict, "trainer");
  assert.equal(checkProposal(plan, "move 99", legal).verdict, "blocked");
  assert.equal(checkProposal({ ...plan, truncated: true }, "move 2", legal).verdict, "insufficient");
  assert.equal(checkProposal({ ...plan, alternatives: [] }, "move 2", legal).verdict, "insufficient");
});
test("real battle evidence recomputes exactly and rejects edited observations and reports", async () => {
  const dir = mkdtempSync(join(tmpdir(), "rematch-evidence-"));
  const store = new Store(dir);
  const s = new BattleSession("test", { seed: 42, team: "kanto", opponent: "tactician", mode: "baseline", maxTurns: 40, pace: 150 }, store);
  try {
    await s.step();
    const c = s.snapshot().capsule;
    assert.ok(c);
    assert.equal(replayCapsule(c).matches, true);
    assert.ok(s.snapshot().events.some(e => e.message.startsWith("Skeptic")));
    const edited = structuredClone(c);
    edited.observation.turn++;
    assert.throws(() => replayCapsule(edited), /integrity/);
    const fabricated = structuredClone(c);
    fabricated.report.alternatives[0].score += 100;
    assert.equal(replayCapsule(fabricated).matches, false);
    const wrongVersion = structuredClone(c);
    wrongVersion.gateVersion = "unknown";
    assert.throws(() => replayCapsule(wrongVersion), /version/);
  } finally { s.dispose(); store.close(); rmSync(dir, { recursive: true, force: true }); }
});
