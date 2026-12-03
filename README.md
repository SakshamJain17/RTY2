# Pokémon Rematch Gym

A working Pokémon battle harness with a pixel-art gym entrance, animated battle playback, persistent observations, a mini Pokédex, squad building, and paired evaluation.

## Run locally

Requires Node.js 22.13+ and npm.

```sh
npm ci
npm run dev
```

Open **http://localhost:3100** (or http://127.0.0.1:3100). Port 3000 is intentionally unused by this project.

```sh
npm run build   # TypeScript check + production frontend
npm test        # Real simulator, API, model-adapter, and playback/analytics tests
npm start       # Serve production build on port 3100
```

The default is entirely local: a tool-grounded risk planner with a transparent fallback policy controls a real `@pkmn/sim` Pokémon Showdown battle. **It is not an LLM unless you explicitly configure a model provider.** No key is required to try it, and no existing credentials are automatically discovered or reused.

## What works

- The supplied pixel town, trainer sprite, animated trees, proportional resize formula, and iris gym entrance.
- Poké Ball catch button and an original Web Audio chiptune, started only by a user gesture. Intro and music can be skipped or muted.
- 3-v-3 Gen 9 custom singles: moves, PP, priority, switching, abilities, items, status effects, knockouts, and outcomes resolved by the simulator.
- Animated pixel front/back sprites, type-colored attack beams and particles, hit flashes, damage/HP playback, switching, fainting, and move dialogue derived from actual protocol events.
- Auto battle, pause, manual step, legal move override, stop, seeded rematch, event trace, and JSON export.
- SQLite evidence memory: matchup, move, observed damage, sample count, and source battle. Evidence is contextual, not a guaranteed damage prediction.
- Original 151 mini Pokédex; 14 curated level-50 battle builds; choose exactly three unique Pokémon. Individual analytics report squad appearances, team wins, moves executed, and retained observations.
- Battle analytics: cumulative opponent HP loss, move usage, effectiveness events, switches, and active-Pokémon HP chart.
- Two paired ablations: planner tools off/on with memory disabled, or the same planner with memory off/on. Identical seeds, teams, and turn budgets; the planner adds computation, so elapsed cost is not claimed equal. Frozen evidence and no memory writes during evaluation.
- Signed browser-session cookies isolate records, settings, and evidence between workspaces. Optional private demo token; no client-side secrets.

## Connect a model

Two server-only options are implemented. Environment values must be explicitly configured; a `.env` file is not loaded by the default npm scripts.

### OpenAI-compatible endpoint (including local model servers)

```sh
MODEL_BASE_URL=http://127.0.0.1:11434/v1 MODEL_NAME=your-installed-model npm run dev
```

For a hosted service, provide `MODEL_API_KEY` through your shell or deployment secret manager. Never commit it. The adapter sends public battle observations, legal actions, and retrieved evidence to `/chat/completions`, requesting JSON `{ "action": "move 1", "summary": "Short explanation" }`. The adapter uses `response_format: json_object` and `max_tokens: 300`; the selected endpoint/model must support those parameters. Configure only providers you intend to use.

### Custom decision adapter

Set `AGENT_ENDPOINT` and optionally `AGENT_TOKEN`. This takes precedence over `MODEL_BASE_URL`.

The endpoint receives:

```json
{
  "observation": { "turn": 1, "own": [], "opponent": [] },
  "legalActions": [{ "command": "move 1", "label": "Surf" }],
  "memories": []
}
```

It must return:

```json
{ "action": "move 1", "summary": "Water is effective against this opponent." }
```

An 8-second timeout, streamed response-size cap, JSON validation, legal-action allowlist, and local fallback protect execution. The frontend identifies local versus configured endpoint mode. **The evaluation lab currently evaluates the local planners only**, even when an external model is configured, and says so in the interface. External model behavior has been verified against a local test server, not paid live inference.

## Harness loop

1. Observe own team, public opponent species/types/HP, and legal simulator requests.
2. Retrieve prior clean damage observations for the exact species matchup.
3. Rank actions using power, accuracy, STAB, type effectiveness, priority, switch risk, and empirical evidence; optionally ask a configured model.
4. Validate against the current legal action set.
5. Submit both sides' choices to Showdown.
6. Inspect the actual protocol and retain only unambiguous observations. Exclude misses, switching ambiguity, and healing/residual attribution ambiguity.

There is no gradient training or model-weight update. Memory changes supplied context and the local policy's evidence weighting. More memory does not guarantee improvement.

