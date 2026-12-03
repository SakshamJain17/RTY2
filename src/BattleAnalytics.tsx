import { useMemo } from "react";
import { Activity, Swords, Target, Repeat2 } from "lucide-react";
import type { BattleSnapshot } from "../shared/types";
export function analyzeBattle(battle: BattleSnapshot) {
  let turn = 0;
  const health = { p1: 100, p2: 100 };
  const damage = { p1: 0, p2: 0 };
  const attacks: { move: string; side: string; count: number }[] = [];
  let switches = 0,
    superEffective = 0;
  const series: { turn: number; p1: number; p2: number }[] = [];
  for (const line of battle.log) {
    const p = line.split("|"),
      side = p[2]?.startsWith("p1") ? "p1" : "p2";
    if (p[1] === "turn") {
      turn = Number(p[2]);
      series.push({ turn, ...health });
    }
    if (p[1] === "switch" || p[1] === "drag") {
      switches++;
      const [h, m] = p[4].split(" ")[0].split("/").map(Number);
      health[side] = m ? (h / m) * 100 : 0;
    }
    if (p[1] === "-damage" || p[1] === "-heal") {
      const [h, m] = p[3].split(" ")[0].split("/").map(Number);
      const percent = m ? (h / m) * 100 : 0;
      if (p[1] === "-damage")
        damage[side === "p1" ? "p2" : "p1"] += Math.max(
          0,
          health[side] - percent,
        );
      health[side] = percent;
    }
    if (p[1] === "move") {
      const found = attacks.find((a) => a.move === p[3] && a.side === side);
      if (found) found.count++;
      else attacks.push({ move: p[3], side, count: 1 });
    }
    if (p[1] === "-supereffective") superEffective++;
  }
  series.push({ turn: Math.max(turn, 1), ...health });
  return {
    damage,
    attacks: attacks.sort((a, b) => b.count - a.count),
    switches: Math.max(0, switches - 2),
    superEffective,
    series,
  };
}
export default function BattleAnalytics({
  battle,
}: {
  battle: BattleSnapshot | null;
}) {
  const data = useMemo(
    () => (battle ? analyzeBattle(battle) : null),
    [battle?.id, battle?.log.length],
  );
  if (!battle || !data) return null;
  const maxTurn = Math.max(1, ...data.series.map((p) => p.turn));
  const path = (side: "p1" | "p2") =>
    data.series
      .map(
        (p, i) =>
          `${i ? "L" : "M"} ${32 + ((p.turn - 1) / Math.max(1, maxTurn - 1)) * 530} ${122 - p[side] * 0.9}`,
      )
      .join(" ");
  return (
    <section className="battle-analytics">
      <div className="section-header">
        <h2>
          <Activity size={17} /> Battle analytics
        </h2>
        <span className="tiny muted">CALCULATED FROM THE REAL BATTLE LOG</span>
      </div>
      <div className="battle-analytics-grid">
        <div className="analytics-metrics">
          <div>
            <Swords size={18} />
            <strong>{data.damage.p1.toFixed(0)}%</strong>
            <span>Opponent HP removed*</span>
          </div>
          <div>
            <Target size={18} />
            <strong>
              {data.attacks
                .filter((a) => a.side === "p1")
                .reduce((n, a) => n + a.count, 0)}
            </strong>
            <span>Agent attacks executed</span>
          </div>
          <div>
            <Activity size={18} />
            <strong>{data.superEffective}</strong>
            <span>Super-effective hits · both sides</span>
          </div>
          <div>
            <Repeat2 size={18} />
            <strong>{data.switches}</strong>
            <span>Switches · both sides</span>
          </div>
        </div>
        <div className="hp-chart">
          <div className="chart-heading">
            <h3>Active Pokémon HP over time</h3>
            <span>
              <i /> Agent <i /> Opponent
            </span>
          </div>
          <svg
            viewBox="0 0 590 155"
            role="img"
            aria-label="Line chart of active Pokémon health by turn"
          >
            {[0, 50, 100].map((n) => (
              <g key={n}>
                <line
                  x1="32"
                  y1={122 - n * 0.9}
                  x2="563"
                  y2={122 - n * 0.9}
                  stroke="currentColor"
                  opacity=".13"
                  strokeDasharray="3 5"
                />
                <text x="0" y={126 - n * 0.9} fill="currentColor" fontSize="12">
                  {n}%
                </text>
              </g>
            ))}
            <path
              d={path("p1")}
              fill="none"
              stroke="#378c69"
              strokeWidth="2.5"
            />
            <path
              d={path("p2")}
              fill="none"
              stroke="#d1932b"
              strokeWidth="2.5"
            />
            <text x="32" y="149" fill="currentColor" fontSize="12">
              Turn 1
            </text>
            <text x="510" y="149" fill="currentColor" fontSize="12">
              Turn {maxTurn}
            </text>
          </svg>
          <p>
            Switches change the active Pokémon. *Cumulative HP percentage
            points, including residual damage.
          </p>
        </div>
        <div className="move-usage">
          <h3>Agent move usage</h3>
          {data.attacks
            .filter((a) => a.side === "p1")
            .slice(0, 6)
            .map((a) => (
              <div key={a.move}>
                <span>{a.move}</span>
                <div>
                  <i
                    style={{
                      width: `${(a.count / Math.max(...data.attacks.filter((a) => a.side === "p1").map((a) => a.count))) * 100}%`,
                    }}
                  />
                </div>
                <strong>{a.count}</strong>
              </div>
            ))}
        </div>
      </div>
    </section>
  );
}
