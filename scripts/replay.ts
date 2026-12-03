import { readFileSync } from "node:fs";
import { replayCapsule } from "../server/skeptic.js";
try {
  if (!process.argv[2]) throw new Error("Usage: npm run replay -- decision.json");
  const result = replayCapsule(JSON.parse(readFileSync(process.argv[2], "utf8")));
  console.log(JSON.stringify(result, null, 2));
  if (!result.matches) process.exitCode = 1;
} catch (error) {
  console.error(error instanceof Error ? error.message : "Replay failed");
  process.exitCode = 1;
}
