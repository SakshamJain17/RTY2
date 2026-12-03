import { useEffect, useRef, useState } from "react";
import { Play, Pause, RotateCcw, Sparkles } from "lucide-react";
import { AttackEffects, type AnimationCue } from "./BattleStage";
export const showcaseAttacks = [
  {
    move: "Fire Spin",
    type: "Fire",
    pokemon: 6,
    name: "Charizard",
    style: "Spiraling flame vortex",
  },
  {
    move: "Flamethrower",
    type: "Fire",
    pokemon: 6,
    name: "Charizard",
    style: "Layered flame jet",
  },
  {
    move: "Hydro Pump",
    type: "Water",
    pokemon: 9,
    name: "Blastoise",
    style: "Pressurized water cannon",
  },
  {
    move: "Surf",
    type: "Water",
    pokemon: 9,
    name: "Blastoise",
    style: "Rolling wave and spray",
  },
  {
    move: "Razor Leaf",
    type: "Grass",
    pokemon: 3,
    name: "Venusaur",
    style: "Leaf blades and crossing slashes",
  },
  {
    move: "Energy Ball",
    type: "Grass",
    pokemon: 3,
    name: "Venusaur",
    style: "Charged orb with orbiting leaves",
  },
  {
    move: "Giga Drain",
    type: "Grass",
    pokemon: 3,
    name: "Venusaur",
    style: "Energy returns to the attacker",
  },
  {
    move: "Thunderbolt",
    type: "Electric",
    pokemon: 25,
    name: "Pikachu",
    style: "Branching lightning discharge",
  },
  {
    move: "Ice Beam",
    type: "Ice",
    pokemon: 131,
    name: "Lapras",
    style: "Crystal beam and ice shards",
  },
  {
    move: "Shadow Ball",
    type: "Ghost",
    pokemon: 94,
    name: "Gengar",
    style: "Orbiting spectral projectile",
  },
  {
    move: "Psychic",
    type: "Psychic",
    pokemon: 65,
    name: "Alakazam",
    style: "Expanding psychic wave",
  },
  {
    move: "Sludge Bomb",
    type: "Poison",
    pokemon: 94,
    name: "Gengar",
    style: "Arcing poison orb",
  },
  {
    move: "Earthquake",
    type: "Ground",
    pokemon: 143,
    name: "Snorlax",
    style: "Ground fracture and debris",
  },
  {
    move: "Dragon Pulse",
    type: "Dragon",
    pokemon: 149,
    name: "Dragonite",
    style: "Dragon-energy pulse train",
  },
  {
    move: "Rock Slide",
    type: "Rock",
    pokemon: 68,
    name: "Machamp",
    style: "Falling rock fragments",
  },
  {
    move: "Air Slash",
    type: "Flying",
    pokemon: 6,
    name: "Charizard",
    style: "Slicing wind blades",
  },
  {
    move: "Close Combat",
    type: "Fighting",
    pokemon: 68,
    name: "Machamp",
    style: "Rapid impact slashes",
  },
  {
    move: "Bullet Punch",
    type: "Steel",
    pokemon: 68,
    name: "Machamp",
    style: "Metallic strike burst",
  },
];
const colors: Record<string, string> = {
  Fire: "#e97b47",
  Water: "#4bbbe4",
  Grass: "#83b75d",
  Electric: "#e2c342",
  Ice: "#8cd3d9",
  Ghost: "#a383d7",
  Psychic: "#d995cb",
  Poison: "#ae87d1",
  Ground: "#b59665",
  Dragon: "#a695da",
  Rock: "#a89a75",
  Flying: "#99c8bb",
  Fighting: "#d6a375",
  Steel: "#a7c0ca",
};
export default function AttackStudio() {
  const [index, setIndex] = useState(0),
    [filter, setFilter] = useState("All"),
    [cue, setCue] = useState<AnimationCue | null>(null),
    [loop, setLoop] = useState(false);
  const serial = useRef(0),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selected = showcaseAttacks[index];
  function play(i = index) {
    if (timer.current) clearTimeout(timer.current);
    const a = showcaseAttacks[i];
    setCue({
      id: ++serial.current,
      kind: "move",
      side: "p1",
      text: `${a.name} used ${a.move}!`,
      type: a.type,
      move: a.move,
      durationMs: 1850,
    });
    timer.current = setTimeout(() => setCue(null), 1900);
  }
  useEffect(() => {
    play(index);
  }, [index]);
  useEffect(() => {
    if (!loop) return;
    const t = setInterval(() => play(index), 2600);
    return () => clearInterval(t);
  }, [loop, index]);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return (
    <>
      <section className="page-heading">
        <div>
          <span className="eyebrow">THE ATTACK ATELIER</span>
          <h1>Feel every move.</h1>
          <p>
            Distinct cinematic effects for battle moves. This is a visual
            preview; live battles use actual simulator events.
          </p>
        </div>
        <Sparkles size={27} className="yellow" />
      </section>
      <div className="attack-studio-types">
        {["All", "Fire", "Water", "Grass", "Electric", "Other"].map((t) => (
          <button
            className={filter === t ? "selected" : ""}
            key={t}
            onClick={() => setFilter(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="attack-studio-grid">
        <section className="attack-preview-panel">
          <div className="attack-preview-heading">
            <h2>{selected.move}</h2>
            <span>{selected.style.toUpperCase()}</span>
          </div>
          <div className={`battle-field ${cue ? `cue-move cue-side-p1` : ""}`}>
            <div className="attack-art-label">
              {selected.name}
              <span>{selected.type.toUpperCase()} · ATTACK PREVIEW</span>
            </div>
            <div className="attack-art-label opponent">
              Gyarados<span>TARGET DUMMY</span>
            </div>
            <div className="pokemon-platform your-platform">
              <img
                className="battle-pokemon your-pokemon"
                src={`/sprites/back/${selected.pokemon}.gif`}
                alt={selected.name}
              />
              <div className="platform-disc" />
            </div>
            <div className="pokemon-platform opponent-platform">
              <img
                className="battle-pokemon opponent-pokemon"
                src="/sprites/130.gif"
                alt="Gyarados target dummy"
              />
              <div className="platform-disc" />
            </div>
            <AttackEffects cue={cue} />
          </div>
          <div className="attack-studio-controls">
            <button className="primary-button" onClick={() => play()}>
              <Play size={17} /> Play attack
            </button>
            <button className="secondary-button" onClick={() => setLoop(!loop)}>
              {loop ? <Pause size={16} /> : <RotateCcw size={16} />}{" "}
              {loop ? "Stop loop" : "Loop preview"}
            </button>
            <p className="attack-studio-note">
              Same animation renderer as live battles. Preview does not deal
              damage or change analytics.
            </p>
          </div>
        </section>
        <aside className="attack-library" aria-label="Attack library">
          {showcaseAttacks
            .map((a, i) => ({ a, i }))
            .filter(
              ({ a }) =>
                filter === "All" ||
                a.type === filter ||
                (filter === "Other" &&
                  !["Fire", "Water", "Grass", "Electric"].includes(a.type)),
            )
            .map(({ a, i }) => (
              <button
                key={a.move}
                className={index === i ? "selected" : ""}
                style={
                  { "--attack-color": colors[a.type] } as React.CSSProperties
                }
                onClick={() => {
                  setIndex(i);
                  if (i === index) play(i);
                }}
              >
                <span />
                <div>
                  <strong>{a.move}</strong>
                  <small>
                    {a.name} · {a.type}
                  </small>
                </div>
                <Play size={14} className="attack-preview-play" />
              </button>
            ))}
        </aside>
      </div>
    </>
  );
}
