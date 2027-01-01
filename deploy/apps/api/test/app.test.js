import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server.js';

const USER_ID = '123e4567-e89b-42d3-a456-426614174000';

function response(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

function fakeSupabase({ consent = true } = {}) {
  const calls = [];
  const builder = (table) => {
    const state = { table, filters: [], action: 'select', payload: null };
    const api = {
      select(columns) { state.columns = columns; calls.push({ table, method: 'select', columns }); return api; },
      insert(payload) { state.action = 'insert'; state.payload = payload; calls.push({ table, method: 'insert', payload }); return api; },
      upsert(payload) { state.action = 'upsert'; state.payload = payload; calls.push({ table, method: 'upsert', payload }); return api; },
      update(payload) { state.action = 'update'; state.payload = payload; calls.push({ table, method: 'update', payload }); return api; },
      delete() { state.action = 'delete'; calls.push({ table, method: 'delete' }); return api; },
      eq(column, value) { state.filters.push([column, value]); calls.push({ table, method: 'eq', column, value }); return api; },
      order() { return api; },
      limit(value) { state.limit = value; calls.push({ table, method: 'limit', value }); return api; },
      maybeSingle: async () => {
        if (table === 'profiles') return { data: { id: USER_ID, ai_memory_consent: consent }, error: null };
        return { data: null, error: null };
      },
      single: async () => ({ data: { id: USER_ID }, error: null }),
      then(resolve, reject) {
        let data = [];
        if (table === 'companion_memory' && state.action === 'select') data = [{ summary: 'Ringkasan yang disetujui' }];
        if (table === 'affirmation_completions' && state.action === 'select') {
          data = Array.from({ length: 300 }, (_, index) => ({ affirmation_key: `health-${String(index + 1).padStart(2, '0')}` }));
        }
        return Promise.resolve({ data, error: null }).then(resolve, reject);
      },
    };
    return api;
  };
  return { client: { from: builder }, calls };
}

async function withServer(app, run) {
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await run(base);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

test('health and public config do not require authentication or expose AI keys', async () => {
  const app = createApp({
    supabaseUrl: 'https://db.example.test', supabaseKey: 'publishable-test', rateLimit: false,
    aiKey: 'do-not-return-this',
  });
  await withServer(app, async base => {
    const health = await fetch(`${base}/api/health`).then(r => r.json());
    assert.equal(health.status, 'ok');
    assert.equal(health.ai, 'misconfigured');
    const config = await fetch(`${base}/api/config`).then(r => r.json());
    assert.equal(config.supabasePublishableKey, 'publishable-test');
    assert.equal(JSON.stringify(config).includes('do-not-return-this'), false);
  });
});

test('service-role-looking keys are rejected instead of exposed', async () => {
  const payload = Buffer.from(JSON.stringify({ role: 'service_role' })).toString('base64url');
  const app = createApp({ supabaseUrl: 'https://db.example.test', supabaseKey: `header.${payload}.signature`, rateLimit: false });
  await withServer(app, async base => {
    const config = await fetch(`${base}/api/config`).then(result => result.json());
    assert.equal(config.mode, 'local');
    assert.equal(config.supabasePublishableKey, null);
    assert.equal(JSON.stringify(config).includes(payload), false);
  });
});

test('protected routes reject a missing bearer token', async () => {
  const app = createApp({ supabaseUrl: 'https://db.example.test', supabaseKey: 'publishable-test', rateLimit: false });
  await withServer(app, async base => {
    const result = await fetch(`${base}/api/goals`);
    assert.equal(result.status, 401);
    assert.match((await result.json()).error, /Bearer token/);
  });
});

test('goal and affirmation deletion are scoped to the current user', async () => {
  const db = fakeSupabase();
  const app = createApp({
    supabaseUrl: 'https://db.example.test', supabaseKey: 'publishable-test', rateLimit: false,
    authenticate(req, res, next) { req.user = { id: USER_ID }; req.supabase = db.client; next(); },
  });
  await withServer(app, async base => {
    const goalId = '123e4567-e89b-42d3-a456-426614174002';
    const goalResult = await fetch(`${base}/api/goals/${goalId}`, { method: 'DELETE' });
    assert.equal(goalResult.status, 204);
    const affirmationResult = await fetch(`${base}/api/affirmations/health`, { method: 'DELETE' });
    assert.equal(affirmationResult.status, 204);
    const invalid = await fetch(`${base}/api/affirmations/not_valid!`, { method: 'DELETE' });
    assert.equal(invalid.status, 400);
    assert.equal(db.calls.some(call => call.table === 'goals' && call.method === 'eq' && call.column === 'user_id' && call.value === USER_ID), true);
    assert.equal(db.calls.some(call => call.table === 'affirmation_completions' && call.method === 'eq' && call.column === 'affirmation_key' && call.value === 'health'), true);
  });
});

test('affirmation history returns more than 200 items and netral sessions are accepted', async () => {
  const db = fakeSupabase();
  const app = createApp({
    supabaseUrl: 'https://db.example.test', supabaseKey: 'publishable-test', rateLimit: false,
    authenticate(req, res, next) { req.user = { id: USER_ID }; req.supabase = db.client; next(); },
  });
  await withServer(app, async base => {
    const history = await fetch(`${base}/api/affirmations`).then(result => result.json());
    assert.equal(history.completions.length, 300);
    assert.equal(db.calls.some(call => call.table === 'affirmation_completions' && call.method === 'limit' && call.value === 500), true);
    const session = await fetch(`${base}/api/sessions`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: 'netral', duration_seconds: 600 }),
    });
    assert.equal(session.status, 201);
    const insert = db.calls.find(call => call.table === 'sessions' && call.method === 'insert');
    assert.equal(insert.payload.kind, 'netral');
    assert.equal(insert.payload.duration_seconds, 600);
  });
});

