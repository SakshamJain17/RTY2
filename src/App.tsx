import { staticPreview } from "./api";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Swords,
  Brain,
  History,
  FlaskConical,
  Settings as SettingsIcon,
  BookOpen,
  Play,
  Pause,
  SkipForward,
  Square,
  RotateCcw,
  Download,
  Plus,
  Search,
  Trash2,
  Check,
  ChevronRight,
  Activity,
  ShieldCheck,
  Zap,
  Target,
  ArrowUpRight,
  X,
  Menu,
  ExternalLink,
  LoaderCircle,
  Volume2,
  ChevronDown,
  Maximize,
} from "lucide-react";
import type {
  Page,
  Bootstrap,
  BattleSnapshot,
  BattleConfig,
  Lesson,
  Evaluation,
  DexEntry,
  PokemonAnalytics,
  PokemonView,
  Settings,
  Opponent,
} from "../shared/types";
import { api, post } from "./api";
import GymIntro from "./GymIntro";
import PokeDevice, { DeviceLab } from "./PokeDevice";
import HarnessLab from "./HarnessLab";
import AttackStudio from "./AttackStudio";
import PokeBalls from "./PokeBalls";
import BattleTheater from "./BattleTheater";
import { useBattleAnimation, AttackEffects } from "./BattleStage";
import BattleAnalytics from "./BattleAnalytics";
const nav = [
  { id: "arena", label: "Battle arena", icon: Swords },
  { id: "harness", label: "Harness agent", icon: Brain },
  { id: "pokedex", label: "Pokédex", icon: BookOpen },
  { id: "devices", label: "Pocket devices", icon: Zap },
  { id: "balls", label: "Poké Balls", icon: Target },
  { id: "attacks", label: "Attack atelier", icon: Swords },
  { id: "memory", label: "Memory journal", icon: Brain },
  { id: "history", label: "Battle history", icon: History },
  { id: "evaluation", label: "Evaluation lab", icon: FlaskConical },
] as const;
const phaseIcons = {
  observe: Target,
  retrieve: Brain,
  decide: Zap,
  validate: ShieldCheck,
  act: Swords,
  reflect: BookOpen,
  system: Activity,
};
const opponentNames: Record<Opponent, string> = {
  tactician: "The Tactician",
  aggressor: "The Aggressor",
  wildcard: "The Wildcard",
};
const starter = (name: string, num: number, types: string[]): PokemonView => ({
  name,
  species: name,
  num,
  types,
  hp: 100,
  maxhp: 100,
  percent: 100,
  status: "",
  active: true,
  fainted: false,
});
function image(num: number, back = false) {
  return `/sprites/${back ? "back/" : ""}${num}.gif`;
}
function PokemonImage({
  num,
  className = "",
  name = "",
}: {
  num: number;
  className?: string;
  name?: string;
}) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <span className={`pokemon-fallback ${className}`} aria-label={name}>
      #{String(num).padStart(3, "0")}
    </span>
  ) : (
    <img
      className={className}
      src={image(num, className.includes("your-pokemon"))}
      alt={name}
      onError={() => setFailed(true)}
    />
  );
}
function Type({ type }: { type: string }) {
  return <span className={`type type-${type.toLowerCase()}`}>{type}</span>;
}
function Health({ p, side }: { p: PokemonView; side: string }) {
  return (
    <div className={`health-card ${side}`}>
      <div className="health-heading">
        <strong>{p.species}</strong>
        <span>Lv. 50</span>
      </div>
      <div className="health-types">
        {p.types.map((t) => (
          <Type key={t} type={t} />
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
        <span>{side === "your-health" ? "YOUR AGENT" : "OPPONENT"}</span>
        <span>{p.percent}% HP</span>
      </div>
    </div>
  );
}
function Empty({
  icon: Icon,
  title,
  text,
}: {
  icon: typeof Brain;
  title: string;
  text: string;
}) {
  return (
    <div className="empty-state">
      <Icon size={34} />
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}
export default function App() {
  const [intro, setIntro] = useState(
    () => !sessionStorage.getItem("rematch-entered"),
  );
  const [page, setPage] = useState<Page>("arena");
  const [data, setData] = useState<Bootstrap | null>(null);
  const [battle, setBattle] = useState<BattleSnapshot | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sidebar, setSidebar] = useState(false);
  const [setup, setSetup] = useState(false);
  const [theater, setTheater] = useState(false);
  const [catalog, setCatalog] = useState<DexEntry[]>([]);
  const [roster, setRoster] = useState<number[]>(() => {
    try {
      const value = JSON.parse(
        localStorage.getItem("rematch-roster") ?? "[9,3,59]",
      );
      return Array.isArray(value) &&
        value.length <= 3 &&
        value.every(Number.isInteger)
        ? value
        : [9, 3, 59];
    } catch {
      return [9, 3, 59];
    }
  });
  const [locked, setLocked] = useState(false);
  const [token, setToken] = useState("");
  const [config, setConfig] = useState<BattleConfig>({
    opponent: "tactician",
    mode: "harness",
    seed: 42,
    maxTurns: 80,
    pace: 2500,
    planning: true,
    arcade: true,
    control: "trainer",
    opponentRoster: [6, 130, 26],
    team: "kanto",
  });
  const currentBattle = useRef<string | null>(null);
  const refresh = useCallback(async () => {
    try {
      const result = await api<Bootstrap>("/bootstrap");
      setData(result);
      setLocked(false);
      if (result.active && !currentBattle.current) {
        setBattle(result.active);
        currentBattle.current = result.active.id;
      }
      return result;
    } catch (e) {
      if ((e as { status: number }).status === 401) setLocked(true);
      else setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    void refresh();
    api<DexEntry[]>("/pokedex")
      .then(setCatalog)
      .catch(() => {});
  }, [refresh]);
  useEffect(() => {
    localStorage.setItem("rematch-roster", JSON.stringify(roster));
  }, [roster]);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [page]);
  useEffect(() => {
    if (!battle) return;
    currentBattle.current = battle.id;
    const stream = new EventSource(`/api/battles/${battle.id}/events`);
    const listener = (event: MessageEvent) => {
      const next = JSON.parse(event.data) as BattleSnapshot;
      setBattle(next);
      if (["finished", "stopped", "error"].includes(next.status))
        void refresh();
    };
    stream.addEventListener("battle", listener as EventListener);
    return () => stream.close();
  }, [battle?.id, refresh]);
  async function perform(fn: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function requestBattleFullscreen() {
    if (!document.fullscreenElement)
      void document.documentElement.requestFullscreen?.().catch(() => {});
  }
  function closeTheater() {
    setTheater(false);
    if (document.fullscreenElement)
      void document.exitFullscreen().catch(() => {});
  }
  useEffect(() => {
    const change = () => {
      if (!document.fullscreenElement) setTheater(false);
    };
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  useEffect(() => {
    if (!theater) return;
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeTheater();
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [theater]);
  async function newBattle(rematch = false) {
    if (staticPreview) { setError("This hosted preview has no live battle backend. Run the full project from GitHub to play battles."); return; }

    const settings = data?.settings;
    const options =
      rematch && battle
        ? {
            ...battle.config,
            mode:
              settings?.memoryEnabled === false
                ? ("baseline" as const)
                : ("harness" as const),
          }
        : {
            ...config,
            mode:
              settings?.memoryEnabled === false
                ? ("baseline" as const)
                : config.mode,
            pace: settings?.pace ?? config.pace,
            maxTurns: settings?.maxTurns ?? config.maxTurns,
            roster,
          };
    let created = await post<BattleSnapshot>("/battles", options);
    if (options.control === "agent")
      created = await post<BattleSnapshot>(`/battles/${created.id}/run`);
    else if (options.planning !== false)
      created = await post<BattleSnapshot>(`/battles/${created.id}/inspect`);
    setBattle(created);
    currentBattle.current = created.id;
    setSetup(false);
    setTheater(true);
    setPage("arena");
    await refresh();
  }
  async function action(a: string, command?: string) {
    if (!battle) return;
    const result = await post<BattleSnapshot>(`/battles/${battle.id}/${a}`, {
      command,
    });
    setBattle(result);
    await refresh();
  }
  function go(p: Page) {
    setPage(p);
    setSidebar(false);
    void refresh();
  }
  const animation = useBattleAnimation(battle);
  const active =
    battle && !["finished", "stopped", "error"].includes(battle.status);
  const my =
    animation.own ??
    battle?.team.find((p) => p.active) ??
    starter("Blastoise", 9, ["Water"]);
  const foe =
    animation.foe ??
    battle?.opponentTeam.find((p) => p.active) ??
    starter("Charizard", 6, ["Fire", "Flying"]);
  const stats = data?.stats;
  const endIntro = () => {
    sessionStorage.setItem("rematch-entered", "1");
    setIntro(false);
  };
  return (
    <>
      {intro && <GymIntro onEnter={endIntro} />}
      <div className="app-shell" inert={intro || theater ? true : undefined}>
        <aside className={`sidebar ${sidebar ? "open" : ""}`}>
          <button className="brand brand-button" onClick={() => go("arena")}>
            <img
              className="sidebar-pokemon-logo"
              src="/pokemon-logo.svg"
              alt="Pokémon"
            />
            <span className="rematch-subbrand">REMATCH GYM</span>
          </button>
          <div className="workspace-label">
            POKÉMON AGENT LAB <span>v1.0</span>
          </div>
          <div className="nav-label">WORKSPACE</div>
          <nav>
            {nav.map((n) => (
              <button
                className={`nav-item ${page === n.id ? "selected" : ""}`}
                key={n.id}
                onClick={() => go(n.id)}
              >
                <n.icon size={19} />
                {n.label}
                {page === n.id && <span className="nav-indicator" />}
              </button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="engine-card">
              <div>
                <span className="live-dot" /> Showdown engine
              </div>
              <p>
                Real mechanics.
                <br />A smarter way to battle.
              </p>
              <span className="engine-tag">GEN 9 · LOCAL SIMULATOR</span>
            </div>
            <button
              className={`nav-item ${page === "settings" ? "selected" : ""}`}
              onClick={() => go("settings")}
            >
              <SettingsIcon size={18} /> Agent settings
            </button>
            <button className="nav-item" onClick={() => setIntro(true)}>
              <Play size={18} /> Replay gym intro
            </button>
            <div className="trainer-profile">
              <div className="trainer-avatar">
                <img src="/pokemon/25.png" alt="" />
              </div>
              <div>
                <strong>Trainer workspace</strong>
                <span>Private browser session</span>
              </div>
              <ShieldCheck size={17} />
            </div>
          </div>
        </aside>
        {sidebar && (
          <button
            className="sidebar-backdrop"
            aria-label="Close navigation"
            onClick={() => setSidebar(false)}
          />
        )}
        <main className="main-content">
          <header className="topbar">
            <div className="breadcrumbs">
              <button
                className="icon-button mobile-menu"
                aria-label="Open navigation"
                onClick={() => setSidebar(true)}
              >
                <Menu size={21} />
              </button>
              <span>WORKSPACE</span>
              <ChevronRight size={13} />
              <strong>
                {page === "settings"
                  ? "AGENT SETTINGS"
                  : nav.find((n) => n.id === page)?.label.toUpperCase()}
              </strong>
            </div>
            <div className="topbar-right">
              <span className="runtime-pill">
                <span className="live-dot" />
                {data?.provider === "endpoint"
                  ? "MODEL ENDPOINT"
                  : "LOCAL POLICY"}
              </span>
              <span className="keyboard-hint">TRAIN. LEARN. REMATCH.</span>
            </div>
          </header>
          {staticPreview && (
            <div className="error-banner" role="status">
              <span>FRONTEND PREVIEW · Explore the Pokédex, devices, balls, and attack animations. Live battles and research tools require the Node backend.</span>
              <a href="https://github.com/SakshamJain17/RTY2" target="_blank" rel="noreferrer">Run full project</a>
            </div>
          )}
          {error && (
            <div className="error-banner" role="alert">
              <span>{error}</span>
              <button
                className="icon-button"
                aria-label="Dismiss error"
                onClick={() => setError("")}
              >
                <X size={16} />
              </button>
            </div>
          )}
          {page === "arena" && (
            <>
              <section className="page-heading">
                <div>
                  <div className="eyebrow">EVERY BATTLE IS A LESSON</div>
                  <h1>
                    Built for the <span>rematch.</span>
                  </h1>
                  <p>Your agent. Real Pokémon battles. A memory that stays.</p>
                </div>
                <button
                  className="primary-button"
                  disabled={busy}
                  onClick={() => setSetup(true)}
                >
                  <Plus size={18} /> New battle
                </button>
              </section>
              <section className="judge-brief">
                <div>
                  <span className="eyebrow">
                    WHAT THE HARNESS ACTUALLY DOES
                  </span>
                  <h2>A Pokémon agent that tests before it acts.</h2>
                  <p>
                    It uses battle tools to compare legal moves against
                    plausible opponent responses, validates its choice, then
                    checks the real outcome and retains evidence.
                  </p>
                  <div className="judge-loop">
                    <span>OBSERVE</span>›<span>CALCULATE</span>›
                    <span>COMPARE</span>›<span>VALIDATE</span>›
                    <span>ACT + LEARN</span>
                  </div>
                </div>
                <button
                  className="primary-button"
                  onClick={() => go("harness")}
                >
                  <Brain size={18} /> Inspect the harness
                </button>
              </section>
              <section className="stats-grid">
                <Stat
                  label="Battles played"
                  value={String(stats?.battles ?? 0)}
                  detail={`${stats?.completed ?? 0} completed`}
                  icon={Swords}
                />
                <Stat
                  label="Agent win rate"
                  value={
                    stats?.winRate == null
                      ? "—"
                      : `${Math.round(stats.winRate * 100)}%`
                  }
                  detail={
                    stats?.completed
                      ? `${stats.wins} wins from ${stats.completed} battles`
                      : "Your first battle sets the baseline"
                  }
                  icon={Target}
                />
                <Stat
                  label="Lessons retained"
                  value={String(stats?.lessons ?? 0)}
                  detail="Evidence, ready for the next encounter"
                  icon={Brain}
                />
                <Stat
                  label="Decisions made"
                  value={String(stats?.decisions ?? 0)}
                  detail="Validated before every action"
                  icon={ShieldCheck}
                />
              </section>
              <div className="arena-layout">
                <section className="battle-panel">
                  <div className="panel-heading">
                    <div>
                      <span className="small-symbol">
                        <Swords size={16} />
                      </span>
                      <h2>Training grounds</h2>
                      <span className="muted tiny">KANTO REGION</span>
                    </div>
                    <span
                      className={`battle-state state-${battle?.status ?? "ready"}`}
                    >
                      <span className="live-dot" />
                      {battle?.status === "running"
                        ? `LIVE · TURN ${battle.turn}`
                        : battle
                          ? `${battle.status.toUpperCase()} · TURN ${battle.turn}`
                          : "READY TO BATTLE"}
                    </span>
                  </div>
                  <div
                    className={`battle-field ${battle?.status === "running" ? "field-live" : ""} ${animation.cue ? `cue-${animation.cue.kind} cue-side-${animation.cue.side}` : ""}`}
                    key={battle?.id ?? "preview"}
                  >
                    <div className="field-grid" />
                    <div className="encounter-ring ring-one" />
                    <div className="encounter-ring ring-two" />
                    <div className="encounter-ring ring-three" />
                    <div className="field-location">
                      <span className="live-dot" /> REMATCH GYM{" "}
                      <span>3 v 3 · SINGLES</span>
                    </div>
                    <Health p={foe} side="opponent-health" />
                    <div
                      className={`pokemon-platform opponent-platform ${foe.fainted ? "fainted" : ""}`}
                    >
                      <PokemonImage
                        key={foe.num}
                        num={foe.num}
                        name={foe.species}
                        className="battle-pokemon opponent-pokemon"
                      />
                      <div className="platform-disc" />
                    </div>
                    <div className="versus-mark">VS</div>
                    <div
                      className={`pokemon-platform your-platform ${my.fainted ? "fainted" : ""}`}
                    >
                      <PokemonImage
                        key={my.num}
                        num={my.num}
                        name={my.species}
                        className="battle-pokemon your-pokemon"
                      />
                      <div className="platform-disc" />
                    </div>
                    <Health p={my} side="your-health" />
                    {!battle && (
                      <div className="arena-preview-label">
                        ARENA PREVIEW · START A BATTLE TO BEGIN
                      </div>
                    )}
                    <AttackEffects cue={animation.cue} />
                    {battle?.status === "finished" && !animation.animating && (
                      <div className="battle-result">
                        <span className="result-icon">
                          {battle.result === "win"
                            ? "★"
                            : battle.result === "draw"
                              ? "◆"
                              : "↻"}
                        </span>
                        <h2>
                          {battle.result === "win"
                            ? "Victory, Trainer!"
                            : battle.result === "draw"
                              ? "A worthy match."
                              : "A lesson worth keeping."}
                        </h2>
                        <p>
                          {battle.result === "win"
                            ? "Good decisions. Real results."
                            : battle.result === "loss"
                              ? "The next battle starts with what we learned."
                              : "The configured battle budget was reached."}
                        </p>
                        <button
                          className="primary-button"
                          disabled={busy}
                          onClick={() => {
                            requestBattleFullscreen();
                            void perform(() => newBattle(true));
                          }}
                        >
                          <RotateCcw size={16} /> Rematch
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="battle-controls">
                    {battle && (
                      <button
                        className="battle-theater-launch"
                        aria-label="Open full-screen battle"
                        onClick={() => {
                          requestBattleFullscreen();
                          setTheater(true);
                        }}
                      >
                        <Maximize size={17} />
                      </button>
                    )}
                    <div className="battle-control-main">
                      {!battle ? (
                        <button
                          className="primary-button"
                          onClick={() => setSetup(true)}
                        >
                          <Play size={17} fill="currentColor" /> Set up battle
                        </button>
                      ) : active ? (
                        <>
                          <button
                            className="primary-button"
                            disabled={busy}
                            onClick={() =>
                              void perform(() =>
                                action(
                                  battle.status === "running" ? "pause" : "run",
                                ),
                              )
                            }
                          >
                            {battle.status === "running" ? (
                              <Pause size={17} />
                            ) : (
                              <Play size={17} fill="currentColor" />
                            )}
                            {battle.status === "running"
                              ? "Pause agent"
                              : "Run agent"}
                          </button>
                          <button
                            className="secondary-button"
                            disabled={busy || battle.status === "running"}
                            onClick={() => void perform(() => action("step"))}
                          >
                            <SkipForward size={16} /> Step
                          </button>
                          <button
                            className="icon-button stop-button"
                            aria-label="Stop battle"
                            disabled={busy}
                            onClick={() => void perform(() => action("stop"))}
                          >
                            <Square size={16} />
                          </button>
                        </>
                      ) : (
                        <button
                          className="primary-button"
                          disabled={busy}
                          onClick={() => {
                            requestBattleFullscreen();
                            void perform(() => newBattle(true));
                          }}
                        >
                          <RotateCcw size={16} /> Start rematch
                        </button>
                      )}
                    </div>
                    <div className="battle-meta">
                      <ShieldCheck size={15} />
                      <span>Legal actions only</span>
                      <span className="meta-divider" />
                      {battle?.config.mode === "baseline"
                        ? "Memory off"
                        : "Memory on"}
                    </div>
                  </div>
                  {battle && (
                    <div className="harness-battle-link">
                      <span>
                        {battle.plan
                          ? `${battle.plan.toolCalls} tool calls · ${battle.plan.scenarios} scenarios`
                          : "Counterfactual planner ready"}
                      </span>
                      <button onClick={() => go("harness")}>
                        Inspect harness <ChevronRight size={15} />
                      </button>
                    </div>
                  )}
                  <div className="squad-strip">
                    <span>YOUR SQUAD</span>
                    {(
                      battle?.team ??
                      roster.map((n) => {
                        const p = catalog.find((p) => p.num === n);
                        return starter(p?.name ?? `#${n}`, n, p?.types ?? []);
                      })
                    ).map((p) => (
                      <div
                        key={p.num}
                        className={`squad-member ${p.fainted ? "fainted" : ""} ${p.active ? "active" : ""}`}
                      >
                        <PokemonImage num={p.num} name={p.species} />
                        <div>
                          <strong>{p.species}</strong>
                          <span>
                            {p.fainted ? "Fainted" : `${p.percent}% HP`}
                          </span>
                        </div>
                      </div>
                    ))}
                    <button
                      className="icon-button"
                      aria-label="Edit squad in Pokédex"
                      onClick={() => go("pokedex")}
                    >
                      <Plus size={17} />
                    </button>
                  </div>
                </section>
                <aside className="harness-panel">
                  <div className="panel-heading">
                    <div>
                      <Brain size={19} />
                      <h2>Inside the harness</h2>
                    </div>
                    <span className="tiny yellow">
                      {battle?.status === "running" ? "LIVE" : "TRACE"}
                    </span>
                  </div>
                  <p className="panel-description">
                    Every action has a story. Follow it here.
                  </p>
                  <div className="harness-pipeline">
                    {(
                      [
                        "observe",
                        "retrieve",
                        "decide",
                        "validate",
                        "act",
                        "reflect",
                      ] as const
                    ).map((phase, i) => {
                      const Icon = phaseIcons[phase];
                      const latest = battle?.events
                        .filter((e) => e.phase === phase)
                        .at(-1);
                      return (
                        <div
                          className={`pipeline-step ${latest ? "has-event" : ""}`}
                          key={phase}
                        >
                          <span className="pipeline-icon">
                            <Icon size={16} />
                          </span>
                          <div>
                            <div className="pipeline-label">
                              <strong>
                                {phase === "decide"
                                  ? "Decide"
                                  : phase.charAt(0).toUpperCase() +
                                    phase.slice(1)}
                              </strong>
                              <span>
                                {latest ? `T${latest.turn}` : `0${i + 1}`}
                              </span>
                            </div>
                            <p>
                              {latest?.message ??
                                {
                                  observe:
                                    "Read the battlefield and available moves.",
                                  retrieve:
                                    "Recall evidence from previous encounters.",
                                  decide:
                                    "Score actions, then choose the next move.",
                                  validate:
                                    "Check legality, timeouts, and budgets.",
                                  act: "Submit the action to the simulator.",
                                  reflect:
                                    "Compare the outcome and retain evidence.",
                                }[phase]}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="harness-footer">
                    <ShieldCheck size={15} />
                    <span>Public opponent state only</span>
                  </div>
                </aside>
              </div>
              <div className="arena-bottom">
                <section className="moves-panel">
                  <div className="section-header">
                    <h2>{battle ? "Available actions" : "Your next move"}</h2>
                    <span className="muted tiny">
                      {battle
                        ? "PAUSE TO OVERRIDE"
                        : "THE HARNESS DOES THE WORK"}
                    </span>
                  </div>
                  {battle && battle.actions.length ? (
                    <div className="moves-grid">
                      {battle.actions.slice(0, 6).map((a) => (
                        <button
                          key={a.command}
                          disabled={
                            !active || battle.status === "running" || busy
                          }
                          className="move-card"
                          onClick={() =>
                            void perform(() => action("step", a.command))
                          }
                        >
                          <span
                            className={`move-dot type-${a.type.toLowerCase()}`}
                          />
                          <div>
                            <strong>{a.label}</strong>
                            <span>
                              {a.kind === "switch"
                                ? "Switch Pokémon"
                                : `${a.type} · ${a.power} power · ${a.pp ?? "—"} PP`}
                            </span>
                          </div>
                          <span className="move-score">
                            {a.kind === "move" ? `${a.effectiveness}×` : "SWAP"}
                          </span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="next-move-callout">
                      <span className="ball-mark" />
                      <div>
                        <strong>
                          A little strategy. A lot of possibility.
                        </strong>
                        <p>
                          Choose your squad, pick an opponent, and let the agent
                          take the first turn.
                        </p>
                      </div>
                      <button
                        className="text-button"
                        onClick={() => go("pokedex")}
                      >
                        Explore Pokédex <ChevronRight size={16} />
                      </button>
                    </div>
                  )}
                </section>
                <section className="session-note">
                  <Zap size={21} />
                  <div>
                    <h3>
                      {data?.provider === "endpoint"
                        ? "Model-powered decisions"
                        : "Works right out of the Poké Ball."}
                    </h3>
                    <p>
                      {data?.provider === "endpoint"
                        ? "Your configured model chooses from legal actions, with local fallback."
                        : "Local policy, real battle mechanics. Connect a model endpoint in your server environment when ready."}
                    </p>
                  </div>
                </section>
              </div>
              <BattleAnalytics battle={battle} />
              <BattleLog battle={battle} />
            </>
          )}
          {page === "balls" && <PokeBalls />}
          {page === "attacks" && <AttackStudio />}
          {page === "harness" && (
            <HarnessLab
              battle={battle}
              busy={busy}
              analyze={() => void perform(() => action("inspect"))}
              onBattle={() => {
                setPage("arena");
                setSetup(true);
              }}
            />
          )}
          {page === "devices" && (
            <DeviceLab
              battles={data?.battles ?? []}
              onBalls={() => go("balls")}
              catalog={catalog}
              roster={roster}
              toggle={(n) => {
                if (roster.includes(n))
                  setRoster(roster.filter((x) => x !== n));
                else if (roster.length < 3) setRoster([...roster, n]);
                else
                  setError(
                    "Your squad is full. Remove a Pokémon before adding another.",
                  );
              }}
            />
          )}
          {page === "pokedex" && (
            <Pokedex
              catalog={catalog}
              roster={roster}
              setRoster={setRoster}
              onError={setError}
              onBattle={() => {
                setSetup(true);
                setPage("arena");
              }}
            />
          )}
          {page === "memory" && (
            <Memory
              lessons={data?.lessons ?? []}
              refresh={refresh}
              perform={perform}
            />
          )}
          {page === "history" && (
            <>
              <PageHeading
                eyebrow="THE JOURNEY SO FAR"
                title="Every battle tells a story."
                text="Inspect real results, revisit decisions, and download reproducible battle records."
              />
              {data?.battles.length ? (
                <div className="history-list">
                  {data.battles.map((b) => (
                    <button
                      className="history-row"
                      key={b.id}
                      onClick={() =>
                        void perform(async () => {
                          const s = await api<BattleSnapshot>(
                            `/battles/${b.id}`,
                          );
                          setBattle(s);
                          currentBattle.current = s.id;
                          setPage("arena");
                        })
                      }
                    >
                      <span
                        className={`history-result ${b.result ?? "pending"}`}
                      >
                        <Swords size={22} />
                      </span>
                      <div>
                        <strong>{opponentNames[b.config.opponent]}</strong>
                        <span>
                          {new Date(b.createdAt).toLocaleString()} · Seed{" "}
                          {b.config.seed}
                        </span>
                      </div>
                      <span className="history-mode">
                        {b.config.mode === "harness"
                          ? "Memory on"
                          : "Memory off"}
                      </span>
                      <span>{b.turn} turns</span>
                      <strong className={`result-text ${b.result ?? ""}`}>
                        {b.result?.toUpperCase() ?? b.status.toUpperCase()}
                      </strong>
                      <ChevronRight size={17} />
                    </button>
                  ))}
                </div>
              ) : (
                <Empty
                  icon={History}
                  title="Your story starts here."
                  text="Completed and stopped battles will appear here. Start a battle in the arena."
                />
              )}
            </>
          )}
          {page === "evaluation" && (
            <EvaluationLab
              initial={data?.evaluation ?? null}
              memoryCount={data?.lessons.length ?? 0}
              onError={setError}
            />
          )}
          {page === "settings" && (
            <SettingsPage
              settings={
                data?.settings ?? {
                  memoryEnabled: true,
                  pace: 2500,
                  maxTurns: 80,
                }
              }
              provider={data?.provider ?? "local"}
              save={async (s) => {
                await api("/settings", {
                  method: "PATCH",
                  body: JSON.stringify(s),
                });
                await refresh();
              }}
            />
          )}
          <footer className="app-footer">
            <span>
              REMATCH · A MODEL IS THE ENGINE. THE HARNESS IS THE ADVENTURE.
            </span>
            <a
              href="https://www.pokemon.com/us/pokedex"
              target="_blank"
              rel="noreferrer"
            >
              Official Pokémon Pokédex <ExternalLink size={12} />
            </a>
            <span>Unofficial fan project</span>
          </footer>
        </main>
      </div>
      {theater && battle && (
        <BattleTheater
          battle={battle}
          own={my}
          foe={foe}
          cue={animation.cue}
          animating={animation.animating}
          busy={busy}
          exit={closeTheater}
          act={(a, c) => void perform(() => action(a, c))}
          inspect={() => {
            closeTheater();
            go("harness");
          }}
        />
      )}
      {setup && (
        <div className="modal-backdrop" onClick={() => setSetup(false)}>
          <section
            className="setup-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="setup-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close icon-button"
              aria-label="Close setup"
              onClick={() => setSetup(false)}
            >
              <X size={20} />
            </button>
            <span className="eyebrow">LET THE LEARNING BEGIN</span>
            <h2 id="setup-title">Ready, Trainer?</h2>
            <p>Three Pokémon. One opponent. Every turn is real.</p>
            <label>
              Choose your opponent
              <select
                value={config.opponent}
                onChange={(e) =>
                  setConfig({ ...config, opponent: e.target.value as Opponent })
                }
              >
                <option value="tactician">
                  The Tactician · type-aware strategy
                </option>
                <option value="aggressor">
                  The Aggressor · maximum move power
                </option>
                <option value="wildcard">
                  The Wildcard · seeded action rotation
                </option>
              </select>
            </label>
            <div className="roster-selectors">
              {(["you", "opponent"] as const).map((side) => (
                <div key={side}>
                  <h3>{side === "you" ? "YOUR SQUAD" : "OPPONENT SQUAD"}</h3>
                  {[0, 1, 2].map((i) => {
                    const list =
                      side === "you"
                        ? roster
                        : (config.opponentRoster ?? [6, 130, 26]);
                    const num = list[i] ?? 0;
                    return (
                      <div className="roster-picker" key={i}>
                        {num > 0 && (
                          <PokemonImage
                            num={num}
                            name={catalog.find((p) => p.num === num)?.name}
                          />
                        )}
                        <select
                          aria-label={`${side === "you" ? "Your" : "Opponent"} Pokémon ${i + 1}`}
                          value={num}
                          onChange={(e) => {
                            const next = [
                              list[0] ?? 0,
                              list[1] ?? 0,
                              list[2] ?? 0,
                            ];
                            next[i] = Number(e.target.value);
                            if (side === "you") setRoster(next);
                            else setConfig({ ...config, opponentRoster: next });
                          }}
                        >
                          <option value={0} disabled>
                            Choose Pokémon
                          </option>
                          {catalog
                            .filter((p) => p.battleReady)
                            .map((p) => (
                              <option
                                value={p.num}
                                disabled={list.includes(p.num) && p.num !== num}
                                key={p.num}
                              >
                                {p.name}
                              </option>
                            ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
            <div className="form-row">
              <label>
                Your controller
                <select
                  value={config.control ?? "trainer"}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      control: e.target.value as "trainer" | "agent",
                    })
                  }
                >
                  <option value="trainer">Trainer · I choose the attack</option>
                  <option value="agent">
                    Harness · agent plays automatically
                  </option>
                </select>
              </label>
              <label>
                Battle rules
                <select
                  value={config.arcade ? "arcade" : "standard"}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      arcade: e.target.value === "arcade",
                    })
                  }
                >
                  <option value="arcade">
                    Arcade · 3 choices + third attack ×2
                  </option>
                  <option value="standard">Standard · normal move power</option>
                </select>
              </label>
            </div>
            <div className="form-row">
              <label>
                Battle seed
                <input
                  type="number"
                  min="1"
                  max="2147483647"
                  value={config.seed}
                  onChange={(e) =>
                    setConfig({ ...config, seed: Number(e.target.value) })
                  }
                />
              </label>
              <label>
                Agent mode
                <select
                  value={config.mode}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      mode: e.target.value as "harness" | "baseline",
                    })
                  }
                >
                  <option value="harness">Harness · memory on</option>
                  <option value="baseline">Baseline · memory off</option>
                </select>
              </label>
            </div>
            <div className="setup-squad">
              {roster.map((n) => (
                <PokemonImage
                  key={n}
                  num={n}
                  name={catalog.find((p) => p.num === n)?.name}
                />
              ))}
              <button
                className="text-button"
                onClick={() => {
                  setSetup(false);
                  setPage("pokedex");
                }}
              >
                Edit squad
              </button>
            </div>
            {roster.length !== 3 && (
              <p className="yellow">
                Choose exactly three Pokémon in the Pokédex.
              </p>
            )}
            {config.arcade && (
              <div className="arcade-badge">
                CUSTOM ARCADE RULE: your third executed attack has 2× base
                power. Damage still depends on typing, defenses, and accuracy.
              </div>
            )}
            <div className="modal-info">
              <ShieldCheck size={18} />
              <span>
                Gen 9 custom singles · Level 50 ·{" "}
                {data?.settings.maxTurns ?? 80}-turn budget · Seeded simulation
              </span>
            </div>
            <button
              className="primary-button full-width"
              disabled={
                busy ||
                roster.length !== 3 ||
                !roster.every((n) =>
                  catalog.some((p) => p.num === n && p.battleReady),
                )
              }
              onClick={() => {
                requestBattleFullscreen();
                void perform(() => newBattle());
              }}
            >
              {busy ? (
                <LoaderCircle size={18} className="spin" />
              ) : (
                <Swords size={18} />
              )}{" "}
              Enter the arena
            </button>
          </section>
        </div>
      )}
      {locked && !intro && (
        <div className="modal-backdrop">
          <form
            className="setup-modal"
            onSubmit={(e) => {
              e.preventDefault();
              void perform(async () => {
                await post("/unlock", { token });
                await refresh();
                setCatalog(await api("/pokedex"));
              });
            }}
          >
            <span className="ball-mark" />
            <h2>Private trainer access</h2>
            <p>This demo is protected by its owner.</p>
            <label>
              Demo token
              <input
                type="password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                autoFocus
              />
            </label>
            <button className="primary-button full-width">
              Unlock workspace
            </button>
            {error && <p role="alert">{error}</p>}
          </form>
        </div>
      )}
    </>
  );
}
function PageHeading({
  eyebrow,
  title,
  text,
}: {
  eyebrow: string;
  title: string;
  text: string;
}) {
  return (
    <section className="page-heading">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{text}</p>
      </div>
    </section>
  );
}
function Stat({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof Brain;
}) {
  return (
    <div className="stat-card">
      <div className="stat-label">
        {label}
        <Icon size={17} />
      </div>
      <strong className="stat-value">{value}</strong>
      <span className="stat-detail">{detail}</span>
    </div>
  );
}
function BattleLog({ battle }: { battle: BattleSnapshot | null }) {
  const [tab, setTab] = useState<"trace" | "protocol">("trace");
  const logs = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (logs.current) logs.current.scrollTop = logs.current.scrollHeight;
  }, [battle?.events.length, tab]);
  return (
    <section className="log-panel">
      <div className="section-header">
        <div className="log-tabs">
          <button
            className={tab === "trace" ? "active" : ""}
            onClick={() => setTab("trace")}
          >
            Agent event log
          </button>
          <button
            className={tab === "protocol" ? "active" : ""}
            onClick={() => setTab("protocol")}
          >
            Battle protocol
          </button>
        </div>
        {battle && (
          <a
            className="text-button"
            href={`/api/battles/${battle.id}/export`}
            download
          >
            <Download size={14} /> Export battle
          </a>
        )}
      </div>
      <div className="log-content" ref={logs}>
        {battle ? (
          tab === "trace" ? (
            battle.events.map((e) => (
              <div key={e.id} className="log-line">
                <span className="log-turn">
                  T{String(e.turn).padStart(2, "0")}
                </span>
                <span className={`phase-tag phase-${e.phase}`}>{e.phase}</span>
                <span>{e.message}</span>
              </div>
            ))
          ) : (
            battle.log
              .filter((l) =>
                /^\|(move|switch|faint|-damage|-heal|-status|-supereffective|-resisted|-immune|win|tie|turn|cant|miss|-miss)/.test(
                  l,
                ),
              )
              .map((l, i) => (
                <div className="protocol-line" key={i}>
                  {l}
                </div>
              ))
          )
        ) : (
          <div className="log-placeholder">
            <Activity size={17} /> Battle events will appear here in real time.
          </div>
        )}
      </div>
    </section>
  );
}
function Memory({
  lessons,
  refresh,
  perform,
}: {
  lessons: Lesson[];
  refresh: () => Promise<unknown>;
  perform: (fn: () => Promise<unknown>) => Promise<void>;
}) {
  const [query, setQuery] = useState("");
  const [confirm, setConfirm] = useState(false);
  const filtered = lessons.filter((l) =>
    `${l.matchup} ${l.move}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <>
      <PageHeading
        eyebrow="THE ADVANTAGE YOU KEEP"
        title="A memory for the rematch."
        text="Observed damage, stored with its context. Evidence informs decisions; it never guarantees an outcome."
      />
      <div className="toolbar">
        <div className="search-field">
          <Search size={17} />
          <input
            aria-label="Search memory"
            placeholder="Search Pokémon, matchup, or move…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <button
          className="secondary-button"
          disabled={!lessons.length}
          onClick={() => setConfirm(true)}
        >
          <Trash2 size={16} /> Clear memory
        </button>
      </div>
      {confirm && (
        <div className="confirmation">
          <span>Delete all retained observations for this workspace?</span>
          <button
            className="danger-button"
            onClick={() =>
              void perform(async () => {
                await api("/memory", { method: "DELETE" });
                setConfirm(false);
                await refresh();
              })
            }
          >
            Delete observations
          </button>
          <button className="text-button" onClick={() => setConfirm(false)}>
            Cancel
          </button>
        </div>
      )}
      {filtered.length ? (
        <div className="memory-grid">
          {filtered.map((l) => (
            <article className="memory-card" key={l.id}>
              <div className="memory-card-top">
                <Brain size={20} />
                <span>
                  {l.samples} observation{l.samples !== 1 ? "s" : ""}
                </span>
                <button
                  className="icon-button"
                  aria-label={`Delete ${l.move} lesson`}
                  onClick={() =>
                    void perform(async () => {
                      await api(`/memory/${encodeURIComponent(l.id)}`, {
                        method: "DELETE",
                      });
                      await refresh();
                    })
                  }
                >
                  <Trash2 size={15} />
                </button>
              </div>
              <h3>
                {l.move}
                {l.power ? " · POWER ×2" : ""}
              </h3>
              <p>{l.matchup}</p>
              <div className="observed-damage">
                <strong>
                  {l.damage.toFixed(1)}
                  <span>%</span>
                </strong>
                <span>average observed HP removed</span>
              </div>
              <div className="memory-evidence">
                <ShieldCheck size={14} />{" "}
                {l.samples < 3
                  ? "Early evidence · small sample"
                  : "Repeated observation · contextual"}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <Empty
          icon={Brain}
          title={query ? "No matching observations." : "Good agents remember."}
          text="Run a battle with memory enabled. Clean move outcomes will become evidence for future encounters."
        />
      )}
    </>
  );
}
function Pokedex({
  catalog,
  roster,
  setRoster,
  onError,
  onBattle,
}: {
  catalog: DexEntry[];
  roster: number[];
  setRoster: (v: number[]) => void;
  onError: (s: string) => void;
  onBattle: () => void;
}) {
  const [query, setQuery] = useState(""),
    [type, setType] = useState("all"),
    [ready, setReady] = useState(true),
    [selected, setSelected] = useState<DexEntry | null>(null),
    [analytics, setAnalytics] = useState<PokemonAnalytics | null>(null);
  useEffect(() => {
    setAnalytics(null);
    if (selected) {
      let cancelled = false;
      api<PokemonAnalytics>(`/pokedex/${selected.num}/analytics`)
        .then((a) => {
          if (!cancelled) setAnalytics(a);
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }
  }, [selected]);
  const filtered = catalog.filter(
    (p) =>
      (!ready || p.battleReady) &&
      (type === "all" || p.types.includes(type)) &&
      `${p.name} ${p.num}`.toLowerCase().includes(query.toLowerCase()),
  );
  function toggle(n: number) {
    if (roster.includes(n)) setRoster(roster.filter((x) => x !== n));
    else if (roster.length < 3) setRoster([...roster, n]);
    else onError("Your squad is full. Remove a Pokémon before adding another.");
  }
  return (
    <>
      <PageHeading
        eyebrow="KNOW YOUR POKÉMON"
        title="Small squad. Big possibilities."
        text="Explore the original 151. Build your team from 14 battle-ready Pokémon and track their individual results."
      />
      <section className="dex-squad">
        <div>
          <span className="eyebrow">YOUR BATTLE SQUAD</span>
          <h3>{roster.length}/3 Pokémon selected</h3>
        </div>
        <div className="dex-squad-slots">
          {[0, 1, 2].map((i) => (
            <div className="dex-squad-slot" key={i}>
              {roster[i] ? (
                <>
                  <PokemonImage
                    num={roster[i]}
                    name={catalog.find((p) => p.num === roster[i])?.name}
                  />
                  <strong>
                    {catalog.find((p) => p.num === roster[i])?.name}
                  </strong>
                  <button
                    className="icon-button"
                    aria-label="Remove from squad"
                    onClick={() => toggle(roster[i])}
                  >
                    <X size={15} />
                  </button>
                </>
              ) : (
                <>
                  <Plus size={20} />
                  <span>Choose a Pokémon</span>
                </>
              )}
            </div>
          ))}
        </div>
        <button
          className="primary-button"
          disabled={roster.length !== 3}
          onClick={onBattle}
        >
          <Swords size={17} /> Battle with squad
        </button>
      </section>
      <div className="toolbar dex-toolbar">
        <div className="search-field">
          <Search size={18} />
          <input
            placeholder="Search name or Pokédex number…"
            aria-label="Search Pokédex"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select
          aria-label="Filter by Pokémon type"
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          <option value="all">All types</option>
          {[...new Set(catalog.flatMap((p) => p.types))].sort().map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={ready}
            onChange={(e) => setReady(e.target.checked)}
          />{" "}
          Battle-ready only
        </label>
        <span className="muted tiny">{filtered.length} POKÉMON</span>
      </div>
      <div className="dex-grid">
        {filtered.map((p) => (
          <article
            className={`dex-card ${roster.includes(p.num) ? "in-squad" : ""}`}
            key={p.num}
          >
            <button className="dex-card-main" onClick={() => setSelected(p)}>
              <span className="dex-number">
                #{String(p.num).padStart(3, "0")}
              </span>
              <div className="dex-artwork">
                <div className="dex-art-ring" />
                {p.battleReady ? (
                  <PokemonImage num={p.num} name={p.name} />
                ) : (
                  <img loading="lazy" src={`/dex/${p.num}.png`} alt={p.name} />
                )}
              </div>
              <h3>{p.name}</h3>
              <div className="dex-types">
                {p.types.map((t) => (
                  <Type key={t} type={t} />
                ))}
              </div>
            </button>
            <div className="dex-card-footer">
              <span>
                {p.battleReady ? "Lv. 50 battle build" : "Pokédex profile"}
              </span>
              {p.battleReady ? (
                <button
                  aria-label={`${roster.includes(p.num) ? "Remove" : "Add"} ${p.name}`}
                  className={`add-pokemon ${roster.includes(p.num) ? "added" : ""}`}
                  onClick={() => toggle(p.num)}
                >
                  {roster.includes(p.num) ? (
                    <Check size={16} />
                  ) : (
                    <Plus size={16} />
                  )}
                </button>
              ) : (
                <button
                  className="icon-button"
                  aria-label={`View ${p.name}`}
                  onClick={() => setSelected(p)}
                >
                  <ChevronRight size={16} />
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
      {!filtered.length && (
        <Empty
          icon={BookOpen}
          title="No Pokémon found."
          text="Try another name, type, or turn off the battle-ready filter."
        />
      )}
      {selected && (
        <PokeDevice
          pokemon={selected}
          modal
          analytics={analytics}
          inSquad={roster.includes(selected.num)}
          onToggle={() => toggle(selected.num)}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  );
}
function EvaluationLab({
  initial,
  memoryCount,
  onError,
}: {
  initial: Evaluation | null;
  memoryCount: number;
  onError: (s: string) => void;
}) {
  const [evaluation, setEvaluation] = useState(initial),
    [count, setCount] = useState(5),
    [comparison, setComparison] = useState<"memory" | "planner">("planner"),
    [opponent, setOpponent] = useState<Opponent>("tactician"),
    [running, setRunning] = useState(false);
  useEffect(() => {
    if (evaluation?.status !== "running") return;
    const t = setInterval(() => {
      api<Evaluation>("/evaluations/latest")
        .then(setEvaluation)
        .catch((e) => onError(e.message));
    }, 1200);
    return () => clearInterval(t);
  }, [evaluation?.status]);
  async function start() {
    setRunning(true);
    try {
      setEvaluation(
        await post("/evaluations", {
          count,
          comparison,
          opponent,
          seed: 42,
          team: "kanto",
        }),
      );
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setRunning(false);
    }
  }
  const rows = evaluation?.rows ?? [],
    baseWins = rows.filter((r) => r.baseline.result === "win").length,
    harnessWins = rows.filter((r) => r.harness.result === "win").length;
  return (
    <>
      <PageHeading
        eyebrow="PROVE THE HARNESS"
        title="Let the battles do the talking."
        text="Paired simulations. Identical teams and seeds. Isolate one harness capability at a time."
      />
      <div className="evaluation-setup panel">
        <div>
          <FlaskConical size={28} />
          <h2>A fair fight.</h2>
          <p>
            {comparison === "planner"
              ? "Compare the heuristic policy against the tool-grounded risk planner. Memory is off for both. Planning adds computation; elapsed cost is not identical."
              : "Compare the same risk planner with memory off versus on. Evidence is frozen at the start; evaluation never writes new lessons."}
          </p>
        </div>
        <div className="evaluation-form">
          <label>
            Comparison
            <select
              value={comparison}
              onChange={(e) =>
                setComparison(e.target.value as "memory" | "planner")
              }
            >
              <option value="planner">
                Planning ablation · tools off / on
              </option>
              <option value="memory">
                Memory ablation · retrieval off / on
              </option>
            </select>
          </label>
          <label>
            Opponent
            <select
              value={opponent}
              onChange={(e) => setOpponent(e.target.value as Opponent)}
            >
              {Object.entries(opponentNames).map(([k, v]) => (
                <option value={k} key={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            Battle pairs
            <select
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
            >
              {[1, 3, 5, 10].map((n) => (
                <option value={n} key={n}>
                  {n} pairs · {n * 2} full battles
                </option>
              ))}
            </select>
          </label>
          <button
            className="primary-button"
            disabled={running || evaluation?.status === "running"}
            onClick={() => void start()}
          >
            {evaluation?.status === "running" ? (
              <LoaderCircle className="spin" size={18} />
            ) : (
              <Play size={18} />
            )}{" "}
            {evaluation?.status === "running"
              ? `Simulating ${rows.length}/${evaluation.count}…`
              : "Run comparison"}
          </button>
        </div>
      </div>
      {!memoryCount && comparison === "memory" && (
        <div className="info-banner">
          <Brain size={18} /> No retained observations yet. With no memory, both
          runs should match. Train in the arena first.
        </div>
      )}
      {evaluation && (
        <>
          <div className="evaluation-stats">
            <Stat
              label={
                evaluation.comparison === "planner"
                  ? "Heuristic · tools off"
                  : "Baseline · memory off"
              }
              value={`${baseWins}/${rows.length}`}
              detail="Paired battles won"
              icon={Target}
            />
            <Stat
              label={
                evaluation.comparison === "planner"
                  ? "Risk planner · tools on"
                  : "Harness · memory on"
              }
              value={`${harnessWins}/${rows.length}`}
              detail="Paired battles won"
              icon={Brain}
            />
            <Stat
              label="Win-rate difference"
              value={
                rows.length
                  ? `${(((harnessWins - baseWins) / rows.length) * 100).toFixed(0)} pp`
                  : "—"
              }
              detail={
                evaluation.comparison === "planner"
                  ? `${evaluation.plannerVersion ?? "planner"} · memory off`
                  : `${evaluation.memorySamples} frozen evidence samples`
              }
              icon={Activity}
            />
          </div>
          <div className="panel evaluation-table">
            <div className="section-header">
              <h2>Simulation results</h2>
              <span className="runtime-pill">
                {evaluation.status.toUpperCase()}
              </span>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Seed</th>
                  <th>Baseline result</th>
                  <th>Turns</th>
                  <th>Harness result</th>
                  <th>Turns</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.seed}>
                    <td>{r.seed}</td>
                    <td className={`result-text ${r.baseline.result}`}>
                      {r.baseline.result}
                    </td>
                    <td>{r.baseline.turns}</td>
                    <td className={`result-text ${r.harness.result}`}>
                      {r.harness.result}
                    </td>
                    <td>{r.harness.turns}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!rows.length && (
              <div className="log-placeholder">
                Simulating the first battle pair…
              </div>
            )}
          </div>
          <div className="info-banner">
            <ShieldCheck size={18} /> Small samples are exploratory. Improvement
            is measured, never guaranteed. {evaluation.error}
          </div>
        </>
      )}
    </>
  );
}
function SettingsPage({
  settings,
  provider,
  save,
}: {
  settings: Settings;
  provider: string;
  save: (s: Settings) => Promise<void>;
}) {
  const [local, setLocal] = useState(settings),
    [saved, setSaved] = useState(false),
    [saveError, setSaveError] = useState("");
  return (
    <>
      <PageHeading
        eyebrow="YOUR AGENT, YOUR RULES"
        title="Set the pace of progress."
        text="These settings apply to new arena battles. Legality checks and safety budgets are always enforced."
      />
      <section className="settings-panel panel">
        <div className="setting-row">
          <div>
            <h3>Persistent memory</h3>
            <p>
              Retrieve prior observations and retain new evidence during
              battles.
            </p>
          </div>
          <button
            className={`toggle ${local.memoryEnabled ? "on" : ""}`}
            role="switch"
            aria-checked={local.memoryEnabled}
            aria-label="Persistent memory"
            onClick={() => {
              setLocal({ ...local, memoryEnabled: !local.memoryEnabled });
              setSaved(false);
            }}
          >
            <span />
          </button>
        </div>
        <div className="setting-row">
          <div>
            <h3>Battle pace</h3>
            <p>Delay between automated decisions.</p>
          </div>
          <select
            aria-label="Battle pace"
            value={local.pace}
            onChange={(e) => {
              setLocal({ ...local, pace: Number(e.target.value) });
              setSaved(false);
            }}
          >
            <option value={150}>Fast · 0.15 s</option>
            <option value={600}>Quick · 0.6 s</option>
            <option value={1200}>Watchable · 1.2 s</option>
            <option value={2500}>Thoughtful · 2.5 s</option>
          </select>
        </div>
        <div className="setting-row">
          <div>
            <h3>Turn budget</h3>
            <p>Record a draw when the configured budget is reached.</p>
          </div>
          <input
            aria-label="Turn budget"
            type="number"
            min={10}
            max={150}
            value={local.maxTurns}
            onChange={(e) => {
              setLocal({ ...local, maxTurns: Number(e.target.value) });
              setSaved(false);
            }}
          />
        </div>
        <div className="setting-row">
          <div>
            <h3>Decision provider</h3>
            <p>
              {provider === "local"
                ? "Local heuristic policy. No external model is connected."
                : "External endpoint configured server-side; legal-action checks and fallback remain active."}
            </p>
          </div>
          <span className="runtime-pill">{provider.toUpperCase()}</span>
        </div>
        <div className="settings-safety">
          <ShieldCheck size={20} />
          <div>
            <strong>Guardrails are always on.</strong>
            <p>
              Legal-action allowlist · 8-second endpoint timeout · bounded turns
              · per-workspace isolation · local fallback
            </p>
          </div>
        </div>
        <button
          className="primary-button"
          onClick={() =>
            void save(local)
              .then(() => {
                setSaved(true);
                setSaveError("");
              })
              .catch((e: Error) => {
                setSaved(false);
                setSaveError(e.message);
              })
          }
        >
          {saved ? <Check size={17} /> : <SettingsIcon size={17} />}{" "}
          {saved ? "Settings saved" : "Save settings"}
        </button>
        {saveError && (
          <div className="error-banner" role="alert">
            {saveError}
          </div>
        )}
      </section>
    </>
  );
}
