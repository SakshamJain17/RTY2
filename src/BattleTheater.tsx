import {
  Maximize,
  Minimize,
  X,
  Play,
  Pause,
  Brain,
  ShieldCheck,
  RotateCcw,
  ChevronRight,
} from "lucide-react";
import type { BattleSnapshot, PokemonView } from "../shared/types";
import { AttackEffects, type AnimationCue } from "./BattleStage";
import { BallIcon, ballCatalog } from "./PokeBalls";
interface Props {
  battle: BattleSnapshot;
  own: PokemonView;
  foe: PokemonView;
  cue: AnimationCue | null;
  animating: boolean;
  busy: boolean;
  exit: () => void;
  act: (action: string, command?: string) => void;
  inspect: () => void;
}
function HealthCard({ p, side }: { p: PokemonView; side: string }) {
  return (
    <div className={`health-card ${side}`}>
      <div className="health-heading">
        <strong>{p.species}</strong>
        <span>Lv. 50</span>
      </div>
      <div className="health-types">
        {p.types.map((t) => (
          <span key={t} className={`type type-${t.toLowerCase()}`}>
            {t}
          </span>
        ))}
        {p.status && (
          <span className="status-pill">{p.status.toUpperCase()}</span>
        )}
      </div>
      <div className="health-track">
        <div
          className={p.percent < 25 ? "low" : p.percent < 50 ? "mid" : ""}
          style={{ width: `${p.percent}%` }}
        />
      </div>
      <div className="health-caption">
        <span>{side === "your-health" ? "YOUR SQUAD" : "OPPONENT"}</span>
        <span>{p.percent}% HP</span>
      </div>
    </div>
  );
}
export default function BattleTheater({
  battle: b,
  own,
  foe,
  cue,
  animating,
  busy,
  exit,
  act,
  inspect,
}: Props) {
  const ended = ["finished", "stopped", "error"].includes(b.status);
  const moves = b.actions.filter((a) => a.kind === "move").slice(0, 3);
  const switches = b.actions.filter((a) => a.kind === "switch");
  const queued = (b.attacksExecuted ?? 0) % 3;
  return (
    <section
      className="battle-theater"
      role="dialog"
      aria-modal="true"
      aria-label="Full-screen Pokémon battle"
    >
      <header className="theater-header">
        <div>
          <img src="/pokemon-logo.svg" alt="Pokémon" />
          <span>
            REMATCH GYM{" "}
            <strong>
              {b.config.arcade
                ? "ARCADE · EVERY THIRD ATTACK HAS 2× BASE POWER"
                : "GEN 9 CUSTOM SINGLES"}
            </strong>
          </span>
        </div>
        <div className="theater-top-right">
          <span>
            TURN {b.turn} · {b.status.toUpperCase()}
          </span>
          <button className="theater-exit" onClick={exit}>
            <Minimize size={17} /> Exit full screen <kbd>ESC</kbd>
          </button>
        </div>
      </header>
      <div className="theater-content">
        <div className="theater-main">
          <div
            className={`battle-field theater-field ${cue ? `cue-${cue.kind} cue-side-${cue.side}` : ""}`}
          >
            <div className="field-location">
              REMATCH STADIUM{" "}
              <span>OPPONENT: {b.config.opponent.toUpperCase()}</span>
            </div>
            <HealthCard p={foe} side="opponent-health" />
            <div
              className={`pokemon-platform opponent-platform ${foe.fainted ? "fainted" : ""}`}
            >
              <img
                className="battle-pokemon opponent-pokemon"
                src={`/sprites/${foe.num}.gif`}
                alt={foe.species}
              />
              <div className="platform-disc" />
            </div>
            <div className="versus-mark">VS</div>
            <div
              className={`pokemon-platform your-platform ${own.fainted ? "fainted" : ""}`}
            >
              <img
                className="battle-pokemon your-pokemon"
                src={`/sprites/back/${own.num}.gif`}
                alt={own.species}
              />
              <div className="platform-disc" />
            </div>
            <HealthCard p={own} side="your-health" />
            <AttackEffects cue={cue} />
            {!cue && !ended && (
              <div className="battle-dialogue">
                <span className="dialogue-cursor">▶</span>
                {b.status === "running"
                  ? "The harness is comparing its next move…"
                  : own.fainted
                    ? "Choose a replacement Pokémon."
                    : "Choose your attack. The opponent responds automatically."}
              </div>
            )}
            {ended && !animating && (
              <div className="battle-result">
                <span className="result-icon">
                  {b.result === "win" ? "★" : "◉"}
                </span>
                <h2>
                  {b.result === "win"
                    ? "Victory, Trainer!"
                    : b.result === "loss"
                      ? "A lesson for the rematch."
                      : b.result === "draw"
                        ? "A worthy match."
                        : "Battle stopped."}
                </h2>
                <p>
                  {b.decisions} decisions · {b.memoriesUsed} retrieved
                  observations
                </p>
                <button className="primary-button" onClick={exit}>
                  Review battle analytics <ChevronRight size={17} />
                </button>
              </div>
            )}
          </div>
          <div className="theater-move-console">
            <div className="theater-console-heading">
              <span>CHOOSE YOUR ATTACK</span>
              {b.config.arcade && (
                <div className={`power-meter ${b.powerReady ? "ready" : ""}`}>
                  {[0, 1, 2].map((i) => (
                    <span key={i} className={i <= queued ? "charged" : ""}>
                      ◉
                    </span>
                  ))}
                  <strong>
                    {b.powerReady
                      ? "POWER ATTACK READY · ×2"
                      : `${3 - queued} ATTACK${3 - queued === 1 ? "" : "S"} UNTIL POWER`}
                  </strong>
                </div>
              )}
            </div>
            <div className="theater-move-grid">
              {moves.map((a) => (
                <button
                  key={a.command}
                  className={`theater-move ${b.powerReady ? "power-ready" : ""}`}
                  disabled={
                    ended || busy || animating || b.status === "running"
                  }
                  onClick={() => act("step", a.command)}
                >
                  <span className={`type type-${a.type.toLowerCase()}`}>
                    {a.type}
                  </span>
                  <strong>{a.label}</strong>
                  <div>
                    <span>
                      {a.power * (b.powerReady ? 2 : 1)} BASE POWER ·{" "}
                      {a.pp ?? "—"} PP
                    </span>
                    <span>
                      {b.powerReady ? "POWER ×2" : `${a.effectiveness}× TYPE`}
                    </span>
                  </div>
                </button>
              ))}
              {!moves.length && !ended && (
                <div className="theater-switch-prompt">
                  Select a replacement from your squad below.
                </div>
              )}
            </div>
            <div className="theater-switches">
              <span>SWITCH</span>
              {switches.map((a) => {
                const p = b.team[Number(a.command.split(" ")[1]) - 1];
                return (
                  <button
                    key={a.command}
                    disabled={
                      ended || busy || animating || b.status === "running"
                    }
                    onClick={() => act("step", a.command)}
                  >
                    <img src={`/sprites/${p.num}.gif`} alt="" />
                    <strong>{p.species}</strong>
                    <span>{p.percent}%</span>
                  </button>
                );
              })}
              <button
                className="theater-auto"
                disabled={ended || busy}
                onClick={() => act(b.status === "running" ? "pause" : "run")}
              >
                {b.status === "running" ? (
                  <Pause size={15} />
                ) : (
                  <Play size={15} />
                )}{" "}
                {b.status === "running" ? "Pause auto" : "Auto battle"}
              </button>
            </div>
          </div>
        </div>
        <aside className="theater-harness">
          <span className="eyebrow">WHAT THE HARNESS IS DOING</span>
          <h2>
            <Brain size={21} /> Test. Act. Remember.
          </h2>
          <div className="theater-harness-loop">
            {(
              [
                "observe",
                "retrieve",
                "decide",
                "validate",
                "act",
                "reflect",
              ] as const
            ).map((phase) => {
              const e = b.events.filter((e) => e.phase === phase).at(-1);
              return (
                <div key={phase}>
                  <span>{phase.toUpperCase()}</span>
                  <p>{e?.message ?? "Waiting for a decision…"}</p>
                </div>
              );
            })}
          </div>
          {b.plan && (
            <div className="theater-plan-meter">
              <strong>{b.plan.scenarios}</strong>
              <span>MODELED RESPONSES</span>
              <p>
                {b.plan.toolCalls} damage calculations · {b.plan.durationMs} ms
              </p>
            </div>
          )}
          <button className="secondary-button" onClick={inspect}>
            <ShieldCheck size={16} /> Inspect counterfactuals
          </button>
          <p className="theater-exit-note">
            Exiting this view does not stop an automated battle. Manual mode
            waits for your next choice in the arena.
          </p>
        </aside>
      </div>
    </section>
  );
}