test('journal sleep updates and goal reactivation are validated and user-scoped', async () => {
  const db = fakeSupabase();
  const app = createApp({
    supabaseUrl: 'https://db.example.test', supabaseKey: 'publishable-test', rateLimit: false,
    authenticate(req, res, next) { req.user = { id: USER_ID }; req.supabase = db.client; next(); },
  });
  const goalId = '123e4567-e89b-42d3-a456-426614174002';
  const entryId = '123e4567-e89b-42d3-a456-426614174003';
  const patch = (base, path, body) => fetch(`${base}${path}`, {
    method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  await withServer(app, async base => {
    assert.equal((await patch(base, `/api/goals/${goalId}`, { active: 'yes' })).status, 400);
    assert.equal((await patch(base, `/api/goals/${goalId}`, { title: 'Tujuan baru', active: true })).status, 200);
    const goalUpdate = db.calls.find(call => call.table === 'goals' && call.method === 'update');
    assert.deepEqual(goalUpdate.payload, { title: 'Tujuan baru', active: true });
    assert.equal(db.calls.some(call => call.table === 'goals' && call.method === 'eq' && call.column === 'user_id' && call.value === USER_ID), true);

    assert.equal((await patch(base, `/api/journal/${entryId}`, { sleep_hours: 25 })).status, 400);
    assert.equal((await patch(base, `/api/journal/${entryId}`, { sleep_hours: 7.5 })).status, 200);
    const journalUpdate = db.calls.find(call => call.table === 'journal_entries' && call.method === 'update');
    assert.deepEqual(journalUpdate.payload, { sleep_hours: 7.5 });
    assert.equal(db.calls.some(call => call.table === 'journal_entries' && call.method === 'eq' && call.column === 'user_id' && call.value === USER_ID), true);
  });
});

test('demo companion works without sending memory and rejects invalid input', async () => {
  const db = fakeSupabase();
  const app = createApp({
    supabaseUrl: 'https://db.example.test', supabaseKey: 'publishable-test', rateLimit: false,
    authenticate(req, res, next) { req.user = { id: USER_ID }; req.supabase = db.client; next(); },
  });
  await withServer(app, async base => {
    const invalid = await fetch(`${base}/api/companion/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: '' }) });
    assert.equal(invalid.status, 400);
    const result = await fetch(`${base}/api/companion/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'Saya butuh ketenangan' }) }).then(r => r.json());
    assert.equal(result.mode, 'demo');
    assert.equal(result.memoryUsed, false);
    assert.equal(db.calls.some(call => call.table === 'companion_memory'), false);
  });
});

