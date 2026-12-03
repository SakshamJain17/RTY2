import { test } from "node:test";
import assert from "node:assert/strict";
import { planBattle, type PlanningObservation } from "../server/planner.js";
const observation: PlanningObservation = {
  turn: 1,
  own: [
    {
      name: "Pikachu",
      species: "Pikachu",
      num: 25,
      types: ["Electric"],
      hp: 111,
      maxhp: 111,
      percent: 100,
      status: "",
      active: true,
      fainted: false,
      level: 50,
      ability: "Static",
      item: "Light Ball",
      nature: "Timid",
      evs: { spa: 252, spe: 252, hp: 4 },
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      moves: ["Thunderbolt", "Surf"],
    },
  ],
  opponent: [
    {
      name: "Gyarados",
      species: "Gyarados",
      num: 130,
      types: ["Water", "Flying"],
      hp: 100,
      maxhp: 100,
      percent: 100,
      status: "",
      active: true,
      fainted: false,
    },
  ],
  publicLog: ["|move|p2a: Gyarados|Waterfall|p1a: Pikachu"],
  legalActions: [
    {
      command: "move 1",
      label: "Thunderbolt",
      kind: "move",
      type: "Electric",
      power: 90,
      pp: 24,
      score: 0,
      effectiveness: 4,
    },
    {
      command: "move 2",
      label: "Surf",
      kind: "move",
      type: "Water",
      power: 90,
      pp: 24,
      score: 0,
      effectiveness: 0.5,
    },
  ],
  memories: [],
};
test("risk planner uses real damage calculations, public reveals, and legal recommendations", () => {
  const p = planBattle(observation, 2000);
  assert.equal(p.truncated, false);
  assert.equal(p.recommended, "move 1");
  assert.ok(p.toolCalls > 0);
  assert.ok(p.scenarios > 0);
  assert.deepEqual(p.revealedMoves, ["Waterfall"]);
  assert.equal(p.alternatives.length, 2);
  assert.ok(
    p.alternatives[0].damageRange[0] > p.alternatives[1].damageRange[1],
  );
  for (const a of p.alternatives) {
    assert.ok(Number.isFinite(a.score));
    assert.ok(a.damageRange[0] <= a.damageRange[1]);
    assert.ok(a.koProbability >= 0 && a.koProbability <= 1);
    assert.ok(a.faintProbability >= 0 && a.faintProbability <= 1);
  }
});
test("hidden opponent details cannot influence a pure public-observation plan", () => {
  const changed = structuredClone(observation);
  Object.assign(changed.opponent[0], {
    hiddenMoves: ["Secret Move"],
    hiddenItem: "Choice Scarf",
    hiddenEVs: { spe: 252 },
  });
  const a = planBattle(observation, 2000),
    b = planBattle(changed, 2000);
  assert.equal(a.recommended, b.recommended);
  assert.deepEqual(a.alternatives, b.alternatives);
  assert.ok(!JSON.stringify(b).includes("Secret Move"));
  assert.deepEqual(observation.opponent[0].types, ["Water", "Flying"]);
});
test("exhausted planning budget returns no biased partial recommendation", () => {
  const p = planBattle(observation, -1);
  assert.equal(p.truncated, true);
  assert.equal(p.recommended, null);
});
