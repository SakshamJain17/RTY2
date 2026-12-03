import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BattleSession } from "../server/engine.js";
import { Store } from "../server/store.js";
import type { BattleConfig } from "../shared/types.js";
const directory = "public/benchmarks";
const protocolFile = `${directory}/protocol.json`;
const sources = ["server/planner.ts", "server/policy.ts", "server/skeptic.ts", "server/engine.ts", "server/teams.ts", "server/catalog.ts", "shared/types.ts", "package-lock.json", "scripts/benchmark.ts"];
const hash = (s: string | Buffer) => createHash("sha256").update(s).digest("hex");
const fingerprints = () => Object.fromEntries(sources.map(p => [p, hash(readFileSync(p))]));
const mode = process.argv[2];
if (mode === "freeze") {
  mkdirSync(directory, { recursive: true });
  writeFileSync(protocolFile, JSON.stringify({ schema: "rematch-local-benchmark-v1", createdAt: new Date().toISOString(), sources: fingerprints(), seeds: [1729, 2741, 3907], teams: ["kanto", "electric"], opponents: ["tactician", "aggressor", "wildcard"], maxTurns: 80, comparison: "Local heuristic versus local damage planner; memory off, standard power, identical initial battle seeds and teams", successThresholdPercentagePoints: 5, reporting: "All pairs, per-matchup outcomes and wall time. No held-out or statistical-significance claim: seeds within a matchup are not independent task families." }, null, 2), { flag: "wx" });
  console.log(`Locked ${protocolFile}. Run npm run benchmark -- run without editing sources.`);
} else if (mode === "run") {
  const protocolText = readFileSync(protocolFile, "utf8");
  const protocol = JSON.parse(protocolText);
  if (JSON.stringify(protocol.sources) !== JSON.stringify(fingerprints())) throw new Error("Source hashes changed after protocol freeze. Preserve the old run and create a new protocol before comparing changed code.");
  const dir = mkdtempSync(join(tmpdir(), "rematch-benchmark-"));
  const store = new Store(dir);
  const rows = [];
  try {
    for (const team of protocol.teams) for (const opponent of protocol.opponents) for (const seed of protocol.seeds) {
      const run = async (planning: boolean) => {
        const config: BattleConfig = { team, opponent, seed, maxTurns: protocol.maxTurns, pace: 150, mode: "baseline", planning, arcade: false };
        const session = new BattleSession("benchmark", config, store, { evaluation: true, memories: [] });
        const start = performance.now();
        try {
          for (let n = 0; n < 250 && session.status !== "finished"; n++) await session.step();
          const out = session.snapshot();
          if (out.status !== "finished") throw new Error("Benchmark did not finish");
          return { result: out.result, turns: out.turn, decisions: out.decisions, elapsedMs: Math.round(performance.now() - start), fallbacks: out.fallbacks };
        } finally { session.dispose(); }
      };
      rows.push({ team, opponent, seed, baseline: await run(false), harness: await run(true) });
    }
    const baselineWins = rows.filter(r => r.baseline.result === "win").length;
    const harnessWins = rows.filter(r => r.harness.result === "win").length;
    const delta = (harnessWins - baselineWins) / rows.length * 100;
    const report = { schema: protocol.schema, completedAt: new Date().toISOString(), protocolHash: hash(protocolText), pairs: rows.length, baselineWins, harnessWins, winRateDifferencePercentagePoints: delta, meetsDeclaredThreshold: delta >= protocol.successThresholdPercentagePoints, limitations: protocol.reporting, scope: protocol.comparison, rows };
    writeFileSync(`${directory}/results.json`, JSON.stringify(report, null, 2), { flag: "wx" });
    console.log(JSON.stringify({ pairs: rows.length, baselineWins, harnessWins, delta, meetsDeclaredThreshold: report.meetsDeclaredThreshold }, null, 2));
  } finally { store.close(); rmSync(dir, { recursive: true, force: true }); }
} else throw new Error("Usage: npm run benchmark -- freeze | run");