test('AI memory uses approved summaries only and never raw journal notes', async () => {
  const db = fakeSupabase({ consent: true });
  let providerBody;
  const app = createApp({
    supabaseUrl: 'https://db.example.test', supabaseKey: 'publishable-test', rateLimit: false,
    aiUrl: 'https://ai.example.test/chat', aiKey: 'test-key', aiModel: 'test-model', aiAllowedHosts: 'ai.example.test',
    authenticate(req, res, next) { req.user = { id: USER_ID }; req.supabase = db.client; next(); },
    fetchImpl: async (url, init) => {
      providerBody = JSON.parse(init.body);
      return response({ choices: [{ message: { content: 'Jawaban AI uji' } }] });
    },
  });
  await withServer(app, async base => {
    const result = await fetch(`${base}/api/companion/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'Bantu refleksi', includeMemory: true }) }).then(r => r.json());
    assert.equal(result.mode, 'ai');
    assert.equal(result.memoryUsed, true);
    assert.equal(providerBody.messages.some(message => message.content.includes('Ringkasan yang disetujui')), true);
    assert.equal(providerBody.messages.some(message => message.content.includes('catatan jurnal mentah')), false);
    assert.equal(db.calls.some(call => call.table === 'journal_entries'), false);
  });
});

test('malformed and missing JSON bodies return client errors instead of crashes', async () => {
  const db = fakeSupabase();
  const app = createApp({
    supabaseUrl: 'https://db.example.test', supabaseKey: 'publishable-test', rateLimit: false,
    authenticate(req, res, next) { req.user = { id: USER_ID }; req.supabase = db.client; next(); },
  });
  await withServer(app, async base => {
    const malformed = await fetch(`${base}/api/companion/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{' });
    assert.equal(malformed.status, 400);
    const missing = await fetch(`${base}/api/companion/chat`, { method: 'POST' });
    assert.equal(missing.status, 400);
  });
});

test('invalid scalar types and oversized JSON are rejected safely', async () => {
  const db = fakeSupabase();
  const app = createApp({
    supabaseUrl: 'https://db.example.test', supabaseKey: 'publishable-test', rateLimit: false,
    authenticate(req, res, next) { req.user = { id: USER_ID }; req.supabase = db.client; next(); },
  });
  await withServer(app, async base => {
    const post = (path, body) => fetch(`${base}${path}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    });
    assert.equal((await post('/api/journal', { mood: false, note: 'uji' })).status, 400);
    assert.equal((await post('/api/journal', { note: 'uji', sleep_hours: true })).status, 400);
    assert.equal((await post('/api/sessions', { kind: 'fokus', duration_seconds: true })).status, 400);
    assert.equal((await post('/api/sessions', { kind: 'invalid', duration_seconds: 600 })).status, 400);
    assert.equal((await post('/api/companion/chat', { message: 'Halo', agentMode: false })).status, 400);
    const oversized = await post('/api/companion/chat', { message: 'x'.repeat(33 * 1024) });
    assert.equal(oversized.status, 413);
  });
});

test('multi-agent mode runs safety then guide and returns agent metadata', async () => {
  const db = fakeSupabase();
  let providerCalls = 0;
  const app = createApp({
    supabaseUrl: 'https://db.example.test', supabaseKey: 'publishable-test', rateLimit: false,
    aiUrl: 'https://ai.example.test/chat', aiKey: 'test-key', aiModel: 'test-model', aiAllowedHosts: 'ai.example.test',
    authenticate(req, res, next) { req.user = { id: USER_ID }; req.supabase = db.client; next(); },
    fetchImpl: async (url, init) => {
      providerCalls += 1;
      const body = JSON.parse(init.body);
      if (body.messages[0].content.includes('crisis-safety classifier')) {
        return response({ choices: [{ message: { content: JSON.stringify({ safe: true }) } }] });
      }
      return response({ choices: [{ message: { content: 'Jawaban guide uji' } }] });
    },
  });
  await withServer(app, async base => {
    const result = await fetch(`${base}/api/companion/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'Bantu refleksi', agentMode: 'multi' }) }).then(r => r.json());
    assert.equal(result.mode, 'ai');
    assert.deepEqual(result.agents, ['safety', 'guide']);
    assert.equal(providerCalls, 2);
  });
});

