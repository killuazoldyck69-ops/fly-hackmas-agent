# ✨ Sprite — a personal agent for Fly.io Hack-mas

**Sprite** is a personal agent that remembers your tasks, notes, reminders and
goals, plans your day with reasons (not just rankings), and pulls live context
through connectors — **GitHub**, **Open-Meteo weather**, and **Hacker News**.
It runs on **zero dependencies** and **zero API keys**, and is deploy-ready for
**Fly.io Sprites / Machines** with the included `Dockerfile` + `fly.toml`.

> Built for Fly.io Hack-mas by **killuazoldyck69**. Submission deadline:
> 2 Jan 2027, 2:00 PM (Bangladesh time).

![Sprite dashboard](docs/screenshot.png)

*Screenshot: chat on the left (plan / prioritize / add task / weather / GitHub /
news chips), live dashboard on the right — stats, weather with hourly bars,
goals, ranked priority queue, GitHub, Hacker News, and memory. Every connector
card is badged `● live` or `● demo data`, so the UI never lies about freshness.*

## Try it in 10 seconds

```bash
npm start          # → http://localhost:8080   (Node ≥ 20, nothing to install)
npm test           # node --test suite
```

No server handy? Open `public/index.html` directly (or the GitHub Pages demo):
the same UI runs in **static demo mode** with browser-local memory and clearly
labelled demo connector data.

## What it does

| Ask Sprite | What happens |
|---|---|
| `plan my day` | Time-blocked plan from your ranked tasks + live weather note |
| `prioritize my tasks` | Score = priority + due date + age + ship-blocking, **with reasons** |
| `add task: ship demo high priority due tomorrow` | Parsed, saved to memory, slotted into the queue |
| `note: …` / `remind me to …` / `add goal: …` | Persistent memory, shown on the dashboard |
| `weather` / `github` / `news` | Live connector answers (demo fallback if offline) |
| `research personal agents` | Brief from live HN + GitHub signals with next steps |
| `summarize` | Memory at a glance |
| 🍅 Focus button | 25-minute timer bound to your top task; confetti on completion |

Plus: task check-off/delete, goal progress bars, light/dark theme, live clock,
and a dashboard that updates the moment the agent acts.

## Architecture

```
public/index.html   Single-file UI (chat + dashboard). Works standalone as a
                    static demo; talks to the API when the server is present.
server.js           Zero-dependency Node http server (static + JSON API).
src/agent.js        The brain: deterministic intents for memory actions,
                    scoring/planning/summarizing/research. Optional LLM
                    upgrade for open-ended chat (env key, never required).
src/connectors.js   GitHub public API · Open-Meteo · HN Algolia.
                    4.5s timeout, 5-min cache, labelled demo fallback.
src/store.js        JSON-file memory (tasks/notes/reminders/goals/history),
                    seeded with demo data, path via DATA_FILE.
test/agent.test.js  node --test: store persistence, ranking, planning, chat
                    intents, connector labelling.
```

**Design choice — deterministic core, optional LLM.** Memory mutations
("add task…") are parsed deterministically, so they can never hallucinate.
If `OPENAI_API_KEY` or `OPENROUTER_API_KEY` is set, only open-ended questions
route to an LLM, with your memory as context. Without a key, everything still
works — important for a public demo anyone can run for free.

**Design choice — honest connectors.** Every connector result carries
`source: "live" | "demo"`. A dead API degrades to demo data with a visible
badge instead of breaking the chat.

## Deploy to Fly.io Sprites / Machines

> ⚠️ Deploying needs **your** Fly.io account (and Fly may ask for a payment
> method to verify the account, even for small/free usage). This repo is
> deploy-ready; no deploy has been performed from here.

```bash
fly auth login
fly launch --no-deploy        # accept/adjust the app name in fly.toml
fly deploy
fly open
```

