import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BattleSession } from "../server/engine.js";
import { Store } from "../server/store.js";
import { catalog, readyIds } from "../server/catalog.js";
import { multiplier } from "../server/policy.js";
import type { BattleConfig } from "../shared/types.js";
const config: BattleConfig = {
  opponent: "tactician",
  mode: "harness",
  seed: 42,
  maxTurns: 80,
  pace: 150,
  team: "kanto",
};
async function complete(s: BattleSession) {
  let n = 0;
  while (s.status !== "finished" && n++ < 250) await s.step();
  assert.equal(s.status, "finished");
  return s.snapshot();
}
function setup() {
  const dir = mkdtempSync(join(tmpdir(), "rematch-test-"));
  const store = new Store(dir);
  return {
    store,
    clean: () => {
      store.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
test("full battle resolves, legal actions remain valid, evidence and archive persist", async () => {
  const { store, clean } = setup();
  const s = new BattleSession("trainer", config, store);
  try {
    assert.equal(s.snapshot().team.length, 3);
    const result = await complete(s);
    assert.ok(["win", "loss", "draw"].includes(result.result!));
    assert.ok(result.decisions > 0);
    assert.ok(result.log.some((l) => l.startsWith("|move|")));
    assert.ok(result.log.some((l) => l.startsWith("|faint|")));
    assert.ok(store.lessons("trainer").length > 0);
    assert.equal(store.battle("trainer", s.id)?.result, result.result);
    assert.equal(store.battle("other", s.id), null);
    assert.equal(store.lessons("other").length, 0);
    assert.ok(!result.log.some((l) => l.startsWith("|split|")));
    console.log(
      "full battle:",
      result.result,
      result.turn,
      "turns,",
      store.lessons("trainer").length,
      "lessons",
    );
  } finally {
    s.dispose();
    clean();
  }
});
test("empty-memory ablation produces identical seeded battle actions and results", async () => {
  const { store, clean } = setup();
  const a = new BattleSession("a", { ...config, mode: "baseline" }, store, {
    evaluation: true,
    memories: [],
  });
  const b = new BattleSession("a", config, store, {
    evaluation: true,
    memories: [],
  });
  try {
    const x = await complete(a),
      y = await complete(b);
    assert.equal(x.result, y.result);
    assert.equal(x.turn, y.turn);
    const moves = (log: string[]) =>
      log.filter((l) => /^\|(move|switch|faint|-damage)/.test(l));
    assert.deepEqual(moves(x.log), moves(y.log));
    assert.equal(store.lessons("a").length, 0);
  } finally {
    a.dispose();
    b.dispose();
    clean();
  }
});
test("rejects illegal actions without executing a turn", async () => {
  const { store, clean } = setup();
  const s = new BattleSession("a", config, store);
  try {
    const before = s.snapshot();
    await assert.rejects(s.step("move 99"), /not currently legal/);
    assert.equal(s.snapshot().turn, before.turn);
    assert.equal(s.decisions, 0);
    await s.step();
    assert.ok(s.decisions > 0);
  } finally {
    s.dispose();
    clean();
  }
});
test("all battle-ready custom builds complete against multiple opponent policies", async () => {
  const { store, clean } = setup();
  try {
    assert.equal(catalog.length, 151);
    for (let i = 0; i < readyIds.length; i += 3) {
      const roster = [
        readyIds[i],
        readyIds[(i + 1) % readyIds.length],
        readyIds[(i + 2) % readyIds.length],
      ];
      const s = new BattleSession(
        "a",
        {
          ...config,
          roster,
          opponent: (["aggressor", "wildcard", "tactician"] as const)[i % 3],
          seed: 100 + i,
        },
        store,
        { evaluation: true, memories: [] },
      );
      try {
        await complete(s);
      } finally {
        s.dispose();
      }
    }
  } finally {
    clean();
  }
});
test("memory affects retrieval without leaking hidden opponent moves", async () => {
  const { store, clean } = setup();
  const s = new BattleSession("a", config, store);
  try {
    await complete(s);
    const next = new BattleSession("a", config, store);
    try {
      await complete(next);
      assert.ok(next.memoriesUsed > 0);
      const out = next.snapshot();
      assert.ok(!("moves" in out.opponentTeam[0]));
      assert.equal(out.opponentTeam[0].maxhp, 100);
    } finally {
      next.dispose();
    }
  } finally {
    s.dispose();
    clean();
  }
});
test("type immunity and effectiveness use the simulator rules", () => {
  assert.equal(multiplier("Electric", ["Ground"]), 0);
  assert.equal(multiplier("Electric", ["Water", "Flying"]), 4);
  assert.equal(multiplier("Water", ["Fire"]), 2);
});
test("arcade supports selected opponent rosters, three moves, and real double base power", async () => {
  const { store, clean } = setup();
  const base = {
    ...config,
    roster: [6, 3, 9],
    opponentRoster: [6, 130, 26],
    arcade: true,
    planning: false,
    mode: "baseline" as const,
    opponent: "aggressor" as const,
  };
  const normal = new BattleSession("a", base, store, { evaluation: true });
  const powered = new BattleSession("b", base, store, { evaluation: true });
  try {
    assert.equal(
      normal.snapshot().actions.filter((a) => a.kind === "move").length,
      3,
    );
    assert.deepEqual(
      normal.snapshot().opponentTeam.map((p) => p.num),
      [6, 130, 26],
    );
    powered.attacksExecuted = 2;
    assert.equal(powered.snapshot().powerReady, true);
    const a = await normal.step("move 2"),
      b = await powered.step("move 2");
    const damage = (s: typeof a) => {
      const line = s.log.find(
        (l) => l.startsWith("|-damage|p2a:") && !l.includes("[from]"),
      )!;
      const [hp, max] = line.split("|")[3].split("/").map(Number);
      return max - hp;
    };
    assert.equal(damage(b), damage(a) * 2);
    assert.equal(b.attacksExecuted, 3);
    assert.equal(b.powerReady, false);
    assert.ok(b.log.some((l) => l.includes("REMATCH POWER:")));
    await assert.rejects(normal.step("move 4"), /not currently legal/);
  } finally {
    normal.dispose();
    powered.dispose();
    clean();
  }
});
