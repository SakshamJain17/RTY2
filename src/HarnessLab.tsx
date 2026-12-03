import benchmark from "../public/benchmarks/results.json";
import {
  Brain,
  FlaskConical,
  ShieldCheck,
  Timer,
  GitBranch,
  Target,
  Play,
  LoaderCircle,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import type { BattleSnapshot } from "../shared/types";
export default function HarnessLab({
  battle,
  busy,
  analyze,
  onBattle,
}: {
  battle: BattleSnapshot | null;
  busy: boolean;
  analyze: () => void;
  onBattle: () => void;
}) {
  const plan = battle?.plan;
  const gate = battle?.gate;
  function downloadEvidence() {
    if (!battle?.capsule) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(battle.capsule, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `rematch-turn-${battle.capsule.report.turn}-evidence.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const active =
    battle && !["finished", "stopped", "error"].includes(battle.status);
  return (
    <>
      <section className="page-heading">
        <div>
          <span className="eyebrow">THE ENGINE BEHIND THE REMATCH</span>
          <h1>A harness you can inspect.</h1>
          <p>
            Public observations in. Tool-grounded decisions out. Every
            assumption stays visible.
          </p>
        </div>
        <button
          className="primary-button"
          disabled={busy || battle?.status === "running"}
          onClick={active ? analyze : onBattle}
        >
          {busy ? (
            <LoaderCircle size={17} className="spin" />
          ) : (
            <Brain size={17} />
          )}{" "}
          {active ? "Analyze position" : "Start a battle"}
        </button>
      </section>
      <div className="harness-architecture">
        <div>
          <Target size={22} />
          <strong>OBSERVE</strong>
          <span>Known team + public state</span>
        </div>
        <ArrowRight size={16} />
        <div>
          <FlaskConical size={22} />
          <strong>CALCULATE</strong>
          <span>Gen 9 damage ranges</span>
        </div>
        <ArrowRight size={16} />
        <div>
          <GitBranch size={22} />
          <strong>COMPARE</strong>
          <span>Opponent hypotheses</span>
        </div>
        <ArrowRight size={16} />
        <div>
          <ShieldCheck size={22} />
          <strong>CHALLENGE + GATE</strong>
          <span>Reproducible risk objections</span>
        </div>
      </div>
      <div className="harness-usp">
        <div>
          <span className="eyebrow">OUR CORE IDEA</span>
          <h2>
            Don’t just pick a move.
            <br />
            Make decisions answer to evidence.
          </h2>
          <p>
            The harness supplies the model with damage estimates, rival
            responses, retrieved observations, and explicit constraints. A
            bounded local planner also works without an external model.
          </p>
        </div>
        <div className="harness-boundary">
          <ShieldCheck size={23} />
          <h3>Information boundary</h3>
          <p>
            {plan?.informationBoundary ??
              "The planner never receives the opponent’s hidden move slots, EVs, held item, or unrevealed ability."}
          </p>
          <span>Pure observation → plan function</span>
        </div>
      </div>
      <section className="harness-research-note">
        <ShieldCheck size={23} />
        <div>
          <h3>Evidence before execution</h3>
          <p>The skeptic checks legal proposals against a fixed rule: redirect only when a complete report identifies an alternative with at least 50 percentage points less modeled faint exposure, 20 more risk-score points, and no lower modeled KO rate. These are policy thresholds, not measured safety guarantees. Trainer overrides remain explicit.</p>
          <p>Incomplete evidence triggers a legal fallback without a verification claim. Every planned decision retains a replayable capsule of the observation, assumptions, calculations, and gate verdict.</p>
        </div>
      </section>
      {gate && (
        <section className="plan-recommendation" aria-label="Skeptic decision gate">
          <span className="plan-status">SKEPTIC · {gate.verdict.toUpperCase()}</span>
          <h2>{gate.proposed} → {gate.executed ?? "blocked"}</h2>
          <p>{gate.reason}</p>
          <p className="muted">{gate.version} · Last executed decision, turn {battle?.capsule?.report.turn}. Calculated risk is conditional on the recorded hypotheses.</p>
          <button className="secondary-button" onClick={downloadEvidence}>Download decision evidence</button>
          <p className="muted">Replay locally: <code>npm run replay -- decision.json</code>. Recomputes the scenario matrix and gate; detects changed observations. Unsigned evidence is not an authenticity certificate.</p>
        </section>
      )}
      <section className="harness-research-note">
        <FlaskConical size={23} />
        <div>
          <h3>Locked benchmark · {benchmark.pairs} paired battles</h3>
          <p>Heuristic: {benchmark.baselineWins}/{benchmark.pairs} wins. Tool planner: {benchmark.harnessWins}/{benchmark.pairs} wins. Difference: {benchmark.winRateDifferencePercentagePoints} percentage points. {benchmark.meetsDeclaredThreshold ? "Declared improvement threshold met." : "Declared improvement threshold not met; no win-rate improvement demonstrated."}</p>
          <p>Standard power, memory off, identical initial seeds and teams across two squads and three opponent policies. Local planners only; this does not measure an LLM or isolate the skeptic gate. Timing and every pair are included.</p>
          <a href="/benchmarks/protocol.json" download className="text-button">Locked protocol + source hashes</a>{" · "}
          <a href="/benchmarks/results.json" download className="text-button">Download every result</a>
        </div>
      </section>
      {plan ? (
        <>
          <div className="planning-metrics">
            <div>
              <FlaskConical size={18} />
              <strong>{plan.toolCalls}</strong>
              <span>Damage calculations</span>
            </div>
            <div>
              <GitBranch size={18} />
              <strong>{plan.scenarios}</strong>
              <span>Counterfactual responses</span>
            </div>
            <div>
              <Timer size={18} />
              <strong>
                {plan.durationMs}
                <small> ms</small>
              </strong>
              <span>{plan.budgetMs} ms planning budget</span>
            </div>
            <div>
              <Brain size={18} />
              <strong>T{plan.turn}</strong>
              <span>
                {plan.actor} vs {plan.target}
              </span>
            </div>
          </div>
          <section className="plan-recommendation">
            <span className="plan-status">
              {plan.truncated
                ? "FALLBACK REQUIRED"
                : "TOOL-GROUNDED RECOMMENDATION"}
            </span>
            <h2>
              {plan.alternatives.find((a) => a.command === plan.recommended)
                ?.label ?? "Validated local fallback"}
            </h2>
            <p>{plan.summary}</p>
            <span className="muted">
              {plan.version} · This report describes turn {plan.turn}; analyze
              again when the position changes.
            </span>
          </section>
          <section className="counterfactual-panel">
            <div className="section-header">
              <h2>What if we chose something else?</h2>
              <span className="tiny muted">
                ESTIMATES UNDER STATED ASSUMPTIONS
              </span>
            </div>
            <div className="counterfactual-table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Legal action</th>
                    <th>Damage range</th>
                    <th>Incoming range</th>
                    <th>Modeled KO</th>
                    <th>Faint risk</th>
                    <th>Risk score</th>
                  </tr>
                </thead>
                <tbody>
                  {plan.alternatives.map((a) => (
                    <tr
                      key={a.command}
                      className={
                        a.command === plan.recommended ? "recommended" : ""
                      }
                    >
                      <td>
                        <strong>{a.label}</strong>
                        <span>
                          {a.kind === "switch"
                            ? "Next attack after switching"
                            : a.command}
                          {a.command === plan.recommended ? " · SELECTED" : ""}
                        </span>
                      </td>
                      <td>
                        {a.damageRange[0]}–{a.damageRange[1]}%
                      </td>
                      <td>
                        {a.incomingRange[0]}–{a.incomingRange[1]}%
                      </td>
                      <td>{Math.round(a.koProbability * 100)}%</td>
                      <td>{Math.round(a.faintProbability * 100)}%</td>
                      <td>{a.score}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <div className="plan-evidence-grid">
            <section>
              <h3>Opponent hypotheses</h3>
              {plan.hypotheses.map((h) => (
                <p key={h}>
                  <GitBranch size={14} />
                  {h}
                </p>
              ))}
              <h3>Actually revealed moves</h3>
              <div className="revealed-moves">
                {plan.revealedMoves.length ? (
                  plan.revealedMoves.map((m) => <span key={m}>{m}</span>)
                ) : (
                  <span>No move revealed yet</span>
                )}
              </div>
            </section>
            <section>
              <h3>Assumptions, not hidden knowledge</h3>
              {plan.assumptions.map((a) => (
                <p key={a}>
                  <ShieldCheck size={15} />
                  {a}
                </p>
              ))}
            </section>
          </div>
        </>
      ) : (
        <div className="harness-no-plan">
          <Brain size={38} />
          <h2>Give the harness a position.</h2>
          <p>
            Start a battle, then analyze the current position. Automated turns
            also retain their planning report here.
          </p>
          <button
            className="primary-button"
            disabled={busy}
            onClick={active ? analyze : onBattle}
          >
            {active ? "Analyze current position" : "Create a battle"}
          </button>
        </div>
      )}
      {battle?.calibration && battle.calibration.checked > 0 && (
        <div className="harness-calibration">
          <ShieldCheck size={21} />
          <div>
            <strong>
              Reality check: {battle.calibration.withinRange}/
              {battle.calibration.checked} clean hits inside the estimated range
            </strong>
            <p>
              Mean absolute midpoint error:{" "}
              {battle.calibration.meanAbsoluteError}% HP. KO hits are excluded
              because observed damage is censored by remaining HP. This is a
              diagnostic, not a calibrated guarantee.
            </p>
          </div>
        </div>
      )}
      <div className="harness-research-note">
        <CheckCircle2 size={19} />
        <p>
          Damage estimates are grounded in the Smogon calculator. Modeled KO and
          faint rates are scenario averages, not calibrated probabilities of
          real outcomes. The evaluation lab can isolate planning from memory.
        </p>
      </div>
    </>
  );
}