Persistent memory (recommended): `fly volumes create sprite_data --size 1`,
uncomment `[mounts]` in `fly.toml`, redeploy. Optional LLM:
`fly secrets set OPENAI_API_KEY=…` (never commit keys — see `.env.example`).

The app auto-stops when idle (`auto_stop_machines = "stop"`,
`min_machines_running = 0`) and health-checks `/api/health`, so a demo
deployment costs as little as Fly allows.

## API

```
GET  /api/health                 GET  /api/state          GET /api/plan
GET  /api/connectors/weather     GET  /api/connectors/github?user=…
GET  /api/connectors/news        POST /api/chat {message}
POST /api/tasks {title,priority,due}   POST /api/tasks/:id/toggle
DELETE /api/tasks/:id            POST /api/notes · /api/goals · /api/reset
```

## Demo script (90 seconds)

1. **0:00** Open the app — "This is Sprite, my personal agent. Chat left,
   live dashboard right."
2. **0:10** Click **Plan my day** — point at the ranked blocks *and the
   reasons* ("overdue", "blocks a submission"), plus the live weather note.
3. **0:30** Type `add task: record demo video high priority due tomorrow` —
   watch it land in the priority queue instantly.
4. **0:45** Click **GitHub** and **News** chips; point at the `● live` badges.
   "Three connectors: GitHub, Open-Meteo, Hacker News — each with a labelled
   demo fallback, so it never breaks."
5. **1:05** Check off a task (confetti 🎉), start the 🍅 Focus timer.
6. **1:20** "Zero dependencies, zero API keys required, one `fly deploy` from
   running on Fly Sprites — Dockerfile and fly.toml are in the repo."
   Show the repo + this README. End.

## Hack-mas submission copy (paste-ready)

**Title:** Sprite — a personal agent with memory and live connectors

**Description:** Sprite is a personal agent that remembers your tasks, notes,
reminders and goals, plans your day with explainable priorities, and grounds
its answers in live connectors: GitHub, Open-Meteo weather, and Hacker News —
each with a labelled demo fallback so the agent never breaks when an API does.
The core is deterministic (memory actions can't hallucinate) and needs zero
API keys; add an OpenAI/OpenRouter key and open-ended chat upgrades to an LLM.
Zero npm dependencies, a single-file interactive dashboard (chat + live cards +
focus timer), tests via `node --test`, and deploy-ready for Fly.io Sprites with
the included Dockerfile and fly.toml (idle auto-stop, health checks, optional
volume for persistent memory).

**Links:** code — https://github.com/killuazoldyck69-ops/fly-hackmas-agent ·
static demo — https://killuazoldyck69-ops.github.io/fly-hackmas-agent/

## Share drafts

**Reddit (r/flyio or r/SideProject):**

> **I built a personal agent for Fly.io Hack-mas — memory, live connectors, zero dependencies**
>
> Sprite remembers my tasks/notes/goals, plans my day with *reasons* for each
> priority (not just a ranking), and checks GitHub, weather (Open-Meteo) and
> Hacker News live — every card is badged live vs demo data so it never fakes
> freshness. Memory actions are deterministic (no hallucinated tasks); an LLM
> key is optional, not required. One `npm start` locally, one `fly deploy` to
> Fly Sprites. Static demo + code: https://github.com/killuazoldyck69-ops/fly-hackmas-agent
> Feedback welcome — especially on what connector you'd add next.

**LinkedIn:**

> ✨ Meet Sprite — the personal agent I built for Fly.io Hack-mas.
>
> It remembers tasks, notes, reminders and goals; plans my day with
> explainable priorities; and grounds answers in live connectors (GitHub,
> Open-Meteo weather, Hacker News) with honest live/demo labelling. Zero
> dependencies, zero API keys required, deploy-ready for Fly.io Sprites.
>
> Try the demo / read the code: https://github.com/killuazoldyck69-ops/fly-hackmas-agent
>
> #buildinpublic #aiagents #flyio #hackathon

## License

MIT
