import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { defaults, exercises, recommend, summarize, validPlan, validSession } from './training.js';

const databasePath = process.env.DATABASE_PATH || 'data/next-set.sqlite';
if (databasePath !== ':memory:') mkdirSync(dirname(databasePath), { recursive: true });
const db = new DatabaseSync(databasePath);
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY, workspace TEXT NOT NULL, exercise TEXT NOT NULL,
    date TEXT NOT NULL, saved_at INTEGER NOT NULL, sets TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS exercise_history ON sessions(workspace, exercise, date, saved_at);
  CREATE TABLE IF NOT EXISTS plans (
    workspace TEXT NOT NULL, exercise TEXT NOT NULL, settings TEXT NOT NULL,
    PRIMARY KEY (workspace, exercise)
  );
`);

const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/style.css', ['style.css', 'text/css']],
  ['/app.js', ['app.js', 'text/javascript']],
].map(([path, [file, type]]) => [path, { type, body: readFileSync(new URL('./public/' + file, import.meta.url)) }]));

function reply(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(body));
}

async function bodyFrom(request) {
  let body = '';
  for await (const chunk of request) {
    body += chunk;
    if (Buffer.byteLength(body) > 16384) return null;
  }
  try { return JSON.parse(body); } catch { return null; }
}

function demo(exercise) {
  const today = new Date();
  return [[8, 8, 7], [9, 8, 8], [10, 9, 8], [10, 10, 10], [8, 8, 7], [10, 10, 10]].map((reps, i) => {
    const date = new Date(today);
    date.setUTCDate(date.getUTCDate() - 3 - (5 - i) * 7);
    const weight = exercise.start + Math.floor(i / 2) * exercise.step;
    return { id: 'demo-' + i, date: date.toISOString().slice(0, 10), sets: reps.map(count => ({ weight, reps: count, warmup: false })), demo: true };
  });
}

const server = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self'; script-src 'self'; frame-ancestors 'none'");
  try {
    const url = new URL(req.url, 'http://localhost');
    const asset = assets.get(url.pathname);
    if (req.method === 'GET' && asset) {
      res.writeHead(200, { 'Content-Type': asset.type + '; charset=utf-8' });
      return res.end(asset.body);
    }
    if (req.method === 'GET' && url.pathname === '/api/health') return reply(res, 200, { ok: true });
    if (req.method === 'GET' && url.pathname === '/api/exercises') return reply(res, 200, exercises);

    const match = /^\/api\/(history|sessions|plan)\/([a-z]+)(?:\/([a-f0-9-]{36}))?$/.exec(url.pathname);
    const exercise = exercises.find(item => item.id === match?.[2]);
    if (!exercise) return reply(res, 404, { error: 'This route does not exist.' });

    const token = req.headers['x-workspace'];
    if (typeof token !== 'string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(token)) {
      return reply(res, 400, { error: 'A valid workspace is required.' });
    }

    const [, route, id, sessionId] = match;
    const sample = url.searchParams.get('demo') === '1';
    const workspace = sample ? 'demo-' + token : token;
    if (route === 'history' && req.method === 'GET' && !sessionId) {
      const sessions = db.prepare(
        'SELECT id, date, sets FROM sessions WHERE workspace = ? AND exercise = ? ORDER BY date DESC, saved_at DESC, id DESC LIMIT 250'
      ).all(workspace, id).reverse().map(row => ({ ...row, sets: JSON.parse(row.sets) }));
      if (sample) sessions.unshift(...demo(exercise));
      sessions.sort((a, b) => a.date.localeCompare(b.date));
      const saved = db.prepare('SELECT settings FROM plans WHERE workspace = ? AND exercise = ?').get(workspace, id);
      const plan = saved ? JSON.parse(saved.settings) : { ...defaults, step: exercise.step };
      return reply(res, 200, { sessions: sessions.map(session => ({ ...session, stats: summarize(session.sets) })), plan, next: recommend(sessions.at(-1), plan) });
    }
    if (route === 'plan' && req.method === 'PUT' && !sessionId) {
      const plan = await bodyFrom(req);
      if (!validPlan(plan)) return reply(res, 400, { error: 'Check your rep range, number of sets, and weight increment.' });
      const { low, high, target, step } = plan;
      db.prepare('INSERT INTO plans VALUES (?, ?, ?) ON CONFLICT(workspace, exercise) DO UPDATE SET settings = excluded.settings')
        .run(workspace, id, JSON.stringify({ low, high, target, step }));
      return reply(res, 200, { ok: true });
    }
    if (route === 'sessions' && ['POST', 'PUT'].includes(req.method) && (req.method === 'PUT') === Boolean(sessionId)) {
      const session = await bodyFrom(req);
      if (!session || !validSession(session)) return reply(res, 400, { error: 'Enter a valid date, weight from 0 to 2,000 lb, and 1 to 100 whole reps per set.' });
      const sets = JSON.stringify(session.sets.map(({ weight, reps, warmup }) => ({ weight, reps, warmup })));
      if (sessionId) {
        const result = db.prepare('UPDATE sessions SET date = ?, sets = ? WHERE id = ? AND workspace = ? AND exercise = ?')
          .run(session.date, sets, sessionId, workspace, id);
        return result.changes ? reply(res, 200, { id: sessionId }) : reply(res, 404, { error: 'Session could not be found.' });
      }
      const newId = randomUUID();
      db.prepare('INSERT INTO sessions VALUES (?, ?, ?, ?, ?, ?)').run(newId, workspace, id, session.date, Date.now(), sets);
      return reply(res, 201, { id: newId });
    }
    return reply(res, 405, { error: 'This action is unavailable.' });
  } catch (error) {
    console.error(error);
    if (!res.headersSent) reply(res, 500, { error: 'Could not complete the request. Try again.' });
  }
});

server.listen(Number(process.env.PORT ?? 3000), process.env.HOST || '0.0.0.0', () => {
  console.log(`Next Set listening on port ${server.address().port}`);
});
