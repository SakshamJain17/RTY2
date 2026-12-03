import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX, SkipForward, Play } from "lucide-react";
import { BallIcon, ballCatalog } from "./PokeBalls";
const PATH = [
  [24.5, 82],
  [24.5, 75],
  [24.5, 65],
  [24.5, 55],
  [24.5, 47],
  [35, 47],
  [50, 47],
  [50, 35],
  [50, 22],
  [50, 15],
];
const TREES = [
  [-15, -30],
  [-8, -28],
  [-1, -30],
  [6, -28],
  [13, -30],
  [20, -28],
  [68, -30],
  [75, -28],
  [82, -30],
  [89, -28],
  [96, -30],
  [-20, -5],
  [-20, 5],
  [-20, 15],
  [-13, 10],
  [96, -5],
  [96, 5],
  [103, 10],
  [35, 34],
  [43, 32],
  [51, 34],
  [59, 32],
  [67, 34],
  [75, 32],
  [-2, 5],
  [97, 5],
  [95, 18],
  [5, 25],
];
export default function GymIntro({ onEnter }: { onEnter: () => void }) {
  const entranceBall =
    ballCatalog.find((b) => b.id === localStorage.getItem("rematch-ball")) ??
    ballCatalog[0];
  const [walking, setWalking] = useState(false);
  const [closing, setClosing] = useState(false);
  const [muted, setMuted] = useState(false);
  const [catching, setCatching] = useState(false);
  const trainer = useRef<HTMLDivElement>(null),
    shadow = useRef<HTMLDivElement>(null),
    scene = useRef<HTMLDivElement>(null);
  const trees = useRef<(HTMLDivElement | null)[]>([]);
  const audio = useRef<AudioContext | null>(null);
  const musicTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const complete = () => {
    if (musicTimer.current) clearInterval(musicTimer.current);
    audio.current?.close().catch(() => {});
    onEnter();
  };
  useEffect(
    () => () => {
      if (musicTimer.current) clearInterval(musicTimer.current);
      audio.current?.close().catch(() => {});
    },
    [],
  );
  function playMusic() {
    try {
      const ctx = new AudioContext();
      audio.current = ctx;
      const gain = ctx.createGain();
      gain.gain.value = 0.045;
      gain.connect(ctx.destination);
      // Original short adventure melody synthesized locally; no copyrighted recording.
      const notes = [
        523.25, 659.25, 783.99, 659.25, 698.46, 880, 783.99, 659.25, 587.33,
        698.46, 880, 1046.5, 987.77, 783.99, 659.25, 587.33,
      ];
      let n = 0;
      const tick = () => {
        if (ctx.state === "closed") return;
        const osc = ctx.createOscillator(),
          env = ctx.createGain();
        osc.type = "square";
        osc.frequency.value = notes[n++ % notes.length];
        env.gain.setValueAtTime(0.6, ctx.currentTime);
        env.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
        osc.connect(env);
        env.connect(gain);
        osc.start();
        osc.stop(ctx.currentTime + 0.22);
      };
      tick();
      musicTimer.current = setInterval(tick, 240);
      void ctx.resume();
    } catch {
      /* Browsers without Web Audio can still enter. */
    }
  }
  function begin() {
    if (walking || catching) return;
    playMusic();
    setCatching(true);
    setTimeout(() => {
      setCatching(false);
      setWalking(true);
    }, 1500);
  }
  useEffect(() => {
    if (!walking) return;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduced) {
      complete();
      return;
    }
    const initialWidth = window.innerWidth,
      initialHeight = window.innerHeight,
      initialScale = Math.min(initialWidth / 800, initialHeight / 533);
    let x = PATH[0][0],
      y = PATH[0][1],
      index = 1,
      last = 0,
      start = 0,
      raf = 0,
      done = false;
    let finishTimer: ReturnType<typeof setTimeout>;
    const frame = (time: number) => {
      if (!start) start = time;
      const dt = Math.min((time - (last || time)) / 1000, 0.05);
      last = time;
      const w = window.innerWidth,
        h = window.innerHeight,
        scale = Math.min(w / 800, h / 533),
        sw = 96 * scale;
      const target = PATH[index] ?? PATH.at(-1)!;
      const dx = target[0] - x,
        dy = target[1] - y,
        dist = Math.hypot(dx, dy);
      const speed = 18 * dt;
      const row =
        Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? 0 : 3) : dx > 0 ? 1 : 2;
      if (dist < speed) {
        x = target[0];
        y = target[1];
        index++;
      } else {
        x += (dx / dist) * speed;
        y += (dy / dist) * speed;
      }
      if (trainer.current) {
        Object.assign(trainer.current.style, {
          width: `${sw}px`,
          height: `${sw}px`,
          backgroundSize: `${sw * 4}px ${sw * 4}px`,
          backgroundPosition: `-${(Math.floor(time / 100) % 4) * sw}px -${row * sw}px`,
          transform: `translate(${(x / 100) * w - sw / 2}px,${(y / 100) * h - sw}px)`,
        });
      }
      if (shadow.current) {
        const px = Math.max(2, Math.floor(sw / 16));
        Object.assign(shadow.current.style, {
          width: `${px * 8}px`,
          height: `${px * 3}px`,
          transform: `translate(${(x / 100) * w - px * 4}px,${(y / 100) * h - px * 1.5}px)`,
        });
      }
      // Preserve the supplied independent tree scaling formula on every resize.
      const tw = 120 * initialScale * (w / initialWidth),
        th = 200 * initialScale * (h / initialHeight);
      trees.current.forEach((el, i) => {
        if (el)
          Object.assign(el.style, {
            width: `${tw}px`,
            height: `${th}px`,
            backgroundSize: `${tw * 4}px ${th}px`,
            backgroundPosition: `-${(i >= 18 ? Math.floor(time / 350) % 4 : i % 4) * tw}px 0`,
            transform: `translate(${(TREES[i][0] / 100) * w}px,${(TREES[i][1] / 100) * h}px)`,
          });
      });
      if (index >= 8 && !done) {
        done = true;
        setClosing(true);
        finishTimer = setTimeout(complete, 1200);
      }
      if (index < PATH.length) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(finishTimer);
    };
  }, [walking]);
  return (
    <div
      className="intro"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Rematch Pokémon gym"
    >
      <div
        className={`town-scene ${walking ? "walking" : ""} ${closing ? "iris-close" : ""}`}
        ref={scene}
      >
        <img
          className="town-background"
          src="/gym/background.png"
          alt="Pixel-art Pokémon town, dock, and gym"
        />
        <div className="town-shade" />
        {TREES.map((_, i) => (
          <div
            key={i}
            className="town-tree"
            ref={(el) => {
              trees.current[i] = el;
            }}
          />
        ))}
        <div className="trainer-shadow" ref={shadow} />
        <div
          className={`town-trainer ${closing ? "trainer-fade" : ""}`}
          ref={trainer}
        />
      </div>
      <div className={`intro-ui ${walking ? "intro-walking" : ""}`}>
        <header className="intro-header">
          <div className="brand">
            <span className="ball-mark" />
            <span>
              rematch<span className="brand-dot">.</span>
            </span>
          </div>
          <button className="glass-button" onClick={complete}>
            <SkipForward size={16} /> Skip intro
          </button>
        </header>
        <div className="intro-copy">
          <span className="eyebrow light">A NEW KIND OF POKÉMON ADVENTURE</span>
          <img
            className="pokemon-logo"
            src="/pokemon-logo.svg"
            alt="Pokémon"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
          <h1>
            Every battle.
            <br />A little <em>smarter.</em>
          </h1>
          <p>
            A Pokémon agent that battles, learns, and comes back ready for the
            rematch.
          </p>
          <button className="enter-button" onClick={begin} disabled={catching}>
            <span
              className={`catch-ball custom-ball ${catching ? "is-catching" : ""}`}
            >
              <BallIcon ball={entranceBall} />
            </span>
            {catching ? "Gotcha! Let’s go…" : "Let’s catch a win"}
            <Play size={18} fill="currentColor" />
          </button>
          <div className="intro-note">
            <Volume2 size={14} /> Tap to play an original adventure tune
          </div>
        </div>
        <div
          className={`intro-encounter ${catching ? "capture-active" : ""}`}
          aria-hidden="true"
        >
          <div className="encounter-tag">A WILD PIKACHU APPEARED!</div>
          <div className="encounter-grass" />
          <img className="capture-pokemon" src="/sprites/25.gif" alt="" />
          <span className="capture-light" />
          <span className="capture-ball catch-ball custom-ball">
            <BallIcon ball={entranceBall} />
          </span>
          <span className="capture-star star-a">✦</span>
          <span className="capture-star star-b">✦</span>
          <span className="capture-star star-c">✦</span>
        </div>
        <div className="intro-footer">
          <span>
            <span className="live-dot" /> REAL BATTLES. LASTING MEMORIES.
          </span>
          <span>FAN-MADE · BUILT FOR THE BUILDATHON</span>
        </div>
      </div>
      {walking && (
        <button className="walking-skip glass-button" onClick={complete}>
          <SkipForward size={16} /> Skip intro
        </button>
      )}
      {walking && (
        <div className="journey-caption">
          <span className="ball-mark" /> Entering the Rematch Gym…
        </div>
      )}
      <button
        className="music-toggle"
        aria-label={muted ? "Unmute music" : "Mute music"}
        onClick={() => {
          setMuted(!muted);
          if (audio.current)
            void (muted ? audio.current.resume() : audio.current.suspend());
        }}
      >
        {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
      </button>
    </div>
  );
}
