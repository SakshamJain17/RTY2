import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
test("HTTP flow: complete battle, persist memory, evaluate, export, isolate workspaces", async () => {
  const dir = mkdtempSync(join(tmpdir(), "rematch-http-"));
  const child = spawn(
    process.execPath,
    ["--import", "tsx", "server/index.ts"],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        NODE_ENV: "production",
        PORT: "0",
        HOST: "127.0.0.1",
        DATA_DIR: dir,
        APP_TOKEN: "",
        AGENT_ENDPOINT: "",
        MODEL_BASE_URL: "",
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let output = "";
  try {
    const base = await new Promise<string>((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(new Error("Server startup timed out: " + output)),
        12000,
      );
      child.stdout.on("data", (chunk) => {
        output += chunk;
        const m = output.match(/http:\/\/localhost:(\d+)/);
        if (m) {
          clearTimeout(timeout);
          resolve(`http://127.0.0.1:${m[1]}/api`);
        }
      });
      child.stderr.on("data", (chunk) => {
        output += chunk;
      });
      child.once("exit", (code) => {
        clearTimeout(timeout);
        reject(new Error(`Server exited ${code}: ${output}`));
      });
    });
    let cookies = "";
    async function request(path: string, method = "GET", body?: unknown) {
      const res = await fetch(base + path, {
        method,
        headers: { "Content-Type": "application/json", Cookie: cookies },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const set = res.headers.getSetCookie();
      if (set.length) cookies = set.map((c) => c.split(";")[0]).join("; ");
      const data = await res.json();
      return { res, data };
    }
    let { data: b } = await request("/battles", "POST", {
      seed: 77,
      pace: 150,
      roster: [25, 94, 149],
    });
    assert.ok(b.id);
    const inspected = await request(`/battles/${b.id}/inspect`, "POST", {});
    assert.ok(inspected.data.plan.toolCalls > 0);
    assert.ok(inspected.data.plan.informationBoundary.includes("public"));
    const invalid = await request(`/battles/${b.id}/step`, "POST", {
      command: "move 99",
    });
    assert.equal(invalid.res.status, 400);
    for (let n = 0; n < 250 && b.status !== "finished"; n++) {
      ({ data: b } = await request(`/battles/${b.id}/step`, "POST", {}));
      assert.ok(b.id, JSON.stringify(b));
    }
    assert.equal(b.status, "finished");
    assert.ok(b.result);
    const boot = await request("/bootstrap");
    assert.ok(boot.data.stats.completed > 0);
    assert.ok(boot.data.lessons.length > 0);
    const exported = await request(`/battles/${b.id}/export`);
    assert.equal(exported.data.engine, "@pkmn/sim@0.11.0");
    assert.ok(
      exported.res.headers.get("content-disposition")?.includes("attachment"),
    );
    const cross = await fetch(base + `/battles/${b.id}`);
    assert.equal(cross.status, 404);
    const dex = await request("/pokedex");
    assert.equal(dex.data.length, 151);
    const analytics = await request("/pokedex/25/analytics");
    assert.equal(analytics.data.battles, 1);
    const bad = await request("/battles", "POST", { roster: [9, 9, 3] });
    assert.equal(bad.res.status, 400);
    const origin = await fetch(base + "/battles", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://other.invalid",
        Cookie: cookies,
      },
      body: "{}",
    });
    assert.equal(origin.status, 403);
    const stream = await fetch(base + `/battles/${b.id}/events`, {
      headers: { Cookie: cookies },
    });
    assert.match(stream.headers.get("content-type") ?? "", /event-stream/);
    const reader = stream.body!.getReader();
    const chunk = await reader.read();
    assert.ok(new TextDecoder().decode(chunk.value).includes("event: battle"));
    await reader.cancel();
    const e = await request("/evaluations", "POST", {
      count: 3,
      seed: 100,
      opponent: "aggressor",
    });
    assert.equal(e.res.status, 202);
    let result = e.data;
    for (let n = 0; n < 100 && result.status === "running"; n++) {
      await new Promise((r) => setTimeout(r, 30));
      ({ data: result } = await request("/evaluations/latest"));
    }
    assert.equal(result.status, "complete");
    assert.equal(result.rows.length, 3);
    console.log(
      "HTTP battle:",
      b.result,
      b.turn,
      "turns. Evaluation:",
      result.rows.length,
      "paired simulations.",
    );
  } finally {
    child.kill("SIGTERM");
    await new Promise<void>((resolve) => {
      if (child.exitCode !== null) resolve();
      else child.once("exit", () => resolve());
    });
    rmSync(dir, { recursive: true, force: true });
  }
});
