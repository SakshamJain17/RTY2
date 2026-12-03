import { useEffect, useRef } from "react";
import type { AnimationCue } from "./BattleStage";
const palettes: Record<string, [string, string, string]> = {
  Fire: ["#ff6633", "#ffd45f", "#ffeed0"],
  Water: ["#42acff", "#7de5ff", "#e2faff"],
  Grass: ["#5bbd57", "#bce975", "#eefcc2"],
  Electric: ["#f9cd36", "#fff297", "#ffffff"],
  Ice: ["#75ddf1", "#b4f4ff", "#fff"],
  Poison: ["#9260df", "#d39aff", "#f1d0ff"],
  Ghost: ["#7850d9", "#ae8bff", "#e5d9ff"],
  Psychic: ["#db78df", "#ffb0e7", "#ffe3f6"],
  Dark: ["#695a9c", "#baa0e7", "#e1d8ff"],
  Dragon: ["#9275ee", "#cbb2ff", "#f5eaff"],
  Ground: ["#a88350", "#dcc188", "#fff0c5"],
  Rock: ["#a99a77", "#d7cba6", "#f5e9c8"],
  Fighting: ["#f6ad69", "#ffd299", "#fff3df"],
  Steel: ["#9abbcc", "#d8edf4", "#fff"],
  Flying: ["#a9d9d0", "#e3f9ef", "#fff"],
  Normal: ["#c2d6e0", "#f1e9c9", "#fff"],
};
const clamp = (n: number) => Math.max(0, Math.min(1, n));
export default function CinematicAttack({ cue }: { cue: AnimationCue }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const parent = el.parentElement!;
    let w = 0,
      h = 0,
      raf = 0,
      start = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const measure = () => {
      const r = parent.getBoundingClientRect();
      w = r.width;
      h = r.height;
      el.width = w * dpr;
      el.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(parent);
    const type = cue.type;
    const colors = palettes[type] ?? palettes.Normal;
    const move = cue.move ?? "";
    const duration = cue.durationMs ?? 1100;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const rng = (n: number) => {
      const x = Math.sin((n + cue.id * 17) * 127.1) * 43758.5453;
      return x - Math.floor(x);
    };
    const stage = el.closest(".battle-field");
    const attacker = stage?.querySelector<HTMLElement>(
      cue.side === "p1" ? ".your-pokemon" : ".opponent-pokemon",
    );
    const victim = stage?.querySelector<HTMLElement>(
      cue.side === "p1" ? ".opponent-pokemon" : ".your-pokemon",
    );
    const box = parent.getBoundingClientRect(),
      ab = attacker?.getBoundingClientRect(),
      vb = victim?.getBoundingClientRect();
    const origin = {
      x: ab
        ? ab.left - box.left + ab.width * (cue.side === "p1" ? 0.68 : 0.3)
        : w * 0.25,
      y: ab ? ab.top - box.top + ab.height * 0.37 : h * 0.5,
    };
    const destination = {
      x: vb ? vb.left - box.left + vb.width * 0.5 : w * 0.75,
      y: vb ? vb.top - box.top + vb.height * 0.57 : h * 0.43,
    };
    const point = (u: number, offset = 0) => ({
      x: origin.x + (destination.x - origin.x) * u,
      y: origin.y + (destination.y - origin.y) * u + offset,
    });
    let struck = false;
    function glow(x: number, y: number, r: number, color: string, alpha = 1) {
      ctx!.save();
      ctx!.globalAlpha = clamp(alpha);
      const gradient = ctx!.createRadialGradient(x, y, 0, x, y, r);
      gradient.addColorStop(0, color);
      gradient.addColorStop(0.2, color + "dd");
      gradient.addColorStop(1, color + "00");
      ctx!.fillStyle = gradient;
      ctx!.beginPath();
      ctx!.arc(x, y, r, 0, Math.PI * 2);
      ctx!.fill();
      ctx!.restore();
    }
    function orb(x: number, y: number, r: number, color: string, alpha = 1) {
      ctx!.globalAlpha = clamp(alpha);
      ctx!.fillStyle = color;
      ctx!.beginPath();
      ctx!.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2);
      ctx!.fill();
      ctx!.globalAlpha = 1;
    }
    function ring(
      x: number,
      y: number,
      r: number,
      color: string,
      alpha = 1,
      ratio = 0.55,
    ) {
      ctx!.save();
      ctx!.globalAlpha = clamp(alpha);
      ctx!.strokeStyle = color;
      ctx!.lineWidth = 2;
      ctx!.shadowColor = color;
      ctx!.shadowBlur = 12;
      ctx!.beginPath();
      ctx!.ellipse(
        x,
        y,
        Math.max(1, r),
        Math.max(1, r * ratio),
        -0.2,
        0,
        Math.PI * 2,
      );
      ctx!.stroke();
      ctx!.restore();
    }
    function leaf(
      x: number,
      y: number,
      size: number,
      angle: number,
      alpha: number,
    ) {
      ctx!.save();
      ctx!.translate(x, y);
      ctx!.rotate(angle);
      ctx!.globalAlpha = clamp(alpha);
      ctx!.shadowBlur = 8;
      ctx!.shadowColor = "#b3ed6f";
      const g = ctx!.createLinearGradient(-size, 0, size, 0);
      g.addColorStop(0, "#35844a");
      g.addColorStop(0.5, "#d2f591");
      g.addColorStop(1, "#6ec260");
      ctx!.fillStyle = g;
      ctx!.beginPath();
      ctx!.moveTo(-size, 0);
      ctx!.quadraticCurveTo(0, -size * 0.75, size, 0);
      ctx!.quadraticCurveTo(0, size * 0.75, -size, 0);
      ctx!.fill();
      ctx!.strokeStyle = "#edfbc7";
      ctx!.lineWidth = 1;
      ctx!.beginPath();
      ctx!.moveTo(-size * 0.7, 0);
      ctx!.lineTo(size * 0.8, 0);
      ctx!.stroke();
      ctx!.restore();
    }
    function slash(
      x: number,
      y: number,
      size: number,
      angle: number,
      color: string,
      alpha: number,
    ) {
      ctx!.save();
      ctx!.translate(x, y);
      ctx!.rotate(angle);
      ctx!.globalAlpha = clamp(alpha);
      ctx!.shadowBlur = 16;
      ctx!.shadowColor = color;
      ctx!.fillStyle = color;
      ctx!.beginPath();
      ctx!.moveTo(-size, -size * 0.1);
      ctx!.quadraticCurveTo(0, -size * 0.35, size, 0);
      ctx!.quadraticCurveTo(0, size * 0.12, -size, -size * 0.1);
      ctx!.fill();
      ctx!.restore();
    }
    const frame = (time: number) => {
      if (!start) start = time;
      const t = clamp((time - start) / duration);
      ctx.clearRect(0, 0, w, h);
      if (reduced) {
        if (t < 0.8) {
          const p = point(1);
          ring(p.x, p.y, 30, colors[0], 0.6);
        }
        if (t < 1) raf = requestAnimationFrame(frame);
        return;
      }
      const fade = clamp(t * 8) * clamp((1 - t) * 5);
      const charge = point(0),
        target = point(1);
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      glow(
        charge.x,
        charge.y,
        25 + Math.sin(t * Math.PI) * 28,
        colors[1],
        fade * 0.6,
      );
      const effectType = move === "Grass Knot" ? "Ground" : type;
      if (effectType === "Fire") {
        const vortex = move === "Fire Spin";
        const count = vortex ? 100 : 75;
        for (let i = 0; i < count; i++) {
          const phase = (t * 1.8 + i / count) % 1;
          const reach = clamp(t * 2.4 - 0.25);
          if (phase > reach) continue;
          const p = point(phase);
          const angle = i * 2.4 + t * 18;
          const radius =
            (vortex ? 16 + phase * 50 : 7 + phase * 26) *
            (Math.sin(t * Math.PI) * 0.7 + 0.4);
          const x = p.x + Math.cos(angle) * radius,
            y = p.y + Math.sin(angle) * radius * 0.65;
          const size = (3 + rng(i) * 8) * (1 + phase * 1.5);
          const alpha = fade * (0.3 + rng(i + 3) * 0.6);
          glow(x, y, size * 2, colors[i % 3], alpha * 0.65);
          orb(x, y, size, colors[i % 3], alpha);
          if (i % 7 === 0)
            orb(x - size * 0.4, y - size * 0.3, size * 0.4, "#fff6bf", alpha);
        }
        if (vortex)
          for (let j = 0; j < 7; j++) {
            const p = point(clamp(t * 1.7 - j * 0.08));
            ring(p.x, p.y, 15 + j * 10, colors[j % 2], fade * 0.7, 0.75);
          }
      } else if (effectType === "Water") {
        const surf = move === "Surf" || move === "Waterfall";
        const reach = clamp(t * 2.1 - 0.15);
        for (let j = 0; j < 9; j++) {
          ctx.beginPath();
          const a = point(0);
          ctx.moveTo(a.x, a.y);
          for (let u = 0; u < reach; u += 0.018) {
            const p = point(
              u,
              Math.sin(u * 22 - t * 15 + j * 0.7) * (surf ? 16 : 5) +
                (j - 4) * (surf ? 7 : 2.5),
            );
            ctx.lineTo(p.x, p.y);
          }
          ctx.strokeStyle = colors[j % 3];
          ctx.lineWidth = surf ? 7 : 4;
          ctx.globalAlpha = fade * (j % 3 === 0 ? 0.85 : 0.4);
          ctx.shadowColor = colors[1];
          ctx.shadowBlur = 12;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
        for (let j = 0; j < 10; j++) {
          const u = (t * 1.3 + j * 0.09) % 1;
          if (u > reach) continue;
          const p = point(u);
          ring(
            p.x,
            p.y,
            10 + u * (surf ? 70 : 25),
            colors[j % 3],
            fade * 0.6,
            0.8,
          );
        }
        for (let i = 0; i < 65; i++) {
          const u = (t * 2 + rng(i)) % 1;
          if (u > reach) continue;
          const p = point(u);
          const ang = rng(i + 4) * Math.PI * 2,
            r = (5 + u * 55) * rng(i + 8);
          orb(
            p.x + Math.cos(ang) * r,
            p.y + Math.sin(ang) * r,
            1 + rng(i + 1) * 4,
            colors[i % 3],
            fade * 0.8,
          );
        }
        if (move === "Hydro Pump") {
          const p = point(reach);
          glow(p.x, p.y, 55, colors[1], fade * 0.45);
        }
      } else if (effectType === "Grass") {
        const drain = move === "Giga Drain";
        const ball = move === "Energy Ball";
        if (ball) {
          const p = point(clamp(t * 1.8 - 0.2));
          glow(p.x, p.y, 50, colors[0], fade * 0.75);
          orb(p.x, p.y, 17 + Math.sin(t * 20) * 3, colors[1], fade);
          ring(p.x, p.y, 25, colors[2], fade, 0.9);
        }
        for (let i = 0; i < (ball ? 18 : 34); i++) {
          const phase = clamp(t * 1.8 - rng(i) * 0.65);
          if (phase <= 0 || phase >= 1) continue;
          const u = drain ? 1 - phase : phase;
          const offset =
            (rng(i + 2) - 0.5) * h * 0.55 * Math.sin(phase * Math.PI);
          const p = point(u, offset);
          leaf(
            p.x,
            p.y,
            (ball ? 5 : 8) + rng(i + 4) * 12,
            phase * 9 + i,
            fade * Math.sin(phase * Math.PI),
          );
        }
        if (move === "Razor Leaf" || move === "Leaf Blade")
          for (let i = 0; i < 5; i++) {
            const u = clamp((t - 0.25 - i * 0.06) * 3);
            const p = point(u, (i - 2) * 28);
            slash(
              p.x,
              p.y,
              45 + i * 7,
              -0.3 + (i % 2) * 0.7,
              "#e4ffc2",
              Math.sin(u * Math.PI) * fade,
            );
          }
        if (drain) glow(charge.x, charge.y, 60, colors[1], fade * 0.5);
      } else if (effectType === "Electric") {
        for (let b = 0; b < 5; b++) {
          ctx.beginPath();
          const a = point(0);
          ctx.moveTo(a.x, a.y);
          for (let i = 1; i <= 14; i++) {
            const u = i / 14,
              p = point(u, (rng(i + b * 31 + Math.floor(t * 18)) - 0.5) * 60);
            ctx.lineTo(p.x, p.y);
          }
          ctx.strokeStyle = b === 0 ? "#fff" : colors[b % 3];
          ctx.lineWidth = b === 0 ? 2 : 3;
          ctx.shadowBlur = 18;
          ctx.shadowColor = "#ffed69";
          ctx.globalAlpha = fade * (0.45 + b * 0.07);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
        for (let j = 0; j < 3; j++)
          ring(
            target.x,
            target.y,
            20 + t * 90 + j * 15,
            colors[1],
            fade * 0.4,
            0.9,
          );
      } else if (effectType === "Ice") {
        const reach = clamp(t * 2 - 0.1);
        for (let j = 0; j < 5; j++) {
          const p = point(reach, (j - 2) * 4);
          ctx.beginPath();
          ctx.moveTo(charge.x, charge.y);
          ctx.lineTo(p.x, p.y);
          ctx.strokeStyle = colors[j % 3];
          ctx.lineWidth = 3;
          ctx.globalAlpha = fade * 0.55;
          ctx.shadowBlur = 15;
          ctx.shadowColor = colors[1];
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
        for (let i = 0; i < 35; i++) {
          const u = (t * 1.4 + rng(i)) % 1;
          if (u > reach) continue;
          const p = point(u, (rng(i + 4) - 0.5) * 60);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(i + t * 4);
          ctx.globalAlpha = fade * 0.8;
          ctx.fillStyle = colors[i % 3];
          ctx.beginPath();
          ctx.moveTo(0, -9);
          ctx.lineTo(5, 0);
          ctx.lineTo(0, 9);
          ctx.lineTo(-5, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      } else if (
        ["Ghost", "Dark", "Psychic", "Dragon", "Poison", "Fighting"].includes(
          effectType,
        ) &&
        !["Close Combat", "Fire Punch", "Bullet Punch"].includes(move)
      ) {
        const pulse =
          move === "Dark Pulse" ||
          move === "Dragon Pulse" ||
          move === "Psychic";
        const u = clamp(t * 1.8 - 0.2);
        const p = point(
          u,
          move === "Sludge Bomb" ? -Math.sin(u * Math.PI) * h * 0.25 : 0,
        );
        glow(p.x, p.y, 65, colors[0], fade * 0.75);
        orb(p.x, p.y, 20 + Math.sin(t * 20) * 3, colors[0], fade);
        orb(p.x - 5, p.y - 6, 9, colors[1], fade * 0.8);
        for (let j = 0; j < (pulse ? 12 : 5); j++) {
          const q = point(clamp(u - j * 0.05));
          ring(q.x, q.y, 15 + j * 4, colors[j % 3], fade * (1 - j / 15), 0.8);
        }
        for (let j = 0; j < 32; j++) {
          const angle = j * 2.4 + t * 12;
          const radius = (14 + rng(j) * 35) * Math.sin(t * Math.PI);
          orb(
            p.x + Math.cos(angle) * radius,
            p.y + Math.sin(angle) * radius,
            2 + rng(j + 2) * 3,
            colors[j % 3],
            fade * 0.7,
          );
        }
      } else if (effectType === "Ground" || effectType === "Rock") {
        const ground = h * 0.72;
        ctx.globalCompositeOperation = "source-over";
        for (let j = 0; j < 10; j++) {
          const x = w * (0.1 + j * 0.09);
          ctx.beginPath();
          ctx.moveTo(x, ground);
          for (let i = 0; i < 6; i++)
            ctx.lineTo(x + (rng(i + j * 10) - 0.5) * 40, ground + i * 10);
          ctx.strokeStyle = "#664a2d";
          ctx.lineWidth = 2;
          ctx.globalAlpha = fade * 0.7;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        for (let i = 0; i < 40; i++) {
          const phase = (t * 1.5 + rng(i)) % 1;
          const p = point(rng(i + 5));
          const size = 4 + rng(i) * 10;
          ctx.save();
          ctx.translate(p.x + (rng(i + 2) - 0.5) * 90, p.y - 80 + phase * 100);
          ctx.rotate(i + phase * 3);
          ctx.globalAlpha = fade * 0.85;
          ctx.fillStyle = colors[i % 3];
          ctx.fillRect(-size / 2, -size / 2, size, size);
          ctx.restore();
        }
        for (let j = 0; j < 6; j++)
          ring(
            target.x,
            ground,
            25 + t * 100 + j * 18,
            colors[j % 3],
            fade * 0.55,
            0.22,
          );
      } else {
        const u = clamp(t * 2 - 0.3);
        const p = point(u);
        for (let i = 0; i < 7; i++)
          slash(
            p.x + (i - 3) * 12,
            p.y + (i - 3) * 15,
            45 + rng(i) * 30,
            -0.6 + (i % 3) * 0.8,
            colors[i % 3],
            fade * Math.sin(u * Math.PI),
          );
        glow(
          target.x,
          target.y,
          45,
          colors[1],
          fade * clamp((t - 0.4) * 3) * 0.6,
        );
      }
      ctx.shadowBlur = 0;
      if (!struck && t > 0.62 && cue.hit !== false) {
        struck = true;
        victim?.animate(
          [
            { filter: "brightness(2.4)", translate: "8px -3px" },
            { filter: "brightness(1)", translate: "-7px 3px" },
            { filter: "brightness(1.6)", translate: "5px 0" },
            { filter: "brightness(1)", translate: "0 0" },
          ],
          { duration: 340, easing: "steps(4)" },
        );
      }
      const impact =
        (cue.hit === false ? 0 : 1) *
        clamp((t - 0.55) * 3) *
        clamp((1 - t) * 4);
      if (impact > 0) {
        glow(target.x, target.y, 40 + impact * 55, colors[1], impact * 0.45);
        ring(
          target.x,
          target.y,
          10 + (t - 0.55) * 220,
          colors[2],
          impact * 0.8,
          0.8,
        );
        for (let j = 0; j < 20; j++) {
          const angle = rng(j) * Math.PI * 2,
            r = (t - 0.5) * 140;
          orb(
            target.x + Math.cos(angle) * r,
            target.y + Math.sin(angle) * r,
            2 + rng(j + 3) * 3,
            colors[j % 3],
            impact * 0.8,
          );
        }
      }
      ctx.restore();
      if (t < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      ctx.clearRect(0, 0, w, h);
    };
  }, [cue.id, cue.move, cue.type, cue.side, cue.durationMs]);
  return (
    <div
      className={`cinematic-layer cinematic-${cue.type.toLowerCase()}`}
      aria-hidden="true"
    >
      <canvas ref={canvas} />
      <div className="cinematic-vignette" />
      <div className="cinematic-flash" />
    </div>
  );
}
