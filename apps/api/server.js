import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createClient } from '@supabase/supabase-js';

const app = express();
const port = Number(process.env.PORT || 4000);
const supabaseUrl = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || '';

app.use(cors({ origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true }));
app.use(express.json({ limit: '32kb' }));

const asyncRoute = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const dbError = (res, error) => {
  console.error(error?.message || error);
  return res.status(400).json({ error: error?.message || 'Database request failed' });
};
const cleanText = (value, max, required = false) => {
  if (value === undefined || value === null || value === '') return required ? undefined : null;
  if (typeof value !== 'string' || value.length > max) return undefined;
  const trimmed = value.trim();
  if (required && !trimmed) return undefined;
  return trimmed || null;
};

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'swara-kesadaran-api' });
});

app.use('/api', (req, res, next) => {
  if (!supabaseUrl || !supabaseAnonKey) {
    return res.status(503).json({ error: 'Supabase environment is not configured' });
  }
  next();
});

// Verify the user's access token, then use a user-scoped Supabase client so RLS applies.
app.use('/api', async (req, res, next) => {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) return res.status(401).json({ error: 'Bearer token required' });

    const authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: supabaseAnonKey, Authorization: `Bearer ${token}` },
    });
    if (!authResponse.ok) return res.status(401).json({ error: 'Invalid or expired user token' });

    const user = await authResponse.json();
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    req.user = user;
    req.supabase = supabase;
    next();
  } catch (error) {
    next(error);
  }
});

app.get('/api/me', asyncRoute(async (req, res) => {
  const { data, error } = await req.supabase.from('profiles').select('*').eq('id', req.user.id).maybeSingle();
  if (error) return dbError(res, error);
  res.json({ profile: data });
}));

app.patch('/api/me/consent', asyncRoute(async (req, res) => {
  if (typeof req.body.ai_memory_consent !== 'boolean') {
    return res.status(400).json({ error: 'ai_memory_consent must be boolean' });
  }
  const consent = req.body.ai_memory_consent;
  const { data, error } = await req.supabase.from('profiles').upsert({
    id: req.user.id,
    ai_memory_consent: consent,
    ai_memory_consent_at: consent ? new Date().toISOString() : null,
  }, { onConflict: 'id' }).select().single();
  if (error) return dbError(res, error);
  res.json({ profile: data });
}));

app.get('/api/goals', asyncRoute(async (req, res) => {
  const { data, error } = await req.supabase.from('goals').select('*').order('created_at', { ascending: false });
  if (error) return dbError(res, error);
  res.json({ goals: data });
}));

app.post('/api/goals', asyncRoute(async (req, res) => {
  const title = cleanText(req.body.title, 140, true);
  const note = cleanText(req.body.note, 1000);
  if (!title || note === undefined) return res.status(400).json({ error: 'Invalid goal title or note' });
  const { data, error } = await req.supabase.from('goals').insert({ user_id: req.user.id, title, note }).select().single();
  if (error) return dbError(res, error);
  res.status(201).json({ goal: data });
}));

app.patch('/api/goals/:id', asyncRoute(async (req, res) => {
  const updates = {};
  if (Object.hasOwn(req.body, 'title')) {
    const title = cleanText(req.body.title, 140, true);
    if (!title) return res.status(400).json({ error: 'Invalid goal title' });
    updates.title = title;
  }
  if (Object.hasOwn(req.body, 'note')) {
    const note = cleanText(req.body.note, 1000);
    if (note === undefined) return res.status(400).json({ error: 'Invalid goal note' });
    updates.note = note;
  }
  if (Object.hasOwn(req.body, 'active')) {
    if (typeof req.body.active !== 'boolean') return res.status(400).json({ error: 'active must be boolean' });
    updates.active = req.body.active;
  }
  if (!Object.keys(updates).length) return res.status(400).json({ error: 'No valid updates provided' });
  const { data, error } = await req.supabase.from('goals').update(updates).eq('id', req.params.id).eq('user_id', req.user.id).select();
  if (error) return dbError(res, error);
  res.json({ goals: data });
}));

