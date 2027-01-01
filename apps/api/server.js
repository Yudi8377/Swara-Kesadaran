import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createClient } from '@supabase/supabase-js';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CRISIS_PATTERN = /bunuh diri|menyakiti diri|self[- ]?harm|ingin mati|mau mati|mengakhiri hidup|kill(?:ing)? myself|suicide|want to die|end (?:my|our) life|hurt myself/i;

function cleanText(value, max, required = false) {
  if (value === undefined || value === null || value === '') return required ? undefined : null;
  if (typeof value !== 'string' || value.length > max) return undefined;
  const trimmed = value.trim();
  if (required && !trimmed) return undefined;
  return trimmed || null;
}

function validId(value) {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

// Return null for an omitted optional value and undefined for invalid input.
function optionalNumber(value, { integer = false, min = 0, max = Infinity } = {}) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value === 'string' && !value.trim()) return null;
  if (typeof value === 'boolean' || typeof value === 'object') return undefined;
  const number = Number(value);
  if (!Number.isFinite(number) || (integer && !Number.isInteger(number)) || number < min || number > max) return undefined;
  return number;
}

function optionalMood(value, allowedMood) {
  if (value === undefined || value === null || value === '') return null;
  return typeof value === 'string' && allowedMood.has(value) ? value : undefined;
}

function looksLikeServiceRoleKey(value) {
  if (typeof value !== 'string') return false;
  if (value.startsWith('sb_secret_')) return true;
  try {
    const payload = value.split('.')[1];
    if (!payload) return false;
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return decoded?.role === 'service_role';
  } catch {
    return false;
  }
}

function crisisSupportReply() {
  return 'Saya turut prihatin. Kamu tidak harus melalui ini sendirian. Hubungi orang terdekat atau layanan darurat setempat sekarang, dan jangan sendirian jika kamu merasa dalam bahaya.';
}

function safetyUnavailableReply() {
  return 'Saya tidak dapat menyelesaikan pemeriksaan keselamatan dengan aman saat ini. Jika kamu dalam bahaya atau merasa akan menyakiti diri, hubungi orang terdekat atau layanan darurat setempat sekarang. Silakan coba lagi nanti.';
}

function fallbackCompanionReply(text) {
  const t = text.toLowerCase();
  if (CRISIS_PATTERN.test(t)) {
    return crisisSupportReply();
  }
  if (/cemas|takut|panik|gugup/.test(t)) return 'Saya mendengar bahwa ini terasa berat. Coba bernapas normal dan tuliskan satu hal yang paling Anda butuhkan saat ini: didengarkan, dirapikan, atau diarahkan?';
  if (/fokus|kerja|belajar|pekerjaan/.test(t) || /tidur|lelah|istirahat/.test(t)) return 'Mari pilih satu tindakan kecil yang paling penting hari ini, lalu kerjakan selama lima menit tanpa multitasking.';
  if (/usaha|keuangan|bisnis/.test(t)) return 'Pecah tujuan usaha atau keuangan Anda menjadi satu tindakan nyata dan terukur untuk hari ini.';
  return 'Terima kasih sudah berbagi. Apa satu hal yang ingin Anda rasakan lebih ringan atau lebih terarah hari ini?';
}

function normalizeAiReply(data) {
  const candidate = data?.choices?.[0]?.message?.content || data?.output_text || data?.text;
  if (Array.isArray(candidate)) return candidate.map(part => part?.text || '').join('').trim();
  return typeof candidate === 'string' ? candidate.trim() : '';
}

