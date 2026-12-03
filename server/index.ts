import express from "express";
import { createServer } from "node:http";
import {
  randomUUID,
  randomBytes,
  createHmac,
  timingSafeEqual,
} from "node:crypto";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, join } from "node:path";
import { z } from "zod";
import { modelConfigured } from "./model.js";
import { PLANNER_VERSION } from "./planner.js";
import { Store } from "./store.js";
import { BattleSession } from "./engine.js";
import { catalog, readyIds } from "./catalog.js";
import type { BattleConfig, Evaluation, Lesson } from "../shared/types.js";
const dir = resolve(process.env.DATA_DIR ?? "data");
mkdirSync(dir, { recursive: true });
const secretPath = join(dir, "session-secret");
if (!existsSync(secretPath))
  writeFileSync(secretPath, randomBytes(32), { mode: 0o600 });
const secret = readFileSync(secretPath);
const store = new Store(dir);
const app = express();
const server = createServer(app);
app.disable("x-powered-by");
app.use(express.json({ limit: "16kb" }));
const sessions = new Map<string, BattleSession>();
const subscribers = new Map<string, Set<express.Response>>();
const evaluations = new Set<string>();
const sign = (s: string) =>
  createHmac("sha256", secret).update(s).digest("hex");
const equal = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
function cookie(req: express.Request, name: string) {
  return req.headers.cookie
    ?.split(";")
    .map((x) => x.trim())
    .find((x) => x.startsWith(name + "="))
    ?.slice(name.length + 1);
}
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");
  if (req.path.startsWith("/api/")) res.setHeader("Cache-Control", "no-store");
  next();
});
app.get("/api/health", (_req, res) =>
  res.json({
    ok: true,
    engine: "@pkmn/sim",
    provider: modelConfigured() ? "endpoint" : "local",
    protected: !!process.env.APP_TOKEN,
  }),
);
app.post("/api/unlock", (req, res) => {
  const token = req.body?.token;
  if (
    !process.env.APP_TOKEN ||
    typeof token !== "string" ||
    !equal(token, process.env.APP_TOKEN)
  )
    return void res.status(401).json({ error: "Invalid demo access token" });
  res.cookie("rematch_access", sign(process.env.APP_TOKEN), {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.COOKIE_SECURE === "true",
    maxAge: 86400000,
  });
  res.json({ ok: true });
});
const limits = new Map<string, { at: number; n: number }>();
app.use("/api", (req, res, next) => {
  if (
    process.env.APP_TOKEN &&
    !equal(cookie(req, "rematch_access") ?? "", sign(process.env.APP_TOKEN))
  )
    return void res.status(401).json({ error: "Demo access token required" });
  if (!["GET", "HEAD"].includes(req.method)) {
    const origin = req.get("origin");
    if (origin && new URL(origin).host !== req.get("host"))
      return void res
        .status(403)
        .json({ error: "Cross-origin request blocked" });
  }
  const raw = cookie(req, "rematch_session");
  const [id, sig] = raw?.split(".") ?? [];
  let owner = id;
  if (!id || !sig || !equal(sign(id), sig)) {
    owner = randomUUID();
    res.cookie("rematch_session", `${owner}.${sign(owner)}`, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.COOKIE_SECURE === "true",
      maxAge: 30 * 86400000,
    });
  }
  res.locals.owner = owner;
  const now = Date.now();
  const key = owner!;
  const limit = limits.get(key);
  if (!limit || now - limit.at > 60000) limits.set(key, { at: now, n: 1 });
  else if (++limit.n > 180)
    return void res
      .status(429)
      .json({ error: "Too many requests. Please wait a minute." });
  next();
});
const configSchema = z.object({
  opponent: z.enum(["tactician", "aggressor", "wildcard"]).default("tactician"),
  mode: z.enum(["harness", "baseline"]).default("harness"),
  planning: z.boolean().default(true),
  arcade: z.boolean().default(false),
  control: z.enum(["trainer", "agent"]).default("trainer"),
  opponentRoster: z
    .array(
      z
        .number()
        .int()
        .refine((n) => readyIds.includes(n)),
    )
    .length(3)
    .refine(
      (a) => new Set(a).size === 3,
      "Choose three unique opponent Pokémon",
    )
    .optional(),
  seed: z.number().int().min(1).max(2147483647).default(42),
  maxTurns: z.number().int().min(10).max(150).default(80),
  pace: z.number().int().min(150).max(5000).default(2500),
  team: z.enum(["kanto", "electric"]).default("kanto"),
  roster: z
    .array(
      z
        .number()
        .int()
        .refine((n) => readyIds.includes(n)),
    )
    .length(3)
    .refine((a) => new Set(a).size === 3, "Choose three unique Pokémon")
    .optional(),
});
function live(owner: string, id: string) {
  const s = sessions.get(id);
  if (!s || s.owner !== owner)
    throw Object.assign(
      new Error(
        "Live battle not found. Start a rematch for an archived battle.",
      ),
      { status: 404 },
    );
  return s;
}
function attach(s: BattleSession) {
  sessions.set(s.id, s);
  s.onUpdate = () => {
    const payload = JSON.stringify(s.snapshot());
    for (const res of subscribers.get(s.id) ?? [])
      res.write(`event: battle\ndata: ${payload}\n\n`);
  };
}
app.get("/api/bootstrap", (_req, res) => {
  const owner = res.locals.owner;
  const active = [...sessions.values()]
    .filter(
      (s) =>
        s.owner === owner &&
        !["finished", "stopped", "error"].includes(s.status),
    )
    .at(-1);
  res.json({
    stats: store.stats(owner),
    battles: store.history(owner),
    lessons: store.lessons(owner),
    settings: store.settings(owner),
    active: active?.snapshot() ?? null,
    evaluation: store.evaluation(owner),
    provider: modelConfigured() ? "endpoint" : "local",
  });
});
app.get("/api/pokedex", (_req, res) => res.json(catalog));
app.get("/api/pokedex/:num/analytics", (req, res) => {
  const num = Number(req.params.num);
  if (!catalog.some((p) => p.num === num))
    return void res.status(404).json({ error: "Pokémon not found" });
  const owner = res.locals.owner;
  let battles = 0,
    wins = 0,
    fainted = 0,
    moveUses = 0;
  for (const r of store.history(owner)) {
    const s = store.battle(owner, r.id)!;
    const p = s.team.find((p) => p.num === num);
    if (!p) continue;
    battles++;
    if (s.result === "win") wins++;
    if (p.fainted) fainted++;
    moveUses += s.log.filter((l) =>
      l.startsWith(`|move|p1a: ${p.name}|`),
    ).length;
  }
  const lessons = store
    .lessons(owner)
    .filter((l) => l.actor === catalog.find((p) => p.num === num)!.name);
  const observations = lessons.reduce((n, l) => n + l.samples, 0);
  res.json({
    battles,
    wins,
    fainted,
    moveUses,
    observations,
    averageDamage: observations
      ? lessons.reduce((n, l) => n + l.damage * l.samples, 0) / observations
      : null,
  });
});
app.post("/api/battles", (req, res) => {
  const owner = res.locals.owner;
  const active = [...sessions.values()].filter(
    (s) =>
      s.owner === owner && !["finished", "stopped", "error"].includes(s.status),
  );
  if (active.length >= 2)
    return void res
      .status(409)
      .json({ error: "Stop an active battle before starting another." });
  if (sessions.size >= 100)
    return void res
      .status(503)
      .json({ error: "Battle capacity reached. Try again later." });
  const config = configSchema.parse(req.body);
  const s = new BattleSession(owner, config, store);
  attach(s);
  res.status(201).json(s.snapshot());
});
app.get("/api/battles/:id", (req, res) => {
  const s = store.battle(res.locals.owner, String(req.params.id));
  if (!s) return void res.status(404).json({ error: "Battle not found" });
  res.json(s);
});
app.get("/api/battles/:id/events", (req, res) => {
  const id = String(req.params.id);
  if (!store.battle(res.locals.owner, id))
    return void res.status(404).json({ error: "Battle not found" });
  const group = subscribers.get(id) ?? new Set();
  if (group.size >= 5)
    return void res.status(429).json({ error: "Too many live connections" });
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();
  res.write(
    `event: battle\ndata: ${JSON.stringify(sessions.get(id)?.snapshot() ?? store.battle(res.locals.owner, id))}\n\n`,
  );
  group.add(res);
  subscribers.set(id, group);
  const heartbeat = setInterval(() => res.write(": heartbeat\n\n"), 15000);
  req.on("close", () => {
    clearInterval(heartbeat);
    group.delete(res);
    if (!group.size) subscribers.delete(id);
  });
});
app.post("/api/battles/:id/:action", async (req, res) => {
  const s = live(res.locals.owner, String(req.params.id));
  switch (req.params.action) {
    case "inspect":
      s.inspect();
      s.persist();
      break;
    case "run":
      s.run();
      break;
    case "pause":
      s.pause();
      break;
    case "stop":
      s.stop();
      break;
    case "step":
      if (s.status === "running")
        return void res
          .status(409)
          .json({ error: "Pause before stepping manually" });
      await s.step(
        z
          .object({ command: z.string().max(30).optional() })
          .parse(req.body ?? {}).command,
      );
      break;
    default:
      return void res.status(404).json({ error: "Unknown battle action" });
  }
  res.json(s.snapshot());
});
app.get("/api/battles/:id/export", (req, res) => {
  const s = store.battle(res.locals.owner, String(req.params.id));
  if (!s) return void res.status(404).json({ error: "Battle not found" });
  res
    .attachment(`rematch-${s.id}.json`)
    .json({ version: 1, engine: "@pkmn/sim@0.11.0", ...s });
});
app.delete("/api/memory/:id", (req, res) => {
  store.deleteLesson(res.locals.owner, String(req.params.id));
  res.json({ ok: true });
});
app.delete("/api/memory", (_req, res) => {
  store.clearLessons(res.locals.owner);
  res.json({ ok: true });
});
app.patch("/api/settings", (req, res) => {
  const value = z
    .object({
      memoryEnabled: z.boolean(),
      pace: z.number().int().min(150).max(5000),
      maxTurns: z.number().int().min(10).max(150),
    })
    .parse(req.body);
  store.saveSettings(res.locals.owner, value);
  res.json(value);
});
app.post("/api/evaluations", (req, res) => {
  const owner = res.locals.owner;
  if (evaluations.has(owner))
    return void res
      .status(409)
      .json({ error: "An evaluation is already running" });
  if (evaluations.size >= 3)
    return void res.status(503).json({ error: "Evaluation capacity reached" });
  const input = z
    .object({
      count: z.number().int().min(1).max(10).default(5),
      comparison: z.enum(["memory", "planner"]).default("memory"),
      opponent: z
        .enum(["tactician", "aggressor", "wildcard"])
        .default("tactician"),
      seed: z.number().int().min(1).max(2147483630).default(42),
      team: z.enum(["kanto", "electric"]).default("kanto"),
    })
    .parse(req.body);
  const frozen = structuredClone(store.lessons(owner));
  const e: Evaluation = {
    id: randomUUID(),
    status: "running",
    opponent: input.opponent,
    count: input.count,
    rows: [],
    createdAt: new Date().toISOString(),
    memorySamples:
      input.comparison === "planner"
        ? 0
        : frozen.reduce((n, l) => n + l.samples, 0),
    comparison: input.comparison,
    plannerVersion: PLANNER_VERSION,
  };
  store.saveEvaluation(owner, e);
  evaluations.add(owner);
  res.status(202).json(e);
  void (async () => {
    try {
      for (let i = 0; i < input.count; i++) {
        const seed = input.seed + i;
        const run = async (mode: "baseline" | "harness") => {
          const s = new BattleSession(
            owner,
            {
              ...input,
              seed,
              mode: input.comparison === "planner" ? "baseline" : mode,
              planning:
                input.comparison === "planner" ? mode === "harness" : true,
              maxTurns: 80,
              pace: 150,
            },
            store,
            { evaluation: true, memories: frozen },
          );
          try {
            for (let n = 0; n < 250 && s.status !== "finished"; n++) {
              await s.step();
              if (n % 8 === 0)
                await new Promise<void>((resolve) => setImmediate(resolve));
            }
            const out = s.snapshot();
            return {
              result: out.result ?? "draw",
              turns: out.turn,
              decisions: out.decisions,
            };
          } finally {
            s.dispose();
          }
        };
        const baseline = await run("baseline");
        const harness = await run("harness");
        e.rows.push({ seed, baseline, harness });
        store.saveEvaluation(owner, e);
      }
      e.status = "complete";
    } catch {
      e.status = "error";
      e.error = "A simulation failed. Completed pairs are retained.";
    } finally {
      store.saveEvaluation(owner, e);
      evaluations.delete(owner);
    }
  })();
});
app.get("/api/evaluations/latest", (_req, res) =>
  res.json(store.evaluation(res.locals.owner)),
);
app.use("/api", (_req, res) =>
  res.status(404).json({ error: "API route not found" }),
);
if (process.env.NODE_ENV === "production")
  app.use(express.static(resolve("dist")));