## Demo sequence

1. Enter the gym using the Poké Ball button.
2. Build a squad in the Pokédex.
3. Start a battle; use Step to inspect one decision, then Run agent.
4. Show the attack playback, harness trace, analytics, and saved observations.
5. Rematch with the same seed; inspect retrieved evidence.
6. Run paired evaluation and show the actual results. Do not claim a gain if the data does not support it.

## API

All workspace routes use the signed session cookie automatically set by the server.

| Method | Path | Behavior |
| --- | --- | --- |
| GET | `/api/health` | Engine/provider availability |
| POST | `/api/unlock` | Set private demo access cookie using `{token}` |
| GET | `/api/bootstrap` | Stats, history, lessons, settings, active battle, evaluation |
| POST | `/api/battles` | Create validated battle config and optional three-ID roster |
| GET | `/api/battles/:id` | Current or archived snapshot |
| GET | `/api/battles/:id/events` | SSE snapshots and heartbeat |
| POST | `/api/battles/:id/run` | Start/resume automated turns |
| POST | `/api/battles/:id/pause` | Pause automated turns |
| POST | `/api/battles/:id/step` | One decision; optional `{command}` legal override |
| POST | `/api/battles/:id/stop` | Stop and archive |
| GET | `/api/battles/:id/export` | Download reproducible config, trace, and protocol |
| GET | `/api/pokedex` | 151 Kanto profiles and supported builds |
| GET | `/api/pokedex/:num/analytics` | Workspace-specific Pokémon metrics |
| DELETE | `/api/memory/:id` | Delete one observation |
| DELETE | `/api/memory` | Clear workspace evidence |
| PATCH | `/api/settings` | Memory toggle, pace, turn budget |
| POST | `/api/evaluations` | Start 1–10 paired comparisons |
| GET | `/api/evaluations/latest` | Evaluation progress and results |

Battle inputs are bounded: 10–150 turns, 150–5000 ms pace, positive integer seed, allowed opponent and team names, exactly three distinct supported IDs. Session requests are rate-limited. Same-origin checks reject cross-site mutations. The server allows two active arena battles per workspace and bounded simultaneous evaluations.

## Deployment and persistence

This is a **single-process Node app with SQLite and in-memory live simulators**. Use a long-lived container/service with a persistent disk. It is not a static-only site or a serverless worker.

```sh
docker build -t rematch .
docker run --rm -p 3100:3100 -v rematch-data:/app/data rematch
```

Set `APP_TOKEN` for a private shared demo, `COOKIE_SECURE=true` behind HTTPS, `HOST=0.0.0.0` in a hosted container, and `DATA_DIR` to the mounted disk. Supply provider credentials through deployment secrets. The Dockerfile is provided but Docker execution has not been verified in this workspace.

Persisted results and observations survive restarts. Live battles are deliberately marked stopped on restart; start a seeded rematch. Browser-session cookies are the workspace identity, not a full account system; clearing cookies starts a new workspace. The signing secret is generated under the ignored data directory. The source is published at https://github.com/SakshamJain17/RTY2. Vercel builds use an explicitly labelled frontend preview; live battles require the long-lived Node backend described above.

## Source and asset credits

