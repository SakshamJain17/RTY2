/** Server-only OpenAI-compatible adapter; works with local servers too.
 * No credential is discovered or reused automatically. Configuration is explicit.
 */
export function modelConfigured() {
  return !!(process.env.AGENT_ENDPOINT || process.env.MODEL_BASE_URL);
}
export async function requestDecision(
  payload: unknown,
  signal: AbortSignal,
): Promise<{ action: string; summary: string }> {
  const adapter = process.env.AGENT_ENDPOINT;
  const base = process.env.MODEL_BASE_URL;
  if (!adapter && !base) throw new Error("No decision provider configured");
  const url = adapter ?? `${base!.replace(/\/$/, "")}/chat/completions`;
  const token = adapter ? process.env.AGENT_TOKEN : process.env.MODEL_API_KEY;
  const body = adapter
    ? payload
    : {
        model: process.env.MODEL_NAME ?? "local-model",
        messages: [
          {
            role: "system",
            content:
              "You are a Pokémon singles battle agent. Select exactly one command from legalActions. Use only supplied public observations and memories. Memory damage is contextual evidence, not a guarantee. Return a JSON object with action (exact legal command) and summary (a concise decision explanation, at most 2 sentences). Do not include hidden reasoning. Never invent opponent moves or stats.",
          },
          { role: "user", content: JSON.stringify(payload) },
        ],
        response_format: { type: "json_object" },
        max_tokens: 300,
      };
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok)
    throw new Error(`Decision provider returned HTTP ${response.status}`);
  // Bound bytes while streaming, rather than allocating an unbounded response first.
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Empty provider response");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 32768) {
        await reader.cancel();
        throw new Error("Provider response too large");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  const data = adapter
    ? parsed
    : JSON.parse(parsed.choices?.[0]?.message?.content ?? "null");
  if (
    !data ||
    typeof data.action !== "string" ||
    typeof data.summary !== "string"
  )
    throw new Error("Invalid provider decision");
  return {
    action: data.action.slice(0, 80),
    summary: data.summary.slice(0, 500),
  };
}
