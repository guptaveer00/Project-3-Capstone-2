# Next Set

Next Set is a strength training log that explains its next-session weight suggestions. Its data flow links a browser UI, a Node HTTP API, and SQLite. The progress chart lets you look at estimated one-rep max, working-set volume, and best-set weight, then inspect the sets behind each point.

## Try it

1. Open **Sample data** and select Bench press.
2. Select a chart point to see the sets from that session.
3. In the logger, enter three working sets of 8, 8, and 7 reps at the suggested weight. Save the session. The planner will explain why it suggests repeating that weight.
4. Edit the new session through **Sessions**. Give all three sets 10 reps and save again. The suggested weight increases by the configured increment.
5. Switch to **My training** for an empty log scoped to this browser.

The feature worth showing in the demo is the explanation next to the recommendation. The result changes when you edit the source sets, so you can see exactly which logging inputs drove the decision.

## Run locally

Install Node.js 22.13 or newer, then run these commands at the repo root.

```sh
npm test
npm start
```

Open http://localhost:3000. No third-party package installation or API keys are needed. On every push, GitHub Actions runs the same test suite.

## Deployment and data

The included Render Blueprint starts a Node web service and checks `/api/health`. It can also be configured as a web service with build command `npm test` and start command `npm start`. The free demo can lose logged sessions if the host restarts or redeploys. With a persistent volume, set `DATABASE_PATH` to a file on that volume. Locally, the database defaults to `data/next-set.sqlite` and is ignored by Git.

The browser generates a random workspace token and stores it locally. The API scopes every read and write to that token and the selected workspace. These are browser-specific demo workspaces without account recovery or cross-device sync. The project uses no account credentials or external API keys.

## AI use

OpenAI Codex generated the implementation, tests, deployment configuration, and documentation in this repository after Veer selected the strength-training tracker idea. See the [prompt log](prompt_log.md) for the interaction that led to this build.

## AI-generated technical documentation

- `public/app.js` sends requests and renders the dashboard, chart, history, and logger.
- `server.js` serves the UI, validates requests, and persists sets and per-exercise training targets in SQLite.
- `training.js` computes statistics and explains how the latest session changes the next-session weight.
- `test/` covers progression behavior, warm-ups, invalid dates, persistence, and workspace isolation.