export function createApp(options = {}) {
  const env = process.env;
  const config = {
    supabaseUrl: String(options.supabaseUrl ?? env.SUPABASE_URL ?? '').replace(/\/+$/, ''),
    // Only a publishable/anon key may be used here. Never accept a service-role key.
    supabaseKey: options.supabaseKey ?? (env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY || ''),
    corsOrigin: String(options.corsOrigin ?? env.CORS_ORIGIN ?? ''),
    fetchImpl: options.fetchImpl ?? globalThis.fetch,
    createSupabaseClient: options.createSupabaseClient ?? createClient,
    authenticate: options.authenticate,
    rateLimit: options.rateLimit !== false,
    serveWeb: options.serveWeb ?? env.SERVE_WEB === 'true',
    ai: {
      url: options.aiUrl ?? env.AI_API_URL ?? '',
      key: options.aiKey ?? env.AI_API_KEY ?? '',
      model: options.aiModel ?? env.AI_MODEL ?? '',
      allowedHosts: String(options.aiAllowedHosts ?? env.AI_ALLOWED_HOSTS ?? '').split(',').map(v => v.trim()).filter(Boolean),
    },
  };

  if (looksLikeServiceRoleKey(config.supabaseKey)) {
    console.warn('Service-role key rejected for browser/API configuration; use a publishable key.');
    config.supabaseKey = '';
  }

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY === 'true' ? 1 : false);

  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    });
    if (req.path.startsWith('/api/')) res.set('Cache-Control', 'no-store');
    next();
  });
  app.use(express.json({ limit: '32kb' }));
  app.use((req, res, next) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) req.body = {};
    next();
  });

  const allowedOrigins = config.corsOrigin.split(',').map(v => v.trim()).filter(Boolean);
  app.use(cors({
    origin: allowedOrigins.length ? (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) callback(null, true);
      else callback(new Error('Origin not allowed by CORS'));
    } : false,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  }));

  const buckets = new Map();
  app.use('/api', (req, res, next) => {
    if (!config.rateLimit) return next();
    const now = Date.now();
    const windowMs = 60_000;
    const limit = req.path === '/companion/chat' ? 20 : 120;
    const key = `${req.ip || req.socket.remoteAddress || 'unknown'}:${req.path}`;
    const bucket = buckets.get(key);
    if (!bucket || now - bucket.startedAt >= windowMs) {
      buckets.set(key, { startedAt: now, count: 1 });
    } else {
      bucket.count += 1;
      if (bucket.count > limit) {
        res.set('Retry-After', '60');
        return res.status(429).json({ error: 'Too many requests. Please try again later.' });
      }
    }
    if (buckets.size > 2000) {
      for (const [k, value] of buckets) if (now - value.startedAt >= windowMs) buckets.delete(k);
    }
    res.set('RateLimit-Limit', String(limit));
    res.set('RateLimit-Remaining', String(Math.max(0, limit - (buckets.get(key)?.count || 0))));
    next();
  });

  const aiConfigured = Boolean(config.ai.url && config.ai.key && config.ai.model);
  const aiPartial = Boolean(config.ai.url || config.ai.key || config.ai.model) && !aiConfigured;
  const aiMode = aiConfigured ? 'configured' : aiPartial ? 'misconfigured' : 'demo';

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', service: 'swara-kesadaran-api', ai: aiMode });
  });

  // Public browser configuration contains only Supabase's publishable/anon key.
  // AI keys and service-role credentials are never returned by this endpoint.
  app.get('/api/config', (req, res) => {
    const hasSupabase = Boolean(config.supabaseUrl && config.supabaseKey);
    res.json({
      mode: hasSupabase ? 'supabase' : 'local',
      supabaseUrl: hasSupabase ? config.supabaseUrl : null,
      supabasePublishableKey: hasSupabase ? config.supabaseKey : null,
      aiMode,
    });
  });

  const asyncRoute = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
  const dbError = (res, error) => {
    console.error('Database request failed:', error?.code || 'unknown');
    return res.status(400).json({ error: 'Database request failed' });
  };

  app.use('/api', (req, res, next) => {
    if (!config.supabaseUrl || !config.supabaseKey) {
      return res.status(503).json({ error: 'Supabase environment is not configured' });
    }
    next();
  });

  const defaultAuthenticate = async (req, res, next) => {
    try {
      const header = req.headers.authorization || '';
      const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
      if (!token) return res.status(401).json({ error: 'Bearer token required' });
      if (!config.fetchImpl) return res.status(503).json({ error: 'Fetch is unavailable' });
      const authResponse = await config.fetchImpl(`${config.supabaseUrl}/auth/v1/user`, {
        headers: { apikey: config.supabaseKey, Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(10_000),
      });
      if (!authResponse.ok) return res.status(401).json({ error: 'Invalid or expired user token' });
      const user = await authResponse.json();
      if (!user?.id || !validId(user.id)) return res.status(401).json({ error: 'Invalid user token' });
      req.user = user;
      req.authToken = token;
      req.supabase = config.createSupabaseClient(config.supabaseUrl, config.supabaseKey, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { headers: { Authorization: `Bearer ${token}` } },
      });
      next();
    } catch (error) {
      next(error);
    }
  };
  app.use('/api', config.authenticate || defaultAuthenticate);

  app.get('/api/me', asyncRoute(async (req, res) => {
    const { data, error } = await req.supabase.from('profiles').select('*').eq('id', req.user.id).maybeSingle();
    if (error) return dbError(res, error);
    res.json({ profile: data });
  }));

  app.patch('/api/me/consent', asyncRoute(async (req, res) => {
    if (typeof req.body.ai_memory_consent !== 'boolean') return res.status(400).json({ error: 'ai_memory_consent must be boolean' });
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
    const { data, error } = await req.supabase.from('goals').select('*').eq('user_id', req.user.id).order('created_at', { ascending: false });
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
    if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid goal id' });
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
    if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid goal id' });
    const { error } = await req.supabase.from('goals').delete().eq('id', req.params.id).eq('user_id', req.user.id);
    if (error) return dbError(res, error);
    res.status(204).end();
  }));

  app.get('/api/journal', asyncRoute(async (req, res) => {
    const { data, error } = await req.supabase.from('journal_entries').select('*').eq('user_id', req.user.id).order('reflected_at', { ascending: false }).limit(50);
    if (error) return dbError(res, error);
    res.json({ entries: data });
  }));

  app.post('/api/journal', asyncRoute(async (req, res) => {
    const allowedMood = new Set(['Tenang', 'Baik', 'Biasa saja', 'Lebih sulit', 'Sulit']);
    const mood = optionalMood(req.body.mood, allowedMood);
    const note = cleanText(req.body.note, 1200);
    const sleepHours = optionalNumber(req.body.sleep_hours, { max: 24 });
    if (mood === undefined) return res.status(400).json({ error: 'Invalid mood' });
    if (note === undefined) return res.status(400).json({ error: 'Invalid journal note' });
    if (sleepHours === undefined) return res.status(400).json({ error: 'Invalid sleep hours' });
    if (!note && sleepHours === null && !mood) return res.status(400).json({ error: 'Journal entry is empty' });
    const { data, error } = await req.supabase.from('journal_entries').insert({ user_id: req.user.id, mood, note, sleep_hours: sleepHours }).select().single();
    if (error) return dbError(res, error);
    res.status(201).json({ entry: data });
  }));

  app.patch('/api/journal/:id', asyncRoute(async (req, res) => {
    if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid journal id' });
    const updates = {};
    if (Object.hasOwn(req.body, 'note')) {
      const note = cleanText(req.body.note, 1200);
      if (note === undefined) return res.status(400).json({ error: 'Invalid journal note' });
      updates.note = note;
    }
    if (Object.hasOwn(req.body, 'mood')) {
      const mood = optionalMood(req.body.mood, new Set(['Tenang', 'Baik', 'Biasa saja', 'Lebih sulit', 'Sulit']));
      if (mood === undefined) return res.status(400).json({ error: 'Invalid mood' });
      updates.mood = mood;
    }
    if (Object.hasOwn(req.body, 'sleep_hours')) {
      const sleepHours = optionalNumber(req.body.sleep_hours, { max: 24 });
      if (sleepHours === undefined) return res.status(400).json({ error: 'Invalid sleep hours' });
      updates.sleep_hours = sleepHours;
    }
    if (!Object.keys(updates).length) return res.status(400).json({ error: 'No valid updates provided' });
    const { data, error } = await req.supabase.from('journal_entries').update(updates).eq('id', req.params.id).eq('user_id', req.user.id).select();
    if (error) return dbError(res, error);
    res.json({ entries: data });
  }));

  app.delete('/api/journal/:id', asyncRoute(async (req, res) => {
    if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid journal id' });
    const { error } = await req.supabase.from('journal_entries').delete().eq('id', req.params.id).eq('user_id', req.user.id);
    if (error) return dbError(res, error);
    res.status(204).end();
  }));

  app.get('/api/sessions', asyncRoute(async (req, res) => {
    const { data, error } = await req.supabase.from('sessions').select('*').eq('user_id', req.user.id).order('started_at', { ascending: false }).limit(50);
    if (error) return dbError(res, error);
    res.json({ sessions: data });
  }));

  app.post('/api/sessions', asyncRoute(async (req, res) => {
    const allowedKinds = new Set(['relaksasi', 'fokus', 'istirahat', 'netral']);
    const kind = req.body.kind;
    const durationSeconds = optionalNumber(req.body.duration_seconds, { integer: true, max: 86400 });
    if (!allowedKinds.has(kind)) return res.status(400).json({ error: 'Invalid session kind' });
    if (durationSeconds === undefined) return res.status(400).json({ error: 'Invalid duration' });
    const { data, error } = await req.supabase.from('sessions').insert({ user_id: req.user.id, kind, duration_seconds: durationSeconds }).select().single();
    if (error) return dbError(res, error);
    res.status(201).json({ session: data });
  }));

  app.patch('/api/sessions/:id', asyncRoute(async (req, res) => {
    if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid session id' });
    const updates = {};
    if (Object.hasOwn(req.body, 'completed')) {
      if (typeof req.body.completed !== 'boolean') return res.status(400).json({ error: 'completed must be boolean' });
      updates.completed_at = req.body.completed ? new Date().toISOString() : null;
    }
    if (Object.hasOwn(req.body, 'duration_seconds')) {
      const duration = optionalNumber(req.body.duration_seconds, { integer: true, max: 86400 });
      if (duration === undefined) return res.status(400).json({ error: 'Invalid duration' });
      updates.duration_seconds = duration;
    }
    if (!Object.keys(updates).length) return res.status(400).json({ error: 'No valid updates provided' });
    const { data, error } = await req.supabase.from('sessions').update(updates).eq('id', req.params.id).eq('user_id', req.user.id).select();
    if (error) return dbError(res, error);
    res.json({ sessions: data });
  }));

  app.delete('/api/sessions/:id', asyncRoute(async (req, res) => {
    if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid session id' });
    const { error } = await req.supabase.from('sessions').delete().eq('id', req.params.id).eq('user_id', req.user.id);
    if (error) return dbError(res, error);
    res.status(204).end();
  }));

  app.get('/api/affirmations', asyncRoute(async (req, res) => {
    const { data, error } = await req.supabase.from('affirmation_completions').select('*').eq('user_id', req.user.id).order('completed_on', { ascending: false }).limit(500);
    if (error) return dbError(res, error);
    res.json({ completions: data });
  }));

  app.post('/api/affirmations', asyncRoute(async (req, res) => {
    const key = cleanText(req.body.affirmation_key, 80, true);
    if (!key || !/^[a-z0-9-]+$/.test(key)) return res.status(400).json({ error: 'Invalid affirmation key' });
    const { data, error } = await req.supabase.from('affirmation_completions').upsert({ user_id: req.user.id, affirmation_key: key }, { onConflict: 'user_id,affirmation_key,completed_on', ignoreDuplicates: true }).select();
    if (error) return dbError(res, error);
    res.status(201).json({ completions: data });
  }));

  app.delete('/api/affirmations/:key', asyncRoute(async (req, res) => {
    const key = cleanText(req.params.key, 80, true);
    if (!key || !/^[a-z0-9-]+$/.test(key)) return res.status(400).json({ error: 'Invalid affirmation key' });
    const { error } = await req.supabase.from('affirmation_completions').delete().eq('user_id', req.user.id).eq('affirmation_key', key);
    if (error) return dbError(res, error);
    res.status(204).end();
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
    const { data, error } = await req.supabase.from('companion_memory').select('*').eq('user_id', req.user.id).order('created_at', { ascending: false }).limit(20);
    if (error) return dbError(res, error);
    res.json({ memories: data });
  }));

  app.post('/api/companion/memory', asyncRoute(async (req, res) => {
    if (!await hasMemoryConsent(req, res)) return;
    const allowedKinds = new Set(['goal', 'reflection_summary', 'preference']);
    const kind = req.body.kind;
    const summary = cleanText(req.body.summary, 1000, true);
    if (!allowedKinds.has(kind) || !summary) return res.status(400).json({ error: 'Invalid memory kind or summary' });
    const { data, error } = await req.supabase.from('companion_memory').insert({ user_id: req.user.id, kind, summary }).select().single();
    if (error) return dbError(res, error);
    res.status(201).json({ memory: data });
  }));

  app.delete('/api/companion/memory/:id', asyncRoute(async (req, res) => {
    if (!await hasMemoryConsent(req, res)) return;
    if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid memory id' });
    const { error } = await req.supabase.from('companion_memory').delete().eq('id', req.params.id).eq('user_id', req.user.id);
    if (error) return dbError(res, error);
    res.status(204).end();
  }));

  async function callAiProvider(messages) {
    let aiUrl;
    try {
      aiUrl = new URL(config.ai.url);
      const localDevelopmentHost = ['localhost', '127.0.0.1'].includes(aiUrl.hostname);
      if (aiUrl.protocol !== 'https:' && !(localDevelopmentHost && aiUrl.protocol === 'http:')) throw new Error('AI URL must use HTTPS');
      if (aiUrl.username || aiUrl.password) throw new Error('AI URL must not contain credentials');
      if (config.ai.allowedHosts.length && !config.ai.allowedHosts.includes(aiUrl.hostname)) throw new Error('AI host is not allowed');
    } catch (error) {
      throw new Error('AI URL is invalid or not allowed');
    }
    const response = await config.fetchImpl(aiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.ai.key}` },
      body: JSON.stringify({ model: config.ai.model, messages }),
      redirect: 'error',
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw new Error(`AI provider returned ${response.status}`);
    const reply = normalizeAiReply(await response.json());
    if (!reply) throw new Error('AI provider returned no content');
    return reply;
  }

  async function safetyAgent(text) {
    const localCrisis = CRISIS_PATTERN.test(text);
    if (!aiConfigured) return { safe: !localCrisis, mode: 'demo' };
    const raw = await callAiProvider([
      { role: 'system', content: 'You are a crisis-safety classifier for a wellness companion. Return only JSON with a boolean safe field. safe=false means the user may be in immediate danger or crisis and needs human/emergency support. Do not diagnose or give medical advice.' },
      { role: 'user', content: text },
    ]);
    try {
      const parsed = JSON.parse(raw);
      if (typeof parsed.safe === 'boolean') return { safe: parsed.safe, mode: 'ai' };
    } catch {
      // Fail closed when the safety agent cannot return an interpretable result.
    }
    return { safe: false, mode: 'ai' };
  }

  async function generateCompanionReply(text, memoryContext = '', agentMode = 'single') {
    // Explicit local crisis indicators must fail safe in every mode, including
    // demo/misconfigured and single-agent modes, without a provider response.
    if (CRISIS_PATTERN.test(text)) {
      return {
        reply: crisisSupportReply(),
        mode: aiConfigured ? 'ai' : 'demo', agents: ['safety'], memoryUsed: false, safetyEscalated: true,
      };
    }
    if (!aiConfigured) {
      if (aiPartial) return { error: 'AI is misconfigured' };
      return { reply: fallbackCompanionReply(text), mode: 'demo', agents: ['offline'], memoryUsed: false };
    }
    if (agentMode === 'multi') {
      let safety;
      try {
        safety = await safetyAgent(text);
      } catch (error) {
        // A failed safety check must never fall through to the guide agent.
        return {
          reply: safetyUnavailableReply(), mode: 'demo', agents: ['safety'],
          memoryUsed: false, safetyEscalated: true, safetyUnavailable: true,
        };
      }
      if (!safety.safe) {
        return {
          reply: crisisSupportReply(),
          mode: 'ai', agents: ['safety'], memoryUsed: false, safetyEscalated: true,
        };
      }
    }
    const messages = [{
      role: 'system',
      content: 'You are SwarA, a wellness reflection companion. Respond in Indonesian unless the user writes in another language. Do not diagnose, prescribe, or claim to heal. Do not manipulate the user. If the user may be in crisis, encourage contacting qualified professional help or emergency services. Keep responses calm, concise, and respectful of religious and cultural beliefs.',
    }];
    if (memoryContext) messages.push({ role: 'system', content: `Ringkasan refleksi yang disetujui pengguna: ${memoryContext}` });
    messages.push({ role: 'user', content: text });
    const reply = await callAiProvider(messages);
    return {
      reply: reply.slice(0, 2000), mode: 'ai',
      agents: agentMode === 'multi' ? ['safety', 'guide'] : ['guide'],
      memoryUsed: Boolean(memoryContext),
    };
  }

  app.post('/api/companion/chat', asyncRoute(async (req, res) => {
    const message = cleanText(req.body.message, 500, true);
    if (!message) return res.status(400).json({ error: 'Invalid message' });
    if (req.body.includeMemory !== undefined && typeof req.body.includeMemory !== 'boolean') return res.status(400).json({ error: 'includeMemory must be boolean' });
    const agentMode = req.body.agentMode === undefined || req.body.agentMode === null || req.body.agentMode === '' ? 'single' : req.body.agentMode;
    if (!['single', 'multi'].includes(agentMode)) return res.status(400).json({ error: 'agentMode must be single or multi' });

    let memoryContext = '';
    if (req.body.includeMemory === true) {
      if (!await hasMemoryConsent(req, res)) return;
      const { data: memories, error: memoryError } = await req.supabase.from('companion_memory').select('summary').eq('user_id', req.user.id).order('created_at', { ascending: false }).limit(5);
      if (memoryError) return dbError(res, memoryError);
      // Deliberately do not send raw journal entries to the AI provider.
      memoryContext = (memories || []).map(item => item.summary).join('\n').slice(0, 4000);
    }

    try {
      const result = await generateCompanionReply(message, memoryContext, agentMode);
      if (result.error) return res.status(503).json({ error: result.error });
      res.json(result);
    } catch (error) {
      console.error('AI request failed:', error?.message || error);
      res.status(502).json({ error: 'AI provider is temporarily unavailable' });
    }
  }));

  app.get('/api/me/export', asyncRoute(async (req, res) => {
    const tables = ['profiles', 'goals', 'journal_entries', 'sessions', 'companion_memory', 'affirmation_completions'];
    const result = {};
    for (const table of tables) {
      const column = table === 'profiles' ? 'id' : 'user_id';
      const { data, error } = await req.supabase.from(table).select('*').eq(column, req.user.id).limit(500);
      if (error) return dbError(res, error);
      result[table] = data || [];
    }
    res.set('Content-Disposition', 'attachment; filename="swara-kesadaran-export.json"');
    res.json({ exported_at: new Date().toISOString(), data: result });
  }));

  app.delete('/api/me/data', asyncRoute(async (req, res) => {
    const tables = ['goals', 'journal_entries', 'sessions', 'companion_memory', 'affirmation_completions'];
    for (const table of tables) {
      const { error } = await req.supabase.from(table).delete().eq('user_id', req.user.id);
      if (error) return dbError(res, error);
    }
    const { error: profileError } = await req.supabase.from('profiles').delete().eq('id', req.user.id);
    if (profileError) return dbError(res, profileError);
    res.json({ deleted: true, message: 'User data deleted; authentication account retained.' });
  }));

  app.use('/api', (req, res) => res.status(404).json({ error: 'API route not found' }));

  if (config.serveWeb) {
    const webDirectory = fileURLToPath(new URL('../web/', import.meta.url));
    app.use(express.static(webDirectory));
    app.get('*', (req, res) => res.sendFile(path.join(webDirectory, 'index.html')));
  }

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error?.message === 'Origin not allowed by CORS') return res.status(403).json({ error: 'Origin not allowed' });
    if (error?.type === 'entity.too.large' || error?.status === 413) return res.status(413).json({ error: 'JSON body too large' });
    if (error instanceof SyntaxError && error?.status === 400) return res.status(400).json({ error: 'Invalid JSON body' });
    console.error(error?.message || error);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

const isDirectRun = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (isDirectRun) {
  const app = createApp();
  const port = Number(process.env.PORT || 4000);
  app.listen(port, '0.0.0.0', () => console.log(`Swara Kesadaran API listening on 0.0.0.0:${port}`));
}
