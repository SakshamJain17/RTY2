import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { requestDecision } from "../server/model.js";
test("model adapter handles valid JSON and rejects malformed or oversized responses", async () => {
  let mode = "valid";
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const c of req) body += c;
    const input = JSON.parse(body);
    assert.ok(input.messages[0].content.includes("legalActions"));
    if (mode === "large") {
      res.end("x".repeat(40000));
      return;
    }
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        choices: [
          {
            message: {
              content:
                mode === "valid"
                  ? JSON.stringify({
                      action: "move 1",
                      summary: "Water is effective against Fire.",
                    })
                  : "invalid",
            },
          },
        ],
      }),
    );
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const old = {
    base: process.env.MODEL_BASE_URL,
    adapter: process.env.AGENT_ENDPOINT,
  };
  delete process.env.AGENT_ENDPOINT;
  process.env.MODEL_BASE_URL = `http://127.0.0.1:${(server.address() as { port: number }).port}/v1`;
  try {
    const d = await requestDecision(
      { legalActions: [{ command: "move 1" }] },
      AbortSignal.timeout(2000),
    );
    assert.equal(d.action, "move 1");
    mode = "malformed";
    await assert.rejects(requestDecision({}, AbortSignal.timeout(2000)));
    mode = "large";
    await assert.rejects(
      requestDecision({}, AbortSignal.timeout(2000)),
      /too large/,
    );
  } finally {
    if (old.base === undefined) delete process.env.MODEL_BASE_URL;
    else process.env.MODEL_BASE_URL = old.base;
    if (old.adapter === undefined) delete process.env.AGENT_ENDPOINT;
    else process.env.AGENT_ENDPOINT = old.adapter;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