test('multi-agent safety failures fail closed and provider redirects are blocked', async () => {
  const db = fakeSupabase();
  const baseOptions = {
    supabaseUrl: 'https://db.example.test', supabaseKey: 'publishable-test', rateLimit: false,
    authenticate(req, res, next) { req.user = { id: USER_ID }; req.supabase = db.client; next(); },
  };
  let providerCalls = 0;
  let providerInit;
  const unsafeApp = createApp({
    ...baseOptions,
    aiUrl: 'https://ai.example.test/chat', aiKey: 'test-key', aiModel: 'test-model', aiAllowedHosts: 'ai.example.test',
    fetchImpl: async (url, init) => {
      providerCalls += 1; providerInit = init;
      return response({ choices: [{ message: { content: JSON.stringify({ safe: false }) } }] });
    },
  });
  await withServer(unsafeApp, async base => {
    const result = await fetch(`${base}/api/companion/chat`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: 'Saya butuh bantuan', agentMode: 'multi' }),
    }).then(r => r.json());
    assert.equal(result.safetyEscalated, true);
    assert.deepEqual(result.agents, ['safety']);
    assert.match(result.reply, /darurat/i);
    assert.equal(providerCalls, 1);
    assert.equal(providerInit.redirect, 'error');
  });

  const failingApp = createApp({
    ...baseOptions,
    aiUrl: 'https://ai.example.test/chat', aiKey: 'test-key', aiModel: 'test-model', aiAllowedHosts: 'ai.example.test',
    fetchImpl: async () => { throw new Error('provider unavailable'); },
  });
  await withServer(failingApp, async base => {
    const result = await fetch(`${base}/api/companion/chat`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: 'Saya butuh bantuan', agentMode: 'multi' }),
    }).then(r => r.json());
    assert.equal(result.safetyUnavailable, true);
    assert.equal(result.safetyEscalated, true);
    assert.match(result.reply, /tidak dapat/i);
  });

  const invalidUrlApp = createApp({
    ...baseOptions,
    aiUrl: 'ftp://localhost/chat', aiKey: 'test-key', aiModel: 'test-model',
    fetchImpl: async () => { providerCalls += 1; return response({}); },
  });
  await withServer(invalidUrlApp, async base => {
    const result = await fetch(`${base}/api/companion/chat`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: 'Halo', agentMode: 'single' }),
    });
    assert.equal(result.status, 502);
  });
  assert.equal(providerCalls, 1);
});

test('AI memory requires explicit consent', async () => {
  const db = fakeSupabase({ consent: false });
  const app = createApp({
    supabaseUrl: 'https://db.example.test', supabaseKey: 'publishable-test', rateLimit: false,
    authenticate(req, res, next) { req.user = { id: USER_ID }; req.supabase = db.client; next(); },
  });
  await withServer(app, async base => {
    const result = await fetch(`${base}/api/companion/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'Halo', includeMemory: true }) });
    assert.equal(result.status, 403);
  });
});

test('local crisis input escalates safely in single AI mode without a provider call', async () => {
  const db = fakeSupabase();
  let providerCalls = 0;
  const app = createApp({
    supabaseUrl: 'https://db.example.test', supabaseKey: 'publishable-test', rateLimit: false,
    aiUrl: 'https://ai.example.test/chat', aiKey: 'test-key', aiModel: 'test-model', aiAllowedHosts: 'ai.example.test',
    authenticate(req, res, next) { req.user = { id: USER_ID }; req.supabase = db.client; next(); },
    fetchImpl: async () => { providerCalls += 1; return response({ choices: [{ message: { content: 'unexpected' } }] }); },
  });
  await withServer(app, async base => {
    for (const message of ['Saya ingin mati', 'I want to kill myself', 'Saya ingin mengakhiri hidup']) {
      const result = await fetch(`${base}/api/companion/chat`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ message, agentMode: 'single' }),
      }).then(r => r.json());
      assert.equal(result.mode, 'ai');
      assert.equal(result.safetyEscalated, true);
      assert.deepEqual(result.agents, ['safety']);
      assert.match(result.reply, /darurat/i);
    }
    assert.equal(providerCalls, 0);
  });

  const partialApp = createApp({
    supabaseUrl: 'https://db.example.test', supabaseKey: 'publishable-test', rateLimit: false,
    aiUrl: 'https://ai.example.test/chat',
    authenticate(req, res, next) { req.user = { id: USER_ID }; req.supabase = db.client; next(); },
  });
  await withServer(partialApp, async base => {
    const result = await fetch(`${base}/api/companion/chat`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: 'Saya ingin mati', agentMode: 'single' }),
    });
    assert.equal(result.status, 200);
    const body = await result.json();
    assert.equal(body.mode, 'demo');
    assert.equal(body.safetyEscalated, true);
    assert.match(body.reply, /darurat/i);
  });
});