else {
  const { createServer } = await import("vite");
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
}
if (process.env.NODE_ENV === "production")
  app.get("/{*path}", (_req, res) => res.sendFile(resolve("dist/index.html")));
app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    if (err instanceof z.ZodError)
      return void res
        .status(400)
        .json({ error: err.issues[0]?.message ?? "Invalid input" });
    const error = err as Error & { status?: number };
    res
      .status(error.status ?? 400)
      .json({ error: error.message?.slice(0, 200) ?? "Request failed" });
  },
);
const cleanup = setInterval(() => {
  for (const [id, s] of sessions) {
    if (Date.now() - Date.parse(s.createdAt) > 3600000 && !s.busy) {
      s.stop();
      s.dispose();
      sessions.delete(id);
    }
  }
  for (const [key, v] of limits)
    if (Date.now() - v.at > 120000) limits.delete(key);
}, 60000);
cleanup.unref();
const port = Number(process.env.PORT ?? 3100);
server.listen(port, process.env.HOST ?? "127.0.0.1", () =>
  console.log(
    `Rematch ready at http://localhost:${(server.address() as { port: number }).port}`,
  ),
);
const shutdown = () => {
  for (const s of sessions.values()) {
    s.stop();
    s.dispose();
  }
  for (const set of subscribers.values()) for (const res of set) res.end();
  clearInterval(cleanup);
  server.close(() => {
    store.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 3000).unref();
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
