import { useId, useRef, useState, useEffect } from "react";
import { Play, RotateCcw, Search, Check, ExternalLink } from "lucide-react";
export interface BallDesign {
  id: string;
  name: string;
  top: string;
  bottom: string;
  accent: string;
  mark: string;
  group: "Modern" | "Hisui" | "Anime variant";
  anime: boolean;
  note: string;
  source: string;
}
const modern: [string, string, string, string][] = [
  ["poke", "Poké Ball", "#eb6052", ""],
  ["great", "Great Ball", "#5489d9", "chevrons"],
  ["ultra", "Ultra Ball", "#3c424a", "H"],
  ["master", "Master Ball", "#9d70c0", "M"],
  ["safari", "Safari Ball", "#a3b981", "camo"],
  ["fast", "Fast Ball", "#e88848", "bolt"],
  ["level", "Level Ball", "#48433b", "V"],
  ["lure", "Lure Ball", "#4f9eb6", "V"],
  ["heavy", "Heavy Ball", "#789bb0", "dots"],
  ["love", "Love Ball", "#eaa2c1", "heart"],
  ["friend", "Friend Ball", "#85ba74", "spots"],
  ["moon", "Moon Ball", "#6e91b0", "moon"],
  ["sport", "Sport Ball", "#df7955", "S"],
  ["net", "Net Ball", "#56a7a7", "net"],
  ["dive", "Dive Ball", "#82c7e5", "wave"],
  ["nest", "Nest Ball", "#a5c877", "grass"],
  ["repeat", "Repeat Ball", "#e9a55a", "rings"],
  ["timer", "Timer Ball", "#e4dbb8", "V"],
  ["luxury", "Luxury Ball", "#3e4147", "gold"],
  ["premier", "Premier Ball", "#f3eee0", ""],
  ["dusk", "Dusk Ball", "#62975d", "camo"],
  ["heal", "Heal Ball", "#e8b8d1", "cross"],
  ["quick", "Quick Ball", "#5da5d3", "X"],
  ["cherish", "Cherish Ball", "#c94649", ""],
  ["park", "Park Ball", "#d5b66a", "spots"],
  ["dream", "Dream Ball", "#d49ed1", "wave"],
  ["beast", "Beast Ball", "#5e8fcb", "net"],
  ["strange", "Strange Ball", "#a8d7bd", ""],
];
const confirmed = new Set([
  "poke",
  "great",
  "ultra",
  "master",
  "safari",
  "fast",
  "lure",
  "heavy",
  "moon",
  "net",
  "dive",
  "nest",
  "repeat",
  "timer",
  "luxury",
  "premier",
  "dusk",
  "heal",
  "quick",
  "beast",
]);
export const ballCatalog: BallDesign[] = modern.map(
  ([id, name, top, mark]) => ({
    id,
    name,
    top,
    bottom:
      id === "cherish" ? "#ad424a" : id === "luxury" ? "#373e44" : "#f0ebdc",
    accent: ["ultra", "level", "quick", "luxury", "park", "beast"].includes(id)
      ? "#e9c65c"
      : id === "premier"
        ? "#d56755"
        : id === "master"
          ? "#e7a2d1"
          : "#344859",
    mark,
    group: "Modern",
    anime: confirmed.has(id),
    note:
      id === "nest"
        ? "Green, nature-toned design"
        : id === "poke"
          ? "The classic red-and-white design"
          : id === "master"
            ? "Purple shell with its signature M"
            : "Specialty ball design",
    source: `https://bulbapedia.bulbagarden.net/wiki/${name.replaceAll(" ", "_")}`,
  }),
);
const hisui: [string, string, string, string][] = [
  ["hisui-poke", "Hisuian Poké Ball", "#b67143", ""],
  ["hisui-great", "Hisuian Great Ball", "#638ca3", "chevrons"],
  ["hisui-ultra", "Hisuian Ultra Ball", "#655e43", "H"],
  ["hisui-heavy", "Hisuian Heavy Ball", "#6b7885", "dots"],
  ["feather", "Feather Ball", "#86bbcd", "wing"],
  ["wing", "Wing Ball", "#669daf", "wing"],
  ["jet", "Jet Ball", "#4b7198", "wing"],
  ["leaden", "Leaden Ball", "#626c78", "dots"],
  ["gigaton", "Gigaton Ball", "#454c58", "H"],
  ["origin", "Origin Ball", "#d25a4c", "rings"],
];
ballCatalog.push(
  ...hisui.map(([id, name, top, mark]) => ({
    id,
    name,
    top,
    bottom: "#bca87b",
    accent: "#dacb8c",
    mark,
    group: "Hisui" as const,
    anime: false,
    note: "Historical game design · anime status unverified",
    source: "https://bulbapedia.bulbagarden.net/wiki/Pok%C3%A9_Ball",
  })),
);
const anime: [string, string, string, string, string, string][] = [
  ["gs", "GS Ball", "#d8b64f", "#c8c6b5", "GS", "Gold-and-silver mystery ball"],
  [
    "gold",
    "Gold-plated Poké Ball",
    "#e4c15f",
    "#bba34b",
    "gold",
    "Magikarp salesman’s decorated ball",
  ],
  [
    "green",
    "Green Poké Ball",
    "#86b97b",
    "#e1e2bf",
    "grass",
    "Early animated-series green variant",
  ],
  [
    "pikachu",
    "Pikachu’s Poké Ball",
    "#e9bf4c",
    "#eee7cc",
    "bolt",
    "Lightning-marked individual ball",
  ],
  [
    "mewtwo",
    "Mewtwo Ball",
    "#766c91",
    "#9a8da9",
    "eye",
    "Eye-marked movie design",
  ],
  ["dark", "Dark Ball", "#484659", "#64576a", "dark", "Movie-exclusive design"],
  [
    "crystal",
    "Crystal Poké Ball",
    "#b9d6df",
    "#dfedf0",
    "crystal",
    "Imagined crystalline movie variant",
  ],
  [
    "lake",
    "Lake Ball",
    "#729fbc",
    "#e9e1bc",
    "fish",
    "Seaking competition design",
  ],
  [
    "sam",
    "Sammy’s old ball",
    "#9f9e87",
    "#b39e79",
    "knob",
    "Old-fashioned movie design",
  ],
  [
    "stone",
    "Giant stone ball",
    "#9c9980",
    "#b4b095",
    "stone",
    "Ancient Claydol containment design",
  ],
  [
    "rocket",
    "Team Rocket Ball",
    "#6d6382",
    "#dbd0ce",
    "R",
    "Rocket Prize Master design",
  ],
  [
    "battle-park",
    "Battle Park ball",
    "#c46d59",
    "#eee2c7",
    "BP",
    "Marked rental-ball variant",
  ],
  [
    "fishing",
    "Fishing Poké Ball",
    "#be6e5d",
    "#ebe3cf",
    "fish",
    "Marked fishing-contest variant",
  ],
  [
    "race",
    "Catch Race ball",
    "#75b9d0",
    "#e7e2c5",
    "gold",
    "Blue-and-white film variant",
  ],
  [
    "ancient",
    "Ancient Poké Ball",
    "#535763",
    "#b49b6b",
    "ancient",
    "Horizons-era historical design",
  ],
  [
    "diamond",
    "Diamond-studded ball",
    "#dbbca3",
    "#e4dbc9",
    "crystal",
    "Decorated animated-series variant",
  ],
  [
    "pia",
    "PIA-marked ball",
    "#cc7b6d",
    "#e5e1cf",
    "PIA",
    "Nurse Joy’s marked variant",
  ],
  [
    "lokoko",
    "Lokoko’s old ball",
    "#b28d68",
    "#b7a17a",
    "knob",
    "Older animated-series ball",
  ],
  [
    "heroes",
    "Annie & Oakley ball",
    "#526e92",
    "#d0ced1",
    "cross",
    "Movie-specific marked variant",
  ],
  [
    "dynamax",
    "Dynamaxed Poké Ball",
    "#da6578",
    "#e7a9ba",
    "cloud",
    "Enlarged battle transformation",
  ],
];
ballCatalog.push(
  ...anime.map(([id, name, top, bottom, mark, note]) => ({
    id,
    name,
    top,
    bottom,
    accent:
      id === "gs" || id === "gold" || id === "ancient" ? "#e3c876" : "#344859",
    mark,
    group: "Anime variant" as const,
    anime: true,
    note,
    source:
      id === "gs"
        ? "https://bulbapedia.bulbagarden.net/wiki/GS_Ball"
        : id === "dark"
          ? "https://bulbapedia.bulbagarden.net/wiki/Dark_Ball"
          : "https://bulbapedia.bulbagarden.net/wiki/Pok%C3%A9_Ball#Other_variants",
  })),
);
export function BallIcon({
  ball,
  className = "",
}: {
  ball: BallDesign;
  className?: string;
}) {
  const id = useId().replaceAll(":", "");
  const mark = ball.mark;
  return (
    <svg
      className={`ball-icon ${className}`}
      viewBox="0 0 100 100"
      role="img"
      aria-label={ball.name}
    >
      <defs>
        <clipPath id={`clip${id}`}>
          <circle cx="50" cy="50" r="43" />
        </clipPath>
        <radialGradient id={`shine${id}`} cx="30%" cy="20%" r="90%">
          <stop stopColor="#ffffff" stopOpacity=".8" />
          <stop offset=".45" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#142838" stopOpacity=".75" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="53" r="44" fill="#263f4e" opacity=".17" />
      <g clipPath={`url(#clip${id})`}>
        <path d="M5 5h90v45H5z" fill={ball.top} />
        <path d="M5 50h90v45H5z" fill={ball.bottom} />
        {["H", "chevrons", "V", "X", "wing"].includes(mark) && (
          <path
            d={
              mark === "H"
                ? "M24 0v31h9V0M66 0v31h9V0M28 18h44"
                : mark === "X"
                  ? "M10 0l80 65M90 0L10 65"
                  : mark === "wing"
                    ? "M8 14l25 15-14 4 23 9M92 14L67 29l14 4-23 9"
                    : mark === "chevrons"
                      ? "M10 4l22 12-10 26M90 4L68 16l10 26"
                      : "M15 3l35 32L85 3"
            }
            fill="none"
            stroke={mark === "chevrons" ? "#dc6558" : ball.accent}
            strokeWidth={mark === "H" ? 9 : 7}
          />
        )}{" "}
        {["spots", "dots", "camo", "grass"].includes(mark) &&
          [
            [-21, 18],
            [20, 22],
            [-31, 36],
            [30, 36],
            [0, 9],
          ].map(([x, y], i) => (
            <ellipse
              key={i}
              cx={50 + x}
              cy={y}
              rx={mark === "camo" ? 10 : 5}
              ry={mark === "grass" ? 12 : mark === "camo" ? 7 : 5}
              transform={
                mark === "grass"
                  ? `rotate(${i % 2 ? 30 : -30} ${50 + x} ${y})`
                  : undefined
              }
              fill={mark === "spots" ? "#dc7763" : ball.accent}
              opacity={mark === "camo" ? 0.55 : 1}
            />
          ))}
        {mark === "heart" && (
          <path
            d="M50 37C25 21 33 7 44 13l6 6 6-6c12-6 20 8-6 24"
            fill="#f8e8e0"
          />
        )}
        {mark === "moon" && (
          <path d="M57 9a15 15 0 1 0 10 23A13 13 0 0 1 57 9" fill="#ead46e" />
        )}
        {mark === "bolt" && (
          <path
            d="M57 5L37 25h12l-7 19L65 20H52z"
            fill="#f3d665"
            stroke="#766738"
            strokeWidth="1"
          />
        )}
        {["net", "crystal", "stone"].includes(mark) && (
          <g
            stroke={ball.accent}
            opacity=".6"
            strokeWidth={mark === "stone" ? 2 : 1.6}
          >
            {[10, 25, 40, 55, 70, 85].map((x) => (
              <path key={x} d={`M${x} 0l-30 50M${x} 0l30 50`} fill="none" />
            ))}
          </g>
        )}
        {["wave", "rings", "cloud"].includes(mark) && (
          <g fill="none" stroke={ball.accent} strokeWidth="4" opacity=".8">
            {[18, 31, 43].map((y) => (
              <path key={y} d={`M8 ${y}q14-13 28 0t28 0t28 0`} />
            ))}
          </g>
        )}
        {mark === "cross" && (
          <path d="M45 7h10v10h10v9H55v11H45V26H35v-9h10z" fill={ball.accent} />
        )}{" "}
        {mark === "fish" && (
          <path
            d="M30 22q16-17 32 0l13-10v23L62 25q-16 16-32-3"
            fill={ball.accent}
          />
        )}{" "}
        {mark === "eye" && (
          <>
            <path d="M25 25q25-25 50 0-25 25-50 0" fill="#eee5e6" />
            <ellipse cx="50" cy="25" rx="7" ry="12" fill="#645579" />
          </>
        )}
        {mark === "dark" && (
          <path
            d="M20 10l14 32M80 10L66 42M50 0v35"
            stroke="#b06592"
            strokeWidth="7"
          />
        )}
        {mark === "gold" && (
          <>
            <path
              d="M5 12h90M5 40h90M5 60h90"
              stroke="#e8c872"
              strokeWidth="4"
            />
            <circle cx="50" cy="21" r="5" fill="#e8c872" />
          </>
        )}
        {mark === "ancient" && (
          <>
            <circle
              cx="50"
              cy="24"
              r="15"
              fill="none"
              stroke="#c5a56c"
              strokeWidth="7"
            />
            <path d="M27 5v35M73 5v35" stroke="#c5a56c" strokeWidth="5" />
          </>
        )}
        {["M", "S", "R", "BP", "PIA", "GS", "knob"].includes(mark) && (
          <text
            x="50"
            y="33"
            textAnchor="middle"
            fontFamily="monospace"
            fontWeight="bold"
            fontSize={mark.length > 1 ? 19 : 25}
            fill={mark === "M" ? "#f3e7ef" : ball.accent}
          >
            {mark === "knob" ? "▰" : mark}
          </text>
        )}
        <path d="M4 46Q50 60 96 46" fill="none" stroke={ball.accent} strokeWidth="8" />
        <circle cx="50" cy="50" r="43" fill={`url(#shine${id})`} />
      </g>
      <circle
        cx="50"
        cy="50"
        r="43"
        fill="none"
        stroke="#2d4350"
        strokeWidth="3"
      />
      <ellipse cx="31" cy="23" rx="16" ry="7" transform="rotate(-30 31 23)" fill="white" opacity=".5" />
      <circle
        cx="50"
        cy="50"
        r="13"
        fill={ball.accent}
        stroke="#2d4350"
        strokeWidth="2"
      />
      <circle cx="50" cy="50" r="8.5" fill="#f4eddb" />
      <circle cx="48" cy="48" r="4.5" fill="#fffaf0" opacity=".8" />
    </svg>
  );
}
export default function PokeBalls() {
  const [selected, setSelected] = useState(ballCatalog[0]),
    [query, setQuery] = useState(""),
    [group, setGroup] = useState("All"),
    [playing, setPlaying] = useState(false),
    [seq, setSeq] = useState(0),
    [picked, setPicked] = useState(
      () => localStorage.getItem("rematch-ball") ?? "poke",
    );
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  function play() {
    if (timer.current) clearTimeout(timer.current);
    setPlaying(true);
    setSeq(seq + 1);
    timer.current = setTimeout(() => setPlaying(false), 4800);
  }
  const filtered = ballCatalog.filter(
    (b) =>
      (group === "All" ||
        (group === "Anime" && b.anime) ||
        b.group === group) &&
      `${b.name} ${b.note}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <>
      <section className="page-heading">
        <div>
          <span className="eyebrow">EVERY ADVENTURE STARTS WITH A BALL</span>
          <h1>A whole world to catch.</h1>
          <p>
            {ballCatalog.length} illustrated designs: modern, Hisui, and notable
            animated-series variants.
          </p>
        </div>
      </section>
      <section className="ball-showcase">
        <div
          className={`ball-animation-stage ${playing ? "capture-playing" : ""}`}
          key={seq}
          style={{ "--ball-glow": selected.top } as React.CSSProperties}
        >
          <div className="ball-orbit orbit-a" />
          <div className="ball-orbit orbit-b" />
          <img
            className="ball-target"
            src="/sprites/25.gif"
            alt="Pikachu animation target"
          />
          <div className="ball-capture-beam" />
          <div className="showcase-ball">
            <div className="capture-ball-interior" />
            <div className="capture-shell shell-bottom"><BallIcon ball={selected} /></div>
            <div className="capture-shell shell-top"><BallIcon ball={selected} /></div>
          </div>
          <div className="ball-head-impact" />
          {Array.from({ length: 8 }, (_, i) => (
            <i
              className="ball-spark"
              key={i}
              style={{ "--spark": i } as React.CSSProperties}
            />
          ))}
          <span className="ball-animation-label">
            {playing ? "CAPTURE SEQUENCE" : "ILLUSTRATED BALL ARCHIVE"}
          </span>
        </div>
        <div className="ball-showcase-info">
          <span className="eyebrow">
            {selected.group.toUpperCase()} ·{" "}
            {selected.anime ? "ANIME APPEARANCE" : "GAME DESIGN"}
          </span>
          <h2>{selected.name}</h2>
          <p>{selected.note}</p>
          <div className="ball-showcase-actions">
            <button
              className="primary-button"
              onClick={play}
              disabled={playing}
            >
              <Play size={17} /> {playing ? "Capturing…" : "Play capture"}
            </button>
            <button
              className="secondary-button"
              onClick={() => {
                localStorage.setItem("rematch-ball", selected.id);
                setPicked(selected.id);
              }}
            >
              {picked === selected.id ? (
                <Check size={16} />
              ) : (
                <RotateCcw size={16} />
              )}{" "}
              {picked === selected.id
                ? "Entrance ball selected"
                : "Use for gym entrance"}
            </button>
          </div>
          <p className="ball-lore-note">
            Stylized animation preview. It does not apply a catch rate, alter
            battle results, or reproduce special story powers.
          </p>
          <a
            className="text-button"
            href={selected.source}
            target="_blank"
            rel="noreferrer"
          >
            Design reference <ExternalLink size={13} />
          </a>
        </div>
      </section>
      <div className="toolbar">
        <div className="search-field">
          <Search size={17} />
          <input
            aria-label="Search Poké Balls"
            placeholder="Search basic, green, gold, Master…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="ball-filter-tabs">
          {["All", "Anime", "Modern", "Hisui", "Anime variant"].map((g) => (
            <button
              key={g}
              className={group === g ? "selected" : ""}
              onClick={() => setGroup(g)}
            >
              {g}
            </button>
          ))}
        </div>
      </div>
      <div className="ball-grid">
        {filtered.map((ball) => (
          <button
            key={ball.id}
            className={`ball-card ${selected.id === ball.id ? "selected" : ""}`}
            onClick={() => {
              setSelected(ball);
              setPlaying(false);
              if (timer.current) clearTimeout(timer.current);
            }}
          >
            <BallIcon ball={ball} />
            <strong>{ball.name}</strong>
            <span>{ball.group}</span>
            {ball.anime && <small>ANIME</small>}
          </button>
        ))}
      </div>
      <div className="ball-archive-note">
        Anime appearances are marked when verified. Historical game designs and
        cosmetic anime variants are kept distinct. This archive covers standard
        types and notable variants; one-off decorations are not an exhaustive
        category.
      </div>
    </>
  );
}
