import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('serves the app, saves and edits sessions, isolates workspaces, and reloads SQLite data', async () => {
  const temporary = await mkdtemp(join(tmpdir(), 'next-set-test-'));
  let child;
  const token = randomUUID();
  let origin;
  async function start() {
    child = spawn(process.execPath, ['server.js'], {
      env: { ...process.env, HOST: '127.0.0.1', PORT: '0', DATABASE_PATH: join(temporary, 'test.sqlite') },
    });
    const [output] = await Promise.race([
      once(child.stdout, 'data'),
      once(child, 'exit').then(([code]) => { throw new Error('API exited before starting: ' + code); }),
    ]);
    origin = 'http://127.0.0.1:' + /port (\d+)/.exec(output.toString())[1];
  }
  async function stop() {
    if (!child || child.exitCode !== null || child.signalCode !== null) return;
    const exit = once(child, 'exit');
    child.kill();
    await exit;
  }
  function call(path, method = 'GET', body, workspace = token) {
    return fetch(origin + path, {
      method, headers: { 'Content-Type': 'application/json', 'X-Workspace': workspace },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }
  try {
    await start();
    assert.match(await (await call('/')).text(), /Training dashboard/);
    assert.equal((await (await call('/api/history/bench?demo=1')).json()).sessions.length, 6);
    const sets = Array.from({ length: 3 }, () => ({ weight: 135, reps: 10, warmup: false }));
    const session = { date: '2026-12-02', sets };
    assert.equal((await call('/api/sessions/bench', 'POST', { ...session, date: '2026-02-31' })).status, 400);
    const response = await call('/api/sessions/bench', 'POST', session);
    assert.equal(response.status, 201);
    const { id } = await response.json();
    assert.equal((await call('/api/sessions/bench/' + id, 'PUT', session, randomUUID())).status, 404);
    let history = await (await call('/api/history/bench')).json();
    assert.equal(history.next.weight, 140);
    const updated = { ...session, sets: [{ ...sets[0], reps: 7 }, ...sets.slice(1)] };
    assert.equal((await call('/api/sessions/bench/' + id, 'PUT', updated)).status, 200);
    assert.equal((await call('/api/plan/bench', 'PUT', { low: 7, high: 9, target: 3, step: 2.5 })).status, 200);
    await stop();
    await start();
    history = await (await call('/api/history/bench')).json();
    assert.equal(history.sessions.length, 1);
    assert.deepEqual(history.sessions[0].sets, updated.sets);
    assert.equal(history.next.weight, 135);
    assert.equal(history.plan.step, 2.5);
    assert.equal((await (await call('/api/history/bench', 'GET', undefined, randomUUID())).json()).sessions.length, 0);
  } finally {
    await stop();
    await rm(temporary, { recursive: true, force: true });
  }
});
