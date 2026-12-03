import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCues } from "../src/BattleStage.js";
import { analyzeBattle } from "../src/BattleAnalytics.js";
import type { BattleSnapshot } from "../shared/types.js";
const log = [
  "|switch|p1a: Blastoise|Blastoise, L50|150/150",
  "|switch|p2a: Charizard|Charizard, L50|150/150",
  "|turn|1",
  "|move|p1a: Blastoise|Surf|p2a: Charizard",
  "|-supereffective|p2a: Charizard",
  "|-damage|p2a: Charizard|45/150",
  "|move|p2a: Charizard|Air Slash|p1a: Blastoise",
  "|-damage|p1a: Blastoise|100/150",
  "|turn|2",
];
const battle = { log, team: [], opponentTeam: [] } as unknown as BattleSnapshot;
test("playback reflects actual move order, attack types, and HP", () => {
  const cues = parseCues(log, battle);
  const moves = cues.filter((c) => c.kind === "move");
  assert.equal(moves[0].type, "Water");
  assert.equal(moves[0].side, "p1");
  assert.equal(moves[1].side, "p2");
  assert.equal(
    cues.find((c) => c.kind === "damage" && c.side === "p2")?.percent,
    30,
  );
});
test("analytics calculate cumulative damage, usage, and effectiveness from protocol", () => {
  const data = analyzeBattle(battle);
  assert.equal(data.damage.p1, 70);
  assert.equal(data.superEffective, 1);
  assert.equal(data.switches, 0);
  assert.equal(data.attacks.find((a) => a.move === "Surf")?.count, 1);
  assert.equal(data.series.at(-1)?.p2, 30);
});
