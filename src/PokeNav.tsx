import { useState } from "react";
import {
  Map,
  RotateCcw,
  Swords,
  Star,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Phone,
  Power,
} from "lucide-react";
import type { BattleRecord, DexEntry } from "../shared/types";
const towns = [
  {
    name: "Littleroot",
    x: 30,
    y: 80,
    note: "A quiet starting point in southern Hoenn.",
  },
  {
    name: "Oldale",
    x: 30,
    y: 67,
    note: "A junction north of Littleroot Town.",
  },
  { name: "Petalburg", x: 13, y: 67, note: "Western Hoenn city and Gym stop." },
  { name: "Rustboro", x: 14, y: 37, note: "A city in northwestern Hoenn." },
  {
    name: "Dewford",
    x: 13,
    y: 90,
    note: "An island town in southwestern Hoenn.",
  },
  {
    name: "Slateport",
    x: 48,
    y: 82,
    note: "A coastal port city in southern Hoenn.",
  },
  { name: "Mauville", x: 48, y: 60, note: "A major central Hoenn junction." },
  { name: "Verdanturf", x: 31, y: 60, note: "A town west of Mauville City." },
  { name: "Fallarbor", x: 31, y: 22, note: "A town in northern Hoenn." },
  { name: "Lavaridge", x: 37, y: 39, note: "A town near Mt. Chimney." },
  {
    name: "Fortree",
    x: 63,
    y: 22,
    note: "A northern city known for tree houses.",
  },
  { name: "Lilycove", x: 87, y: 34, note: "A coastal city in eastern Hoenn." },
  { name: "Mossdeep", x: 91, y: 57, note: "An island city in eastern Hoenn." },
  {
    name: "Sootopolis",
    x: 77,
    y: 67,
    note: "A city inside a volcanic crater.",
  },
  {
    name: "Pacifidlog",
    x: 67,
    y: 85,
    note: "A floating town in southern Hoenn.",
  },
  {
    name: "Ever Grande",
    x: 95,
    y: 83,
    note: "The Pokémon League destination in eastern Hoenn.",
  },
];
const roads = [
  [0, 1],
  [1, 2],
  [2, 3],
  [2, 4],
  [1, 5],
  [5, 6],
  [6, 7],
  [7, 3],
  [3, 8],
  [8, 9],
  [9, 6],
  [8, 10],
  [10, 11],
  [11, 12],
  [12, 13],
  [13, 14],
  [14, 15],
  [11, 15],
];
const conditionNames = ["Cool", "Beauty", "Cute", "Smart", "Tough"];
export default function PokeNav({
  catalog,
  battles,
}: {
  catalog: DexEntry[];
  battles: BattleRecord[];
}) {
  const [open, setOpen] = useState(true),
    [seq, setSeq] = useState(0),
    [tab, setTab] = useState<"map" | "rematches" | "condition">("map"),
    [town, setTown] = useState(0),
    [num, setNum] = useState(25),
    [notes, setNotes] = useState<Record<number, number[]>>(() => {
      try {
        return JSON.parse(
          localStorage.getItem("rematch-contest-notes") ?? "{}",
        );
      } catch {
        return {};
      }
    });
  const values = notes[num] ?? [0, 0, 0, 0, 0];
  const ready = catalog.filter((p) => p.battleReady);
  const polygon = values
    .map((v, i) => {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      return `${85 + ((Math.cos(a) * v) / 255) * 58},${75 + ((Math.sin(a) * v) / 255) * 58}`;
    })
    .join(" ");
  function change(i: number, value: number) {
    const updated = {
      ...notes,
      [num]: values.map((v, n) => (n === i ? value : v)),
    };
    setNotes(updated);
    localStorage.setItem("rematch-contest-notes", JSON.stringify(updated));
  }
  return (
    <div
      className={`pokenav-phone ${open ? "phone-open" : "phone-closed"}`}
      key={seq}
    >
      <div className="phone-antenna" />
      <div className="phone-top">
        <div className="phone-speaker" />
        <div className="phone-title">
          POKéNAV <span>HOENN UTILITY SYSTEM</span>
        </div>
        <div className="phone-status">
          <span>▮▮▮ SIGNAL</span>
          <span>LOCAL ARCHIVE ▰</span>
        </div>
        <div className="phone-screen">
          <div className="phone-screen-title">
            {tab === "map"
              ? "HOENN REGION"
              : tab === "rematches"
                ? "TRAINER REMATCHES"
                : "POKéMON CONDITION"}
            <span>◉</span>
          </div>
          <nav className="phone-tabs">
            <button
              className={tab === "map" ? "selected" : ""}
              onClick={() => setTab("map")}
            >
              <Map size={13} />
              MAP
            </button>
            <button
              className={tab === "rematches" ? "selected" : ""}
              onClick={() => setTab("rematches")}
            >
              <Swords size={13} />
              MATCH
            </button>
            <button
              className={tab === "condition" ? "selected" : ""}
              onClick={() => setTab("condition")}
            >
              <Star size={13} />
              COND.
            </button>
          </nav>
          {tab === "map" && (
            <>
              <svg
                viewBox="0 0 300 260"
                className="hoenn-map"
                role="img"
                aria-label="Interactive schematic map of Hoenn"
              >
                <defs>
                  <pattern
                    id="nav-sea"
                    width="12"
                    height="12"
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d="M0 6q3-3 6 0t6 0"
                      fill="none"
                      stroke="#c3e0d0"
                      strokeWidth="1"
                      opacity=".5"
                    />
                  </pattern>
                </defs>
                <rect width="300" height="260" fill="#6dacae" />
                <rect width="300" height="260" fill="url(#nav-sea)" />
                <path
                  d="M15 190V70l20-20 35 5 10-30 55-8 30 23 50-6 36 30-15 40-42 6-20 32-38 4-13 66-42 12-23-27z"
                  fill="#a4be80"
                  stroke="#65835c"
                  strokeWidth="4"
                />
                <path
                  d="M42 90l24-35 18 42 25-46 20 49 15-25 18 27"
                  fill="#7e9b66"
                  stroke="#65835c"
                  strokeWidth="2"
                />
                {roads.map(([a, b], i) => (
                  <line
                    key={i}
                    x1={towns[a].x * 3}
                    y1={towns[a].y * 2.6}
                    x2={towns[b].x * 3}
                    y2={towns[b].y * 2.6}
                    stroke={a === town || b === town ? "#f7dc7c" : "#d6d8aa"}
                    strokeWidth={a === town || b === town ? 4 : 2}
                    strokeDasharray={i > 12 ? "4 3" : undefined}
                  />
                ))}
                {towns.map((t, i) => (
                  <g
                    key={t.name}
                    role="button"
                    tabIndex={0}
                    aria-label={`Select ${t.name}`}
                    onClick={() => setTown(i)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setTown(i);
                      }
                    }}
                  >
                    <circle
                      cx={t.x * 3}
                      cy={t.y * 2.6}
                      r={i === town ? 8 : 5}
                      fill={i === town ? "#ffe793" : "#ecaa65"}
                      stroke="#486c55"
                      strokeWidth="2"
                    />
                    {i === town && (
                      <circle
                        cx={t.x * 3}
                        cy={t.y * 2.6}
                        r="12"
                        fill="none"
                        stroke="#ffe793"
                        strokeWidth="2"
                      />
                    )}
                  </g>
                ))}
              </svg>
              <div className="phone-location">
                <strong>{towns[town].name.toUpperCase()}</strong>
                <p>{towns[town].note}</p>
                <span>SCHEMATIC · NOT LIVE GPS</span>
              </div>
            </>
          )}
          {tab === "rematches" && (
            <div className="phone-rematches">
              <p className="phone-section-note">
                Your actual Rematch workspace records. No invented trainer
                contacts.
              </p>
              {battles.length ? (
                battles.slice(0, 8).map((b) => (
                  <article key={b.id}>
                    <span>☎</span>
                    <div>
                      <strong>{b.config.opponent.toUpperCase()}</strong>
                      <small>
                        {b.turn} TURNS · SEED {b.config.seed}
                      </small>
                    </div>
                    <em>{b.result?.toUpperCase() ?? b.status.toUpperCase()}</em>
                  </article>
                ))
              ) : (
                <div className="phone-empty">
                  <Swords size={25} />
                  <p>
                    No matches recorded.
                    <br />
                    Battle in the arena to add a record.
                  </p>
                </div>
              )}
            </div>
          )}
          {tab === "condition" && (
            <div className="phone-condition">
              <select
                value={num}
                onChange={(e) => setNum(Number(e.target.value))}
                aria-label="Contest notes Pokémon"
              >
                {ready.map((p) => (
                  <option value={p.num} key={p.num}>
                    {p.name}
                  </option>
                ))}
              </select>
              <svg
                viewBox="0 0 170 150"
                role="img"
                aria-label="Trainer-entered contest condition chart"
              >
                {[1, 0.66, 0.33].map((scale) => (
                  <polygon
                    key={scale}
                    points={conditionNames
                      .map((_, i) => {
                        const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
                        return `${85 + Math.cos(a) * 58 * scale},${75 + Math.sin(a) * 58 * scale}`;
                      })
                      .join(" ")}
                    fill="none"
                    stroke="#6e946355"
                  />
                ))}
                <polygon
                  points={polygon}
                  fill="#9fb87088"
                  stroke="#66834a"
                  strokeWidth="2"
                />
                <text x="85" y="11" textAnchor="middle">
                  COOL
                </text>
                <text x="159" y="57" textAnchor="end">
                  BEAUTY
                </text>
                <text x="146" y="139" textAnchor="middle">
                  CUTE
                </text>
                <text x="26" y="139" textAnchor="middle">
                  SMART
                </text>
                <text x="4" y="57">
                  TOUGH
                </text>
              </svg>
              {conditionNames.map((name, i) => (
                <label key={name}>
                  {name}
                  <input
                    aria-label={`${name} contest note`}
                    type="range"
                    min="0"
                    max="255"
                    value={values[i]}
                    onChange={(e) => change(i, Number(e.target.value))}
                  />
                  <strong>{values[i]}</strong>
                </label>
              ))}
              <p className="phone-section-note">
                Trainer-entered notes, stored in this browser. Contest mechanics
                are not simulated.
              </p>
            </div>
          )}
        </div>
        <div className="phone-screen-bezel">POKéMON NAVIGATOR</div>
      </div>
      <div className="phone-hinge">
        <i />
        <i />
      </div>
      <div className="phone-bottom">
        <div className="phone-bottom-top">
          <button
            className="phone-action"
            aria-label="Previous map location"
            onClick={() => setTown((town + towns.length - 1) % towns.length)}
          >
            <ChevronLeft size={22} />
          </button>
          <button
            className="phone-ok"
            onClick={() =>
              setTab(
                tab === "map"
                  ? "rematches"
                  : tab === "rematches"
                    ? "condition"
                    : "map",
              )
            }
          >
            OK
          </button>
          <button
            className="phone-action"
            aria-label="Next map location"
            onClick={() => setTown((town + 1) % towns.length)}
          >
            <ChevronRight size={22} />
          </button>
        </div>
        <div className="phone-keypad">
          {["1", "2 ABC", "3 DEF", "4 GHI", "5 JKL", "6 MNO"].map((n, i) => (
            <button
              key={n}
              aria-label={`Open ${["map", "rematches", "condition"][i % 3]} screen`}
              onClick={() =>
                setTab((["map", "rematches", "condition"] as const)[i % 3])
              }
            >
              {n}
            </button>
          ))}
        </div>
        <div className="phone-bottom-actions">
          <button
            aria-label="Replay PokéNav opening"
            onClick={() => {
              setOpen(true);
              setSeq(seq + 1);
            }}
          >
            <RotateCcw size={15} />
          </button>
          <span>POKéNAV · HOENN</span>
          <button
            aria-label={open ? "Close PokéNav flap" : "Open PokéNav flap"}
            onClick={() => setOpen(!open)}
          >
            <Power size={16} />
          </button>
        </div>
      </div>
      <div className="phone-flap-cover">
        <span>◉</span>
        <strong>POKéNAV</strong>
        <small>HOENN NAVIGATOR</small>
      </div>
      <button className="phone-flap-toggle" onClick={() => setOpen(true)}>
        Open PokéNav
      </button>
    </div>
  );
}