app.delete('/api/goals/:id', asyncRoute(async (req, res) => {
  const { error } = await req.supabase.from('goals').delete().eq('id', req.params.id).eq('user_id', req.user.id);
  if (error) return dbError(res, error);
  res.status(204).end();
}));

app.get('/api/journal', asyncRoute(async (req, res) => {
  const { data, error } = await req.supabase.from('journal_entries').select('*').order('reflected_at', { ascending: false }).limit(50);
  if (error) return dbError(res, error);
  res.json({ entries: data });
}));

app.post('/api/journal', asyncRoute(async (req, res) => {
  const allowedMood = new Set(['Tenang', 'Baik', 'Biasa saja', 'Lebih sulit', 'Sulit']);
  const mood = req.body.mood || null;
  const note = cleanText(req.body.note, 1200);
  const sleepHours = req.body.sleep_hours === undefined || req.body.sleep_hours === null || req.body.sleep_hours === '' ? null : Number(req.body.sleep_hours);
  if (mood && !allowedMood.has(mood)) return res.status(400).json({ error: 'Invalid mood' });
  if (note === undefined) return res.status(400).json({ error: 'Invalid journal note' });
  if (sleepHours !== null && (!Number.isFinite(sleepHours) || sleepHours < 0 || sleepHours > 24)) {
    return res.status(400).json({ error: 'Invalid sleep hours' });
  }
  const { data, error } = await req.supabase.from('journal_entries').insert({
    user_id: req.user.id,
    mood,
    note,
    sleep_hours: sleepHours,
  }).select().single();
  if (error) return dbError(res, error);
  res.status(201).json({ entry: data });
}));

app.get('/api/sessions', asyncRoute(async (req, res) => {
  const { data, error } = await req.supabase.from('sessions').select('*').order('started_at', { ascending: false }).limit(50);
  if (error) return dbError(res, error);
  res.json({ sessions: data });
}));

app.post('/api/sessions', asyncRoute(async (req, res) => {
  const allowedKinds = new Set(['relaksasi', 'fokus', 'istirahat']);
  const kind = req.body.kind;
  const durationSeconds = req.body.duration_seconds === undefined || req.body.duration_seconds === null ? null : Number(req.body.duration_seconds);
  if (!allowedKinds.has(kind)) return res.status(400).json({ error: 'Invalid session kind' });
  if (durationSeconds !== null && (!Number.isInteger(durationSeconds) || durationSeconds < 0)) {
    return res.status(400).json({ error: 'Invalid duration' });
  }
  const { data, error } = await req.supabase.from('sessions').insert({
    user_id: req.user.id,
    kind,
    duration_seconds: durationSeconds,
  }).select().single();
  if (error) return dbError(res, error);
  res.status(201).json({ session: data });
}));

async function hasMemoryConsent(req, res) {
  const { data: profile, error } = await req.supabase.from('profiles').select('ai_memory_consent').eq('id', req.user.id).maybeSingle();
  if (error) {
    dbError(res, error);
    return false;
  }
  if (!profile?.ai_memory_consent) {
    res.status(403).json({ error: 'AI memory consent is required' });
    return false;
  }
  return true;
}

app.get('/api/companion/memory', asyncRoute(async (req, res) => {
  if (!await hasMemoryConsent(req, res)) return;
  const { data, error } = await req.supabase.from('companion_memory').select('*').order('created_at', { ascending: false }).limit(20);
  if (error) return dbError(res, error);
  res.json({ memories: data });
}));

app.post('/api/companion/memory', asyncRoute(async (req, res) => {
  if (!await hasMemoryConsent(req, res)) return;
  const allowedKinds = new Set(['goal', 'reflection_summary', 'preference']);
  const kind = req.body.kind;
  const summary = cleanText(req.body.summary, 1000, true);
  if (!allowedKinds.has(kind) || !summary) return res.status(400).json({ error: 'Invalid memory kind or summary' });
  const { data, error } = await req.supabase.from('companion_memory').insert({
    user_id: req.user.id,
    kind,
    summary,
  }).select().single();
  if (error) return dbError(res, error);
  res.status(201).json({ memory: data });
}));

app.use((error, req, res, next) => {
  console.error(error?.message || error);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Swara Kesadaran API listening on 0.0.0.0:${port}`);
});
