import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type {
  BattleSnapshot,
  BattleRecord,
  Lesson,
  Settings,
  Stats,
  Evaluation,
} from "../shared/types.js";
export class Store {
  db: DatabaseSync;
  constructor(dir: string) {
    mkdirSync(dir, { recursive: true });
    this.db = new DatabaseSync(join(dir, "rematch.sqlite"));
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS battles(id TEXT PRIMARY KEY, owner TEXT NOT NULL, snapshot TEXT NOT NULL, created_at TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS battles_owner ON battles(owner,created_at);
      CREATE TABLE IF NOT EXISTS lessons(owner TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY(owner,id));
      CREATE TABLE IF NOT EXISTS settings(owner TEXT PRIMARY KEY, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS evaluations(owner TEXT PRIMARY KEY, data TEXT NOT NULL);`);
    // A process restart cannot safely resume an in-flight simulator.
    for (const row of this.db
      .prepare("SELECT id,snapshot FROM battles")
      .all() as { id: string; snapshot: string }[]) {
      const s = JSON.parse(row.snapshot) as BattleSnapshot;
      if (["ready", "running", "paused"].includes(s.status)) {
        s.status = "stopped";
        s.events.push({
          id: s.events.length + 1,
          turn: s.turn,
          phase: "system",
          message: "Server restarted. Start a rematch to continue.",
          at: new Date().toISOString(),
        });
        this.db
          .prepare("UPDATE battles SET snapshot=? WHERE id=?")
          .run(JSON.stringify(s), row.id);
      }
    }
    for (const row of this.db
      .prepare("SELECT owner,data FROM evaluations")
      .all() as { owner: string; data: string }[]) {
      const e = JSON.parse(row.data) as Evaluation;
      if (e.status === "running") {
        e.status = "error";
        e.error = "Server restarted during evaluation.";
        this.saveEvaluation(row.owner, e);
      }
    }
  }
  saveBattle(owner: string, s: BattleSnapshot) {
    this.db
      .prepare(
        "INSERT INTO battles VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET snapshot=excluded.snapshot",
      )
      .run(s.id, owner, JSON.stringify(s), s.createdAt);
  }
  battle(owner: string, id: string): BattleSnapshot | null {
    const r = this.db
      .prepare("SELECT snapshot FROM battles WHERE owner=? AND id=?")
      .get(owner, id) as { snapshot: string } | undefined;
    return r ? JSON.parse(r.snapshot) : null;
  }
  history(owner: string): BattleRecord[] {
    return (
      this.db
        .prepare(
          "SELECT snapshot FROM battles WHERE owner=? ORDER BY created_at DESC LIMIT 200",
        )
        .all(owner) as { snapshot: string }[]
    ).map((r) => {
      const {
        id,
        config,
        status,
        turn,
        result,
        createdAt,
        updatedAt,
        decisions,
        memoriesUsed,
      } = JSON.parse(r.snapshot) as BattleSnapshot;
      return {
        id,
        config,
        status,
        turn,
        result,
        createdAt,
        updatedAt,
        decisions,
        memoriesUsed,
      };
    });
  }
  lessons(owner: string): Lesson[] {
    return (
      this.db.prepare("SELECT data FROM lessons WHERE owner=?").all(owner) as {
        data: string;
      }[]
    )
      .map((r) => JSON.parse(r.data))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  learn(
    owner: string,
    entry: Omit<Lesson, "samples" | "damage">,
    damage: number,
  ): Lesson {
    const row = this.db
      .prepare("SELECT data FROM lessons WHERE owner=? AND id=?")
      .get(owner, entry.id) as { data: string } | undefined;
    const old: Lesson | undefined = row ? JSON.parse(row.data) : undefined;
    const lesson: Lesson = {
      ...entry,
      damage: old
        ? (old.damage * old.samples + damage) / (old.samples + 1)
        : damage,
      samples: (old?.samples ?? 0) + 1,
    };
    this.db
      .prepare(
        "INSERT INTO lessons VALUES(?,?,?) ON CONFLICT(owner,id) DO UPDATE SET data=excluded.data",
      )
      .run(owner, lesson.id, JSON.stringify(lesson));
    return lesson;
  }
  deleteLesson(owner: string, id: string) {
    return this.db
      .prepare("DELETE FROM lessons WHERE owner=? AND id=?")
      .run(owner, id).changes;
  }
  clearLessons(owner: string) {
    this.db.prepare("DELETE FROM lessons WHERE owner=?").run(owner);
  }
  settings(owner: string): Settings {
    const r = this.db
      .prepare("SELECT data FROM settings WHERE owner=?")
      .get(owner) as { data: string } | undefined;
    return r
      ? JSON.parse(r.data)
      : { memoryEnabled: true, pace: 2500, maxTurns: 80 };
  }
  saveSettings(owner: string, s: Settings) {
    this.db
      .prepare(
        "INSERT INTO settings VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET data=excluded.data",
      )
      .run(owner, JSON.stringify(s));
  }
  saveEvaluation(owner: string, e: Evaluation) {
    this.db
      .prepare(
        "INSERT INTO evaluations VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET data=excluded.data",
      )
      .run(owner, JSON.stringify(e));
  }
  evaluation(owner: string): Evaluation | null {
    const r = this.db
      .prepare("SELECT data FROM evaluations WHERE owner=?")
      .get(owner) as { data: string } | undefined;
    return r ? JSON.parse(r.data) : null;
  }
  stats(owner: string): Stats {
    const rows = this.db
      .prepare("SELECT snapshot FROM battles WHERE owner=?")
      .all(owner) as { snapshot: string }[];
    const all = rows.map((r) => JSON.parse(r.snapshot) as BattleSnapshot);
    const completed = all.filter((b) => b.status === "finished");
    const wins = completed.filter((b) => b.result === "win").length;
    return {
      battles: all.length,
      completed: completed.length,
      wins,
      winRate: completed.length ? wins / completed.length : null,
      lessons: this.lessons(owner).length,
      decisions: all.reduce((n, b) => n + b.decisions, 0),
    };
  }
  close() {
    this.db.close();
  }
}
