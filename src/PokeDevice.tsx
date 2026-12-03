import { useEffect, useRef, useState } from "react";
import {
  X,
  Plus,
  Check,
  Volume2,
  RotateCcw,
  BookOpen,
  Navigation,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
} from "lucide-react";
import type { DexEntry, PokemonAnalytics, BattleRecord } from "../shared/types";
import PokeNav from "./PokeNav";
import { api } from "./api";
export type DeviceKind = "pokedex" | "pokenav";
const names: Record<DeviceKind, string> = {
  pokedex: "Pokédex",
  pokenav: "PokéNav",
};
interface Props {
  pokemon: DexEntry;
  kind?: DeviceKind;
  modal?: boolean;
  analytics?: PokemonAnalytics | null;
  inSquad?: boolean;
  onToggle?: () => void;
  onClose?: () => void;
}
export default function PokeDevice({
  pokemon: p,
  kind = "pokedex",
  modal = false,
  analytics: provided,
  inSquad = false,
  onToggle,
  onClose,
}: Props) {
  const [tab, setTab] = useState("profile"),
    [analytics, setAnalytics] = useState<PokemonAnalytics | null>(
      provided ?? null,
    ),
    [ready, setReady] = useState(false),
    [sequence, setSequence] = useState(0);
  const dialog = useRef<HTMLElement>(null),
    close = useRef<HTMLButtonElement>(null);
  const [speaking, setSpeaking] = useState(false);
  const closeHandler = useRef(onClose);
  closeHandler.current = onClose;
  useEffect(() => {
    setReady(false);
    setTab("profile");
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const t = setTimeout(() => setReady(true), reduced ? 0 : 900);
    return () => clearTimeout(t);
  }, [p.num, kind, sequence]);
  useEffect(() => {
    if (provided !== undefined) {
      setAnalytics(provided);
      return;
    }
    let valid = true;
    setAnalytics(null);
    api<PokemonAnalytics>(`/pokedex/${p.num}/analytics`)
      .then((a) => {
        if (valid) setAnalytics(a);
      })
      .catch(() => {});
    return () => {
      valid = false;
    };
  }, [p.num, provided]);
  useEffect(() => {
    if (!modal) return;
    const previous = document.activeElement as HTMLElement | null;
    close.current?.focus();
    const listener = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeHandler.current?.();
        return;
      }
      if (e.key === "Tab" && dialog.current) {
        const elements = Array.from(
          dialog.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]),a[href],input,select,[tabindex="0"]',
          ),
        ).filter((el) => el.offsetParent !== null);
        const first = elements[0],
          last = elements.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", listener);
    return () => {
      document.removeEventListener("keydown", listener);
      previous?.focus();
    };
  }, [modal]);
  useEffect(
    () => () => {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    },
    [],
  );
  function read() {
    if (!("speechSynthesis" in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const text = `${p.name}. Pokédex number ${p.num}. ${p.types.join(" and ")} type. Height ${p.height} meters. Weight ${p.weight} kilograms. Abilities: ${p.abilities.join(", ")}.`;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.9;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
    setSpeaking(true);
  }
  const body = (
    <section
      ref={dialog}
      className={`poke-device device-${kind} ${ready ? "device-ready" : "device-booting"}`}
      role={modal ? "dialog" : undefined}
      aria-modal={modal ? true : undefined}
      aria-label={`${p.name} ${names[kind]} profile`}
    >
      <div className="device-shell-top">
        <span className="device-lens">
          <i />
        </span>
        <span className="device-led red" />
        <span className="device-led amber" />
        <span className="device-led green" />
        <div className="device-wordmark">
          {names[kind].toUpperCase()}
          <span>REMATCH RESEARCH SYSTEM</span>
        </div>
        <button
          className="device-icon-button"
          aria-label="Replay device opening"
          onClick={() => setSequence(sequence + 1)}
        >
          <RotateCcw size={17} />
        </button>
        {modal && (
          <button
            ref={close}
            className="device-icon-button"
            aria-label="Close Pokémon profile"
            onClick={onClose}
          >
            <X size={21} />
          </button>
        )}
      </div>
      <div className="device-interior" key={`${p.num}-${kind}-${sequence}`}>
        <div className="device-left">
          <div className="device-photo-frame">
            <div className="device-screen">
              <div className="device-scanlines" />
              <span className="screen-registration">
                NO. {String(p.num).padStart(3, "0")}{" "}
                <span>● ARCHIVE ENTRY</span>
              </span>
              <div className="device-pokemon-stage">
                <div className="device-radar" />
                <img
                  src={
                    p.battleReady
                      ? `/sprites/${p.num}.gif`
                      : `/dex/${p.num}.png`
                  }
                  alt={p.name}
                />
              </div>
              <span className="device-screen-name">{p.name.toUpperCase()}</span>
              <span className="screen-scan-status">
                {ready ? "SCAN COMPLETE" : "IDENTIFYING SPECIES…"}
              </span>
            </div>
            <div className="photo-frame-bottom">
              <span />
              <div className="device-speaker">▰ ▰ ▰</div>
            </div>
          </div>
          <div className="device-left-controls">
            <button
              className={`device-speak ${speaking ? "speaking" : ""}`}
              onClick={read}
              aria-label={
                speaking
                  ? "Stop reading Pokémon information"
                  : "Read Pokémon information aloud"
              }
              title="Read profile aloud"
            >
              <Volume2 size={19} />
            </button>
            <span className="device-small-button blue" />
            <span className="device-small-button green" />
            <div className="device-dpad" aria-hidden="true">
              ✚
            </div>
          </div>
          <div className="device-nameplate">
            <span>KANTO ARCHIVE</span>
            <strong>GEN 09 BATTLE DATA</strong>
            <i>◉</i>
          </div>
        </div>
        <div className="device-hinge">
          <i />
          <i />
          <i />
        </div>
        <div className="device-right">
          <div className="device-data-screen">
            <div className="device-screen-header">
              <span>SPECIES DATA</span>
              <span>#{String(p.num).padStart(3, "0")}</span>
            </div>
            <h2>{p.name}</h2>
            <div className="device-types">
              {p.types.map((t) => (
                <span className={`type type-${t.toLowerCase()}`} key={t}>
                  {t}
                </span>
              ))}
            </div>
            <div
              className="device-tabs"
              role="tablist"
              aria-label="Pokémon information"
            >
              {["profile", "stats", "moves", "analytics"].map((t) => (
                <button
                  key={t}
                  role="tab"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                >
                  {t.toUpperCase()}
                </button>
              ))}
            </div>
            <div
              className="device-tab-content"
              role="tabpanel"
              aria-label={`${tab} information`}
            >
              {tab === "profile" && (
                <>
                  <div className="device-readout">
                    <div>
                      <span>HEIGHT</span>
                      <strong>{p.height} m</strong>
                    </div>
                    <div>
                      <span>WEIGHT</span>
                      <strong>{p.weight} kg</strong>
                    </div>
                  </div>
                  <div className="device-info-block">
                    <span>KNOWN ABILITIES</span>
                    <p>{p.abilities.join(" / ")}</p>
                  </div>
                  <div className="device-info-block">
                    <span>BATTLE READINESS</span>
                    <p>
                      {p.battleReady
                        ? "Level 50 curated build available. Add this Pokémon to your three-member squad."
                        : "Archive entry. A curated battle build has not been added for this species."}
                    </p>
                  </div>
                  <div className="device-source">
                    <ShieldCheck size={13} /> Simulator data · no invented field
                    sightings
                  </div>
                </>
              )}
              {tab === "stats" && (
                <>
                  <div className="device-stat-heading">
                    BASE STAT DISTRIBUTION
                  </div>
                  {Object.entries(p.stats).map(([key, value]) => (
                    <div className="device-stat-row" key={key}>
                      <span>
                        {
                          {
                            hp: "HP",
                            atk: "ATTACK",
                            def: "DEFENSE",
                            spa: "SP. ATK",
                            spd: "SP. DEF",
                            spe: "SPEED",
                          }[key]
                        }
                      </span>
                      <strong>{value}</strong>
                      <div>
                        <i style={{ width: `${(value / 255) * 100}%` }} />
                      </div>
                    </div>
                  ))}
                  <div className="device-stat-total">
                    BASE STAT TOTAL{" "}
                    <strong>
                      {Object.values(p.stats).reduce((n, s) => n + s, 0)}
                    </strong>
                  </div>
                  <p className="device-help">
                    Base stats describe the species. Actual battle stats depend
                    on level, nature, EVs, and IVs.
                  </p>
                </>
              )}
              {tab === "moves" && (
                <>
                  <div className="device-stat-heading">
                    CURATED BATTLE LOADOUT
                  </div>
                  {p.moves.length ? (
                    p.moves.map((move, i) => (
                      <div className="device-move-row" key={move}>
                        <span>0{i + 1}</span>
                        <strong>{move}</strong>
                        <span>READY</span>
                      </div>
                    ))
                  ) : (
                    <p className="device-help">
                      No battle loadout is registered for this archive entry.
                    </p>
                  )}
                  <p className="device-help">
                    The harness checks current PP and disabled moves before
                    acting.
                  </p>
                </>
              )}
              {tab === "analytics" && (
                <>
                  <div className="device-stat-heading">
                    YOUR WORKSPACE · OBSERVED RESULTS
                  </div>
                  <div className="device-analytics-grid">
                    {[
                      ["BATTLES", analytics?.battles],
                      ["TEAM WINS", analytics?.wins],
                      ["MOVES USED", analytics?.moveUses],
                      ["OBSERVATIONS", analytics?.observations],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <strong>{value ?? "—"}</strong>
                        <span>{label}</span>
                      </div>
                    ))}
                  </div>
                  <div className="device-info-block">
                    <span>AVERAGE OBSERVED DAMAGE</span>
                    <p>
                      {analytics?.averageDamage == null
                        ? "No clean damage samples yet."
                        : `${analytics.averageDamage.toFixed(1)}% HP per observed hit`}
                    </p>
                  </div>
                  <p className="device-help">
                    Team wins count squad membership. Damage observations are
                    contextual, not guaranteed predictions.
                  </p>
                </>
              )}
            </div>
          </div>
          <div className="device-keypad" aria-hidden="true">
            {Array.from({ length: 10 }, (_, i) => (
              <i key={i} />
            ))}
          </div>
          <div className="device-bottom-controls">
            <span className="device-footer-label">
              MEMORY LINK <i /> ONLINE
            </span>
            {p.battleReady && onToggle && (
              <button
                className={`device-squad-button ${inSquad ? "in-squad" : ""}`}
                onClick={onToggle}
              >
                {inSquad ? <Check size={15} /> : <Plus size={15} />}{" "}
                {inSquad ? "IN YOUR SQUAD · REMOVE" : "ADD TO SQUAD"}
              </button>
            )}
          </div>
          <a
            className="device-official-link"
            href={`https://www.pokemon.com/us/pokedex/${p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
            target="_blank"
            rel="noreferrer"
          >
            OPEN OFFICIAL SPECIES RECORD
          </a>
        </div>
        <div className="device-cover">
          <span className="device-cover-ball">◉</span>
          <span>{names[kind].toUpperCase()}</span>
        </div>
        <div className="device-boot-overlay">
          {names[kind].toUpperCase()}
          <span>INITIALIZING RESEARCH TERMINAL…</span>
        </div>
      </div>
    </section>
  );
  return modal ? (
    <div className="device-modal-backdrop" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()}>{body}</div>
    </div>
  ) : (
    body
  );
}
export function DeviceLab({
  catalog,
  roster,
  toggle,
  battles = [],
  onBalls,
}: {
  catalog: DexEntry[];
  roster: number[];
  toggle: (n: number) => void;
  battles?: BattleRecord[];
  onBalls?: () => void;
}) {
  const [kind, setKind] = useState<DeviceKind>("pokedex"),
    [num, setNum] = useState(25);
  const p = catalog.find((p) => p.num === num);
  const ready = catalog.filter((p) => p.battleReady);
  const icons = { pokedex: BookOpen, pokenav: Navigation };
  return (
    <>
      <section className="page-heading">
        <div>
          <span className="eyebrow">YOUR POCKET RESEARCH COMPANION</span>
          <h1>Small device. Big discoveries.</h1>
          <p>
            Open a device, inspect a Pokémon, and bring real battle evidence
            into the field.
          </p>
        </div>
      </section>
      <div className="device-lab-toolbar">
        <div className="device-kind-tabs">
          {(Object.keys(names) as DeviceKind[]).map((k) => {
            const Icon = icons[k];
            return (
              <button
                key={k}
                className={kind === k ? "selected" : ""}
                onClick={() => setKind(k)}
              >
                <Icon size={17} />
                {names[k]}
              </button>
            );
          })}
          {onBalls && <button onClick={onBalls}>◉ Poké Balls</button>}
        </div>
        <label>
          SPECIES
          <select
            aria-label="Device Pokémon"
            value={num}
            onChange={(e) => setNum(Number(e.target.value))}
          >
            {ready.map((p) => (
              <option value={p.num} key={p.num}>
                #{String(p.num).padStart(3, "0")} {p.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="device-lab-stage">
        {kind === "pokenav" ? (
          <PokeNav catalog={catalog} battles={battles} />
        ) : p ? (
          <PokeDevice
            key={kind}
            pokemon={p}
            kind={kind}
            inSquad={roster.includes(num)}
            onToggle={() => toggle(num)}
          />
        ) : (
          <p>Loading species archive…</p>
        )}
      </div>
      <div className="device-lab-note">
        <span>01 / OPEN</span>
        <p>
          Hinged hardware, a live species archive, and your own battle evidence.
          Switch devices or replay the opening with the reset control.
        </p>
        <span>02 / DISCOVER</span>
      </div>
    </>
  );
}