- Battle mechanics and data: [`@pkmn/sim`](https://github.com/pkmn/ps), an MIT-licensed extraction of [Pokémon Showdown](https://github.com/smogon/pokemon-showdown). Its exact package version is pinned.
- Pokémon sprites and artwork: [PokeAPI sprites](https://github.com/PokeAPI/sprites). Battle builds use Gen 9 rules with Gen 5 animated visual sprites.
- Pokémon logo: Wikimedia-hosted international Pokémon logo. Pokémon names, characters, sprites, and marks belong to their respective rights holders. This is an unofficial, non-endorsed fan hackathon project.
- Gym/town/trainer/tree images and entrance behavior: supplied by the user; downloaded locally from the URLs in that reference. Confirm reuse rights before a wider release.
- Fonts: Press Start 2P and VT323 via Google Fonts, stored locally; their SIL Open Font License notices are included in `public/fonts-LICENSE.txt`.
- Music: original locally synthesized sequence, not a Pokémon recording.
- Official references: [Pokémon](https://www.pokemon.com/us) and [Pokémon GO](https://pokemongo.com/en). The official Pokémon site exposed an iframe-only page to the research fetch; numerical profiles are sourced from the simulator data, not claimed as scraped official-site content.

The animation effects are custom pixel effects driven by the simulator protocol, not a recreation of every original Pokémon move animation. The product has no public Showdown matchmaking, account login, or Pokémon GO integration.

## Deep harness, battle theater, and devices

The Harness agent page exposes actual Smogon damage calculations, three plausible opponent stat profiles, legal-action counterfactuals, modeled KO/faint fractions, tool calls, and a 240 ms planning budget. It receives a pure public observation object, not the opposing hidden set. Unknown item/ability effects are neutral assumptions and are stated in the report. Scores combine mean and worst-case one-turn value; switches include a discounted next-attack estimate. These are bounded approximations, not full-game search or calibrated win probabilities. Clean, non-KO hits are audited against the predicted range.

Both teams can be chosen in setup. Trainer mode presents three legal attacks and lets the opponent respond automatically. Agent mode plays both sides automatically. Optional arcade rules double the player’s base power on every third executed attack using a real simulator event hook; accuracy, damage rolls, typing, and defenses still apply. Standard rules remain available. Planning estimates account for a queued power attack.

Starting a battle opens the full-screen theater. Native browser full screen is requested from the click; a fixed full-window view works if that request is unavailable. Escape/exit closes only the view and does not stop server-side auto battle.

Attack Atelier previews 18 move effects using the same Canvas renderer as live battles. Fire Spin, Hydro Pump, and Razor Leaf are also selectable in the corresponding curated builds. Projectiles use sprite geometry; impacts trigger target flinch/flash animation. Preview effects do not mutate battle stats.

Pokédex is the red landscape species encyclopedia. PokéNav is a separate portrait flip phone with an interactive schematic Hoenn map, real workspace rematch records, and trainer-entered contest-condition notes (not simulated contest results). PokéTab has been removed. The Poké Ball archive contains modern, Hisui, and notable anime designs with illustrated icons, stylized capture previews, source links, and an entrance-ball selector. Anime appearance is marked only where checked. Cosmetic one-off variants are not claimed exhaustive.

## Evidence-gated decisions

A fixed `risk-gate-v1` skeptic checks automatic proposals after the planner/model responds and before simulator execution. It redirects only with a complete calculation matrix, at least 0.50 less modeled faint exposure, at least 20 more risk-score points, and no modeled KO disadvantage. These are engineering thresholds, not empirically calibrated safety guarantees. Incomplete evidence uses the legal local fallback. Trainer overrides are preserved and labeled. This is a deterministic verifier over the planner's evidence, not a second independent LLM or simulator rollout.

The Harness page exposes the proposed/executed commands, gate verdict, assumptions, and a downloadable last-decision capsule. The capsule contains only the planner's permitted observation, its SHA-256 fingerprint, the scenario matrix, versions, and verdict. The battle JSON export also retains it. Replay recalculates the matrix and gate; unsigned fingerprints detect changes relative to the stored hash, not deliberate forgery or authenticity.

```sh
npm run replay -- downloaded-decision.json
```

Replay needs the same dependency lockfile and planner/gate version. Complete reports can be reproduced; truncated calculations cannot certify a decision. There is no claim that replay predicts the actual battle outcome.

### Locked local benchmark

`public/benchmarks/protocol.json` was written before running its 18 pairs. It locks seeds, two squads, three opponent policies, standard rules, no memory, a five-percentage-point improvement threshold, and source/dependency hashes. `results.json` retains all pairs and elapsed times. The first run was **15/18 wins for both arms (0 percentage-point gain)**: the declared improvement threshold was not met. This measures local heuristic versus local damage planner, not an external model or the skeptic in isolation. The seed samples are not independent task families; no statistical significance or untouched held-out split is claimed. This local artifact is not a public preregistration commit.

```sh
npm run benchmark -- freeze  # refuses to overwrite an existing protocol
npm run benchmark -- run     # verifies hashes; refuses to overwrite results
```

Preserve existing artifacts when making a new protocol/version. Judge demo: inspect one position, run one agent step, show the gate verdict, download its capsule, replay it, then show the complete benchmark including its lack of measured gain.

## Vercel frontend preview

`npm run build:preview` generates a static Pokédex and builds an explicitly labeled frontend preview. It supports the entrance, Pokédex, devices, ball archive, attack previews, and retained benchmark artifacts. It does not emulate live battle APIs or fabricate history. `npm run dev` and `npm run build && npm start` continue to run the full app. The backend must be hosted on a persistent Node service before the public website can offer live matches.
