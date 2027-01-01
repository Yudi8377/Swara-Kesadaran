'use strict';

const STORAGE_KEY = 'swara-kesadaran-v2';
const LEGACY_STORAGE_KEY = 'swara-kesadaran-demo-v1';
const AUTH_SESSION_KEY = 'swara-kesadaran-auth-session';
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
const API_BASE = String(window.SWARA_API_URL || '').replace(/\/+$/, '');
const CRISIS_PATTERN = /bunuh diri|menyakiti diri|self[- ]?harm|ingin mati|mau mati|mengakhiri hidup|kill(?:ing)? myself|suicide|want to die|end (?:my|our) life|hurt myself/i;
const audioCatalog = /* AUDIO_CATALOG */ [];

const defaultState = {
  goal: '', goalId: null, journal: [], sessions: 0, sessionRecords: [],
  affirmations: [], resets: 0, literacyMode: 'full', affirmationAttribution: 'full',
  memoryEnabled: false, audioStyle: 'ambient', musicPreset: 'original', frequencyPreset: 'relaksasi', audioDuration: 600,
};

function normalizeState(value) {
  const input = value && typeof value === 'object' ? value : {};
  // Whitelist application fields so old/tampered storage cannot persist tokens,
  // raw chat, or arbitrary sensitive properties into later exports.
  const state = { ...defaultState };
  Object.keys(defaultState).forEach(key => {
    if (Object.hasOwn(input, key)) state[key] = input[key];
  });
  state.goal = typeof state.goal === 'string' ? state.goal.slice(0, 140) : '';
  state.goalId = typeof state.goalId === 'string' ? state.goalId : null;
  state.journal = Array.isArray(state.journal) ? state.journal.filter(item => item && typeof item === 'object').slice(-100).map(item => ({
    id: String(item.id || Date.now() + Math.random()), remoteId: typeof item.remoteId === 'string' ? item.remoteId : null,
    date: String(item.date || new Date().toLocaleString('id-ID')), mood: String(item.mood || 'Biasa saja').slice(0, 30),
    sleep: item.sleep === undefined || item.sleep === null ? '' : String(item.sleep).slice(0, 10), note: String(item.note || '').slice(0, 1200),
  })) : [];
  state.sessions = Number.isFinite(Number(state.sessions)) ? Math.max(0, Number(state.sessions)) : 0;
  state.sessionRecords = Array.isArray(state.sessionRecords) ? state.sessionRecords.slice(-100) : [];
  state.affirmations = Array.isArray(state.affirmations) ? [...new Set(state.affirmations.filter(item => typeof item === 'string'))].slice(-500) : [];
  state.resets = Number.isFinite(Number(state.resets)) ? Math.max(0, Number(state.resets)) : 0;
  state.literacyMode = ['full', 'optional', 'universal'].includes(state.literacyMode) ? state.literacyMode : 'full';
  state.affirmationAttribution = ['full', 'optional', 'universal'].includes(state.affirmationAttribution) ? state.affirmationAttribution : 'full';
  state.memoryEnabled = state.memoryEnabled === true;
  state.audioStyle = ['ambient', 'frequency', 'both'].includes(state.audioStyle) ? state.audioStyle : 'ambient';
  state.musicPreset = audioCatalog.some(item => item.id === state.musicPreset) ? state.musicPreset : 'original';
  state.frequencyPreset = ['relaksasi', 'fokus', 'istirahat', 'netral'].includes(state.frequencyPreset) ? state.frequencyPreset : 'relaksasi';
  state.audioDuration = [300, 600, 900, 1800, 0].includes(Number(state.audioDuration)) ? Number(state.audioDuration) : 600;
  // Raw companion messages are deliberately not restored or persisted.
  delete state.companion;
  return state;
}

function readState() {
  try {
    const current = localStorage.getItem(STORAGE_KEY);
    if (current) return normalizeState(JSON.parse(current));
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy) return normalizeState(JSON.parse(legacy));
  } catch (error) {
    console.warn('Local state could not be read', error);
  }
  return normalizeState({});
}

let state = readState();
let toastTimer;
let runtimeConfig = { mode: 'local', supabaseUrl: null, supabasePublishableKey: null, aiMode: 'demo' };
let authSession = readAuthSession();
let chatMessages = [];
let lastBotReply = '';
let availableVoices = [];
let affirmationCategory = 'Semua';

function readAuthSession() {
  try {
    const value = JSON.parse(sessionStorage.getItem(AUTH_SESSION_KEY) || 'null');
    if (value && typeof value.accessToken === 'string' && value.user?.id) return value;
  } catch (error) { /* An invalid session is simply cleared. */ }
  sessionStorage.removeItem(AUTH_SESSION_KEY);
  return null;
}

function saveAuthSession(session) {
  if (!session) sessionStorage.removeItem(AUTH_SESSION_KEY);
  else sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
  authSession = session;
}

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  catch (error) { toast('Penyimpanan browser tidak tersedia.'); }
}

function toast(message, isError = false) {
  const element = $('#toast');
  if (!element) return;
  element.textContent = message;
  element.classList.toggle('error', isError);
  element.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove('show'), 4200);
}

const titles = { home: 'Beranda', sessions: 'Sesi & audio', affirmations: 'Afirmasi', literasi: 'Literasi', journal: 'Jurnal refleksi', companion: 'SwarA', privacy: 'Privasi & data' };
function showView(name) {
  if (!titles[name]) return;
  $$('.view').forEach(view => view.classList.toggle('active', view.id === `view-${name}`));
  $$('[data-view]').forEach(button => {
    const active = button.dataset.view === name && button.classList.contains('nav-btn');
    button.classList.toggle('active', active);
    if (active) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current');
  });
  $('#pageTitle').textContent = titles[name];
  document.title = `${titles[name]} · Swara Kesadaran`;
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (name === 'journal') renderJournal();
  if (name === 'companion') renderChat();
  if (name === 'literasi') renderLiteracy();
  if (name === 'privacy') renderAuth();
}

document.addEventListener('click', event => {
  const trigger = event.target.closest('[data-view]');
  if (trigger) showView(trigger.dataset.view);
});

const affirmations = /* AFFIRMATION_SEED */ [].map(item => ({
  ...item,
  source: item.source || 'Refleksi original Swara Kesadaran',
  reviewStatus: item.reviewStatus || 'approved',
  contentType: item.contentType || 'universal_original_reflection',
}));

const literacyEntries = /* LITERACY_ENTRIES */ [];

function sourceMarkup(entry, mode) {
  if (mode === 'universal') return '';
  const source = entry.source?.reference || entry.source || 'Dokumen kurasi';
  if (mode === 'optional') return `<details class="source-details"><summary>Lihat sumber</summary><p>${esc(source)}</p></details>`;
  return `<p class="small muted source-line">Sumber: ${esc(source)}</p>`;
}

function renderFilters() {
  const categories = ['Semua', ...new Set(affirmations.map(item => item.category))];
  $('#affirmationFilters').innerHTML = categories.map(category => {
    const count = category === 'Semua' ? affirmations.length : affirmations.filter(item => item.category === category).length;
    return `<button class="chip ${category === affirmationCategory ? 'active' : ''}" data-category="${esc(category)}">${esc(category)} (${count})</button>`;
  }).join('');
}

function guidanceSteps(item) {
  return [
    'Duduk atau berdiri dengan nyaman. Tarik napas perlahan, lalu hembuskan tanpa dipaksakan.',
    `Lakukan aksi kecil: ${item.action}`,
    `Ulangi afirmasi dengan tenang: “${item.text}”`,
  ];
}

function guidanceSegments(item) {
  // Pause at meaningful phrases, not between every word. This keeps the
  // delivery slow without making each individual word sound disconnected.
  const action = item.action.replace(/[.]+$/, '');
  const actionMatch = action.match(/^(.*?)\s+(dan|atau)\s+(.*)$/i);
  const actionParts = actionMatch ? [actionMatch[1], actionMatch[2], actionMatch[3]] : [action];
  const phrases = [
    'Saya di sini untuk menemani Anda.',
    'Duduk atau berdiri dengan nyaman.',
    'Tarik napas perlahan, lalu hembuskan tanpa dipaksakan.',
    'Lakukan aksi kecil.',
    ...actionParts,
    'Ulangi afirmasi dengan tenang.',
    `“${item.text}”`,
  ].flatMap(phrase => {
    // Split at sentence and clause punctuation as well as at the action
    // conjunctions above. This shortens long affirmations without pausing
    // between individual words.
    const clauses = phrase.match(/[^,;.!?]+[,;.!?]*[”"')\]]*/g) || [phrase];
    return clauses.map(clause => clause.trim()).filter(Boolean);
  });
  return phrases.map((text, index) => ({
    text,
    pauseAfter: index === phrases.length - 1 ? 0 : 2500,
  }));
}

function renderAffirmations() {
  $('#affirmationAttribution').value = state.affirmationAttribution;
  const list = affirmationCategory === 'Semua' ? affirmations : affirmations.filter(item => item.category === affirmationCategory);
  $('#affirmationCount').textContent = `${list.length} afirmasi · ${new Set(affirmations.map(item => item.category)).size} kategori`;
  $('#affirmationList').innerHTML = list.map(item => {
    const done = state.affirmations.includes(item.id);
    const steps = guidanceSteps(item);
    return `<article class="card affirmation-card"><div><span class="gold-label">${esc(item.category)}</span><blockquote class="mt">“${esc(item.text)}”</blockquote><p class="affirmation-action mt">Aksi: ${esc(item.action)}</p><details class="guidance-details"><summary>Lihat langkah bimbingan</summary><ol>${steps.map(step => `<li>${esc(step)}</li>`).join('')}</ol></details>${sourceMarkup(item, state.affirmationAttribution)}</div><div class="affirmation-footer"><button class="btn btn-soft btn-small" data-copy-id="${esc(item.id)}">Salin</button><button class="btn btn-ghost btn-small" data-speak-id="${esc(item.id)}">Dengarkan bimbingan</button><button class="btn ${done ? 'btn-gold' : 'btn-ghost'} btn-small" data-done="${esc(item.id)}">${done ? '✓ Dilakukan' : 'Tandai dilakukan'}</button></div></article>`;
  }).join('');
}

async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
    else {
      const area = document.createElement('textarea'); area.value = text; document.body.appendChild(area); area.select(); document.execCommand('copy'); area.remove();
    }
    toast('Teks disalin.');
  } catch (error) { toast('Salin manual dari teks yang ditampilkan.', true); }
}

$('#affirmationFilters').addEventListener('click', event => {
  const button = event.target.closest('[data-category]');
  if (button) { affirmationCategory = button.dataset.category; renderFilters(); renderAffirmations(); }
});
$('#affirmationAttribution').addEventListener('change', event => { state.affirmationAttribution = event.target.value; save(); renderAffirmations(); });
$('#affirmationList').addEventListener('click', async event => {
  const copy = event.target.closest('[data-copy-id]');
  const speak = event.target.closest('[data-speak-id]');
  const done = event.target.closest('[data-done]');
  if (copy) { const item = affirmations.find(entry => entry.id === copy.dataset.copyId); if (item) copyText(item.text); }
  if (speak) { const item = affirmations.find(entry => entry.id === speak.dataset.speakId); if (item) speakAffirmation(item.id); }
  if (done) {
    const id = done.dataset.done;
    const adding = !state.affirmations.includes(id);
    const previousAffirmations = [...state.affirmations];
    state.affirmations = adding ? [...state.affirmations, id] : state.affirmations.filter(item => item !== id);
    save(); renderAffirmations(); renderStats();
    if (authSession) {
      try {
        if (adding) await apiRequest('/api/affirmations', { method: 'POST', body: { affirmation_key: id } });
        else await apiRequest(`/api/affirmations/${encodeURIComponent(id)}`, { method: 'DELETE' });
      } catch (error) {
        if (!adding) {
          // Do not leave a local unmark that the next remote sync would resurrect.
          state.affirmations = previousAffirmations;
          save(); renderAffirmations(); renderStats();
          toast('Penghapusan server gagal; tanda afirmasi sebelumnya dipulihkan.', true);
        } else toast('Tersimpan lokal; sinkronisasi afirmasi gagal.', true);
        return;
      }
    }
    toast(adding ? 'Progres afirmasi diperbarui.' : 'Tanda afirmasi dibatalkan.');
  }
});

const licenseItems = /* LICENSE_VAULT */ [];

function renderLicenseVault() {
  const list = $('#licenseVaultList');
  if (!list) return;
  list.innerHTML = licenseItems.map(item => {
    const sourceUrl = item.source?.url && /^https:\/\//.test(item.source.url) ? `<a href="${esc(item.source.url)}" target="_blank" rel="noopener noreferrer">Rujukan</a>` : '';
    return `<details class="entry license-entry"><summary><strong>${esc(item.title)}</strong> · ${esc(item.status)}</summary><p>${esc(item.license)}</p><p class="small muted">Affirmasi publik: ${item.publicAffirmation ? 'ya' : 'tidak'} · Komersial: ${esc(item.commercialUse)}</p>${sourceUrl}</details>`;
  }).join('');
}

function renderLiteracy() {
  const mode = state.literacyMode || 'full';
  $('#literacyMode').value = mode;
  const entries = literacyEntries.filter(entry => entry.reviewStatus === 'approved' && (mode !== 'universal' || entry.contentType === 'universal_original_reflection'));
  $('#literacyList').innerHTML = entries.length ? entries.map(entry => `<article class="card affirmation-card"><div><span class="gold-label">${esc(entry.theme)}</span><h3 class="mt">${esc(mode === 'universal' ? 'Universal' : entry.tradition)}</h3><p>${esc(entry.summary)}</p><blockquote>“${esc(entry.affirmation)}”</blockquote>${sourceMarkup(entry, mode)}</div><button class="btn btn-soft btn-small" data-literacy-copy="${esc(entry.id)}">Salin affirmasi</button></article>`).join('') : '<div class="empty">Belum ada konten yang disetujui untuk mode ini.</div>';
  renderLiteracyDrafts();
  renderLicenseVault();
}

function renderLiteracyDrafts() {
  const drafts = literacyEntries.filter(entry => entry.reviewStatus !== 'approved');
  $('#literacyDraftList').innerHTML = drafts.length ? drafts.map(entry => {
    const url = /^https:\/\//.test(entry.source?.url || '') ? entry.source.url : '#';
    return `<article class="card affirmation-card draft-card"><div><span class="gold-label">DRAFT INTERNAL · ${esc(entry.tradition)}</span><h3 class="mt">${esc(entry.theme)}</h3><p>${esc(entry.summary)}</p><p class="small muted">Status: ${esc(entry.reviewStatus)} · read-only · bukan affirmasi publik</p><p class="small"><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Lihat rujukan</a></p></div></article>`;
  }).join('') : '<div class="empty">Tidak ada draft.</div>';
}

$('#literacyMode').addEventListener('change', event => { state.literacyMode = event.target.value; save(); renderLiteracy(); });
$('#literacyList').addEventListener('click', event => {
  const button = event.target.closest('[data-literacy-copy]');
  if (!button) return;
  const entry = literacyEntries.find(item => item.id === button.dataset.literacyCopy);
  if (entry?.affirmation) copyText(entry.affirmation);
});

function renderGarden() {
  const reflections = Math.min(state.journal.length, 12);
  const completed = Math.min(state.affirmations.length, 12);
  const items = [];
  for (let index = 0; index < reflections; index += 1) items.push(`<span class="garden-item" title="Refleksi ${index + 1}">🌼</span>`);
  for (let index = 0; index < completed; index += 1) items.push(`<span class="garden-item garden-star" title="Afirmasi ${index + 1}">✦</span>`);
  $('#memoryGarden').innerHTML = items.length ? items.join('') : '<span class="muted">Belum ada refleksi. Mulai dari satu check-in hari ini.</span>';
  $('#gardenSummary').textContent = `${state.journal.length} refleksi · ${state.affirmations.length} afirmasi dilakukan`;
}

function renderStats() {
  $('#statSessions').textContent = state.sessions || 0;
  $('#statCheckins').textContent = state.journal.length || 0;
  $('#statAffirmations').textContent = state.affirmations.length || 0;
  $('#goalDisplay').textContent = state.goal ? `Niatmu: “${state.goal}”` : '';
  $('#goalInput').value = state.goal || '';
  $('#memoryChip').textContent = `Memori SwarA: ${state.memoryEnabled ? 'aktif' : 'nonaktif'}`;
  $('#memoryToggle').checked = state.memoryEnabled;
  $('#storageModeLabel').textContent = authSession ? 'Mode akun: data lokal dan sinkronisasi opsional.' : runtimeConfig.mode === 'supabase' ? 'Mode lokal siap · akun opsional.' : 'Mode lokal: data tersimpan di browser ini.';
  renderGarden(); renderResetCount();
}

$('#saveGoal').addEventListener('click', async () => {
  const title = $('#goalInput').value.trim().slice(0, 140);
  const previousGoal = state.goal;
  const previousGoalId = state.goalId;
  state.goal = title;
  save(); renderStats();
  if (authSession) {
    try {
      if (title) {
        const result = await apiRequest(state.goalId ? `/api/goals/${state.goalId}` : '/api/goals', { method: state.goalId ? 'PATCH' : 'POST', body: state.goalId ? { title, active: true } : { title } });
        const goal = result.goal || result.goals?.[0];
        if (goal?.id) state.goalId = goal.id;
        save();
      } else if (previousGoalId) {
        await apiRequest(`/api/goals/${encodeURIComponent(previousGoalId)}`, { method: 'DELETE' });
        state.goalId = null;
        save();
      }
    } catch (error) {
      if (!title && previousGoalId) {
        state.goal = previousGoal;
        state.goalId = previousGoalId;
        save(); renderStats();
        toast('Penghapusan server gagal; niat sebelumnya dipulihkan.', true);
      } else toast('Niat tersimpan lokal; sinkronisasi gagal.', true);
      return;
    }
  }
  toast(title ? 'Niat tersimpan.' : 'Niat dihapus.');
});

const daily = affirmations[[...new Date().toISOString().slice(0, 10)].reduce((sum, character) => sum + character.charCodeAt(0), 0) % affirmations.length];
$('#dailyAffirmation').textContent = `“${daily.text}”`;

let surpriseItem = daily;
let surprisePreset = audioCatalog[0] || { id: 'original', name: 'Ambient Reflektif' };
function renderSurprise() {
  $('#surpriseCategory').textContent = surpriseItem.category;
  $('#surpriseAffirmation').textContent = `“${surpriseItem.text}”`;
  $('#surpriseAction').textContent = `Aksi kecil: ${surpriseItem.action}`;
  $('#surpriseAudioName').textContent = surprisePreset.name;
}
function nextSurprise() {
  let next = surpriseItem;
  while (next.id === surpriseItem.id && affirmations.length > 1) next = affirmations[Math.floor(Math.random() * affirmations.length)];
  surpriseItem = next;
  surprisePreset = audioCatalog[Math.floor(Math.random() * audioCatalog.length)] || surprisePreset;
  renderSurprise();
}
$('#surpriseNext').addEventListener('click', nextSurprise);
$('#speakSurprise').addEventListener('click', () => speakAffirmation(surpriseItem.id, '#surpriseVoiceStatus'));
$('#surpriseAudio').addEventListener('click', () => {
  state.musicPreset = surprisePreset.id; state.audioStyle = 'ambient'; save();
  $('#musicPreset').value = surprisePreset.id; $('#audioStyle').value = 'ambient';
  audioLibraryCategory = 'Semua'; renderAudioLibrary(); showView('sessions');
  toast(`${surprisePreset.name} siap Anda putar di Sound & Breath Studio.`);
});

function renderJournal() {
  $('#journalSummary').textContent = state.journal.length ? `${state.journal.length} catatan refleksi tersimpan ${authSession ? 'lokal dan dapat disinkronkan' : 'lokal'}.` : 'Belum ada catatan.';
  $('#journalList').innerHTML = state.journal.length ? [...state.journal].reverse().map(entry => `<div class="entry"><div class="entry-meta"><span>${esc(entry.date)}</span><span>${esc(entry.mood)}${entry.sleep ? ` · tidur ${esc(entry.sleep)} jam` : ''}</span></div><p>${esc(entry.note) || 'Tanpa catatan tertulis.'}</p>${entry.id ? `<button class="btn btn-danger btn-small entry-delete" data-delete-journal="${esc(entry.id)}">Hapus catatan ini</button>` : ''}</div>`).join('') : '<div class="empty">Catatan pertamamu akan muncul di sini.</div>';
}

$('#journalForm').addEventListener('submit', async event => {
  event.preventDefault();
  const note = $('#journalNote').value.trim();
  const sleep = $('#sleep').value;
  if (!note && !sleep) { toast('Tulis sedikit refleksi atau isi durasi tidur.', true); return; }
  const entry = { id: `local-${Date.now()}`, date: new Date().toLocaleString('id-ID'), mood: $('#mood').value, sleep, note };
  state.journal.push(entry); save(); event.target.reset(); renderJournal(); renderStats();
  if (authSession) {
    try {
      const result = await apiRequest('/api/journal', { method: 'POST', body: { mood: entry.mood, note: entry.note || null, sleep_hours: sleep === '' ? null : Number(sleep) } });
      if (result.entry?.id) { entry.remoteId = result.entry.id; entry.id = result.entry.id; save(); renderJournal(); }
    } catch (error) { toast('Refleksi tersimpan lokal; sinkronisasi gagal.', true); return; }
  }
  toast('Refleksi tersimpan.');
});

$('#journalList').addEventListener('click', async event => {
  const button = event.target.closest('[data-delete-journal]');
  if (!button || !confirm('Hapus catatan refleksi ini?')) return;
  const id = button.dataset.deleteJournal;
  state.journal = state.journal.filter(entry => String(entry.id) !== id && String(entry.remoteId) !== id);
  save(); renderJournal(); renderStats();
  if (authSession) {
    const remoteId = button.dataset.remoteId || id;
    if (remoteId && !String(remoteId).startsWith('local-')) {
      try { await apiRequest(`/api/journal/${remoteId}`, { method: 'DELETE' }); }
      catch (error) { toast('Catatan dihapus lokal; penghapusan server gagal.', true); return; }
    }
  }
  toast('Catatan dihapus dari browser.');
});

// Original, low-volume Web Audio synthesis: generative melody + subtle binaural layer.
let audioContext = null;
let masterGain = null;
let audioFilter = null;
let audioOn = false;
let currentSession = '';
let currentAudioPreset = '';
let audioTimer = null;
let audioLayers = [];
let narrationMusicStop = null;
let narrationMusicGain = null;
let audioLibraryCategory = 'Semua';
const volume = $('#volume');
const audioPresets = {
  relaksasi: { frequencies: [174.61, 220, 261.63], frequency: 174.61, label: 'Relaksasi' },
  fokus: { frequencies: [196, 246.94, 293.66], frequency: 256, label: 'Fokus' },
  istirahat: { frequencies: [130.81, 164.81, 196], frequency: 110, label: 'Istirahat' },
  netral: { frequencies: [196, 246.94, 329.63], frequency: 196, label: 'Netral' },
};
const musicPatterns = {
  relaksasi: {
    original: { notes: [261.63, 329.63, 392.00, 329.63, 293.66, 349.23, 440.00, 349.23], step: 0.72, wave: 'sine', gain: 0.12 },
    nusantara: { notes: [220.00, 261.63, 293.66, 329.63, 392.00, 329.63, 293.66, 261.63], step: 0.78, wave: 'triangle', gain: 0.10 },
  },
  fokus: {
    original: { notes: [196.00, 246.94, 293.66, 246.94, 220.00, 261.63, 329.63, 261.63], step: 0.48, wave: 'triangle', gain: 0.09 },
    nusantara: { notes: [196.00, 220.00, 261.63, 293.66, 329.63, 293.66, 261.63, 220.00], step: 0.52, wave: 'sine', gain: 0.09 },
  },
  istirahat: {
    original: { notes: [130.81, 164.81, 196.00, 164.81, 146.83, 174.61, 220.00, 174.61], step: 0.90, wave: 'sine', gain: 0.11 },
    nusantara: { notes: [146.83, 174.61, 220.00, 196.00, 164.81, 196.00, 246.94, 196.00], step: 0.96, wave: 'sine', gain: 0.09 },
  },
  netral: {
    original: { notes: [196.00, 246.94, 329.63, 246.94, 220.00, 293.66, 349.23, 293.66], step: 0.66, wave: 'sine', gain: 0.10 },
    nusantara: { notes: [220.00, 261.63, 329.63, 293.66, 261.63, 293.66, 392.00, 293.66], step: 0.70, wave: 'triangle', gain: 0.09 },
  },
};
const affirmationMusicKinds = {
  Kesehatan: 'istirahat', Pemulihan: 'istirahat', Keuangan: 'fokus', Usaha: 'fokus',
  Relasi: 'relaksasi', Spiritual: 'relaksasi', Rumah: 'relaksasi', Pembelajaran: 'fokus',
  Keberanian: 'fokus', 'Cinta diri': 'relaksasi', Digital: 'fokus', Kontribusi: 'relaksasi',
};

function ambientPreset(id) {
  return audioCatalog.find(item => item.id === id) || audioCatalog[0] || {
    id: 'original', name: 'Ambient Reflektif', frequencies: [174.61, 220, 261.63], wave: 'sine', filter: 1000,
  };
}

function musicPattern(kind, preset) {
  const group = musicPatterns[kind] || musicPatterns.relaksasi;
  return group[preset] || group.original || Object.values(group)[0];
}

function musicKindForAffirmation(category) {
  return affirmationMusicKinds[category] || 'relaksasi';
}

function renderAudioCatalog() {
  const options = audioCatalog.map(item => `<option value="${esc(item.id)}">${esc(item.name)}</option>`).join('');
  ['relaksasi', 'fokus', 'istirahat'].forEach(kind => {
    const select = $(`[data-session-select="${kind}"]`);
    if (select) select.innerHTML = options;
    const count = $(`[data-session-count="${kind}"]`);
    if (count) count.textContent = `${audioCatalog.filter(item => item.categories.includes(kind)).length} pilihan original`;
  });
  const studio = $('#musicPreset');
  if (studio) studio.innerHTML = options;
  renderAudioLibrary();
}

function renderAudioLibrary() {
  const filters = ['Semua', 'relaksasi', 'fokus', 'istirahat'];
  const labels = { Semua: 'Semua', relaksasi: 'Relaksasi', fokus: 'Fokus', istirahat: 'Istirahat' };
  $('#audioLibraryFilters').innerHTML = filters.map(category => `<button class="chip ${audioLibraryCategory === category ? 'active' : ''}" data-audio-category="${category}">${labels[category]}</button>`).join('');
  const list = audioLibraryCategory === 'Semua' ? audioCatalog : audioCatalog.filter(item => item.categories.includes(audioLibraryCategory));
  $('#audioLibraryCount').textContent = `${list.length} preset`;
  const kind = audioLibraryCategory === 'Semua' ? 'relaksasi' : audioLibraryCategory;
  $('#audioLibraryList').innerHTML = list.map(item => `<article class="audio-preset-card"><span class="gold-label">${esc(item.categories.join(' · '))}</span><h4>${esc(item.name)}</h4><p>${esc(item.description)}</p><button class="btn btn-soft btn-small" data-audio-preset="${esc(item.id)}" data-audio-kind="${kind}">Putar musik</button></article>`).join('');
  updateAudioButtons();
}

function updateVolumeLabel() {
  $('#volumeValue').textContent = `${volume.value}%`;
  if (masterGain && audioContext) masterGain.gain.setTargetAtTime((Number(volume.value) / 100) * 0.14, audioContext.currentTime, 0.08);
  if (narrationMusicGain && audioContext) narrationMusicGain.gain.setTargetAtTime((Number(volume.value) / 100) * 0.04, audioContext.currentTime, 0.08);
}
volume.addEventListener('input', updateVolumeLabel);

function updateAudioButtons() {
  $$('[data-session]').forEach(button => {
    const select = button.closest('.session-card')?.querySelector('[data-session-select]');
    const active = audioOn && button.dataset.session === currentSession && (!select || select.value === currentAudioPreset);
    button.textContent = active ? 'Hentikan' : 'Putar musik';
  });
  $$('[data-audio-preset]').forEach(button => {
    button.textContent = audioOn && button.dataset.audioPreset === currentAudioPreset && button.dataset.audioKind === currentSession ? 'Hentikan' : 'Putar musik';
  });
  $('#playAudio').textContent = audioOn ? 'Hentikan audio' : 'Putar audio';
}

function registerAudioLayer(name, stop) {
  audioLayers.push({ name, stop });
}

function stopAudio() {
  clearTimeout(audioTimer); audioTimer = null;
  stopNarrationMusic();
  const layers = audioLayers; audioLayers = [];
  layers.forEach(layer => { try { layer.stop(); } catch (error) { /* layer already stopped */ } });
  const oldMaster = masterGain; const oldFilter = audioFilter;
  masterGain = null; audioFilter = null;
  if (audioContext && oldMaster) oldMaster.gain.setTargetAtTime(0, audioContext.currentTime, 0.08);
  setTimeout(() => {
    try { oldFilter?.disconnect(); } catch (error) { /* already disconnected */ }
    try { oldMaster?.disconnect(); } catch (error) { /* already disconnected */ }
  }, 260);
  audioOn = false; currentSession = ''; currentAudioPreset = '';
  updateAudioButtons();
  $('#audioStatus').textContent = 'Audio dihentikan.';
}

// Schedule an original, gentle melodic pattern. Each note has its own envelope;
// the returned stop function also cancels future notes and disconnects the bus.
function startMelody(kind, destination, preset = 'original', level = 1) {
  if (!audioContext || !destination) return () => {};
  const pattern = musicPattern(kind, preset);
  const bus = audioContext.createGain();
  bus.gain.value = 0.55 * level;
  bus.connect(destination);
  const nodes = new Set();
  let stopped = false;
  let step = 0;
  let nextTime = audioContext.currentTime + 0.08;
  let timer = null;

  const scheduleNote = (frequency, start, duration, noteLevel, wave) => {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = wave;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, pattern.gain * noteLevel), start + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain); gain.connect(bus);
    oscillator.start(start); oscillator.stop(start + duration + 0.05);
    nodes.add(oscillator); nodes.add(gain);
    oscillator.onended = () => {
      nodes.delete(oscillator); nodes.delete(gain);
      try { oscillator.disconnect(); } catch (error) { /* already disconnected */ }
      try { gain.disconnect(); } catch (error) { /* already disconnected */ }
    };
  };

  const schedule = () => {
    if (stopped) return;
    while (nextTime < audioContext.currentTime + 1.4) {
      const note = pattern.notes[step % pattern.notes.length];
      if (step % 4 === 0) scheduleNote(note / 2, nextTime, pattern.step * 3.2, 0.42, 'sine');
      scheduleNote(note, nextTime, pattern.step * 1.75, 1, pattern.wave);
      nextTime += pattern.step;
      step += 1;
    }
  };
  schedule();
  timer = setInterval(schedule, 300);
  return () => {
    if (stopped) return;
    stopped = true;
    clearInterval(timer);
    [...nodes].forEach(node => {
      try { node.stop?.(); } catch (error) { /* already stopped */ }
      try { node.disconnect(); } catch (error) { /* already disconnected */ }
    });
    try { bus.disconnect(); } catch (error) { /* already disconnected */ }
  };
}

// Two independently panned oscillators create a real stereo binaural layer.
// Its gain is deliberately below the melody so it remains subtle but audible.
function startBinaural(kind, destination, level = 1) {
  if (!audioContext || !destination) return () => {};
  const base = { relaksasi: 174.61, fokus: 196.00, istirahat: 160.00, netral: 196.00 }[kind] || 196.00;
  const beat = { relaksasi: 4, fokus: 6, istirahat: 3, netral: 5 }[kind] || 4;
  const left = audioContext.createOscillator(); const right = audioContext.createOscillator();
  const gain = audioContext.createGain(); gain.gain.value = 0.04 * level;
  const nodes = [left, right, gain];
  left.type = 'sine'; right.type = 'sine';
  left.frequency.value = base; right.frequency.value = base + beat;
  const connectStereo = (oscillator, pan) => {
    if (audioContext.createStereoPanner) {
      const panner = audioContext.createStereoPanner(); panner.pan.value = pan;
      oscillator.connect(panner); panner.connect(gain); nodes.push(panner);
    } else {
      const merger = audioContext.createChannelMerger(2);
      oscillator.connect(merger, 0, pan < 0 ? 0 : 1); merger.connect(gain); nodes.push(merger);
    }
  };
  connectStereo(left, -1); connectStereo(right, 1);
  gain.connect(destination); left.start(); right.start();
  return () => {
    nodes.forEach(node => {
      try { node.stop?.(); } catch (error) { /* already stopped */ }
      try { node.disconnect(); } catch (error) { /* already disconnected */ }
    });
  };
}

function startTone(frequency, destination, level = 1) {
  if (!audioContext || !destination) return () => {};
  const oscillator = audioContext.createOscillator(); const gain = audioContext.createGain();
  oscillator.type = 'sine'; oscillator.frequency.value = frequency; gain.gain.value = 0.025 * level;
  oscillator.connect(gain); gain.connect(destination); oscillator.start();
  return () => {
    try { oscillator.stop(); } catch (error) { /* already stopped */ }
    try { oscillator.disconnect(); } catch (error) { /* already disconnected */ }
    try { gain.disconnect(); } catch (error) { /* already disconnected */ }
  };
}

function stopNarrationMusic() {
  const stop = narrationMusicStop; narrationMusicStop = null; narrationMusicGain = null;
  if (stop) { try { stop(); } catch (error) { /* already stopped */ } }
}

function startNarrationMusic(category) {
  stopNarrationMusic();
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  try {
    if (!audioContext) audioContext = new AudioContext();
    if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
    const gain = audioContext.createGain();
    gain.gain.value = (Number(volume.value) / 100) * 0.04;
    gain.connect(audioContext.destination); narrationMusicGain = gain;
    const stopMelody = startMelody(musicKindForAffirmation(category), gain, 'original', 0.55);
    narrationMusicStop = () => {
      stopMelody();
      try { gain.disconnect(); } catch (error) { /* already disconnected */ }
      if (narrationMusicGain === gain) narrationMusicGain = null;
    };
  } catch (error) { stopNarrationMusic(); }
}

async function playAudio(kind, presetId) {
  kind = ['relaksasi', 'fokus', 'istirahat', 'netral'].includes(kind) ? kind : 'relaksasi';
  const requestedPreset = presetId || $('#musicPreset').value || state.musicPreset;
  if (audioOn && currentSession === kind && currentAudioPreset === requestedPreset) { stopAudio(); return; }
  if (audioOn) stopAudio();
  stopNarrationMusic();
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) { toast('Browser ini tidak mendukung audio Web Audio.', true); return; }
  try {
    if (!audioContext) audioContext = new AudioContext();
    await audioContext.resume();
    masterGain = audioContext.createGain(); masterGain.gain.value = 0; masterGain.connect(audioContext.destination);
    audioFilter = audioContext.createBiquadFilter(); audioFilter.type = 'lowpass'; audioFilter.Q.value = 0.4; audioFilter.connect(masterGain);
    const style = $('#audioStyle').value || state.audioStyle;
    const musicPreset = requestedPreset;
    const selectedFrequency = audioPresets[$('#frequencyPreset').value] || audioPresets[kind] || audioPresets.relaksasi;
    const ambient = ambientPreset(musicPreset);
    audioFilter.frequency.value = ambient.filter || 1000;
    masterGain.gain.linearRampToValueAtTime((Number(volume.value) / 100) * 0.14, audioContext.currentTime + 1.2);
    audioOn = true; currentSession = kind; currentAudioPreset = musicPreset;
    if (style === 'frequency') {
      registerAudioLayer('binaural', startBinaural(kind, masterGain, 1));
    } else {
      registerAudioLayer('music', startMelody(kind, audioFilter, musicPreset, 1));
      registerAudioLayer('binaural', startBinaural(kind, masterGain, 0.65));
      if (style === 'both') registerAudioLayer('frequency', startTone(selectedFrequency.frequency, masterGain, 0.6));
    }
    state.audioStyle = style; state.musicPreset = musicPreset; state.frequencyPreset = $('#frequencyPreset').value; state.audioDuration = Number($('#audioDuration').value); state.sessions += 1;
    state.sessionRecords.push({ id: `local-${Date.now()}`, kind, started_at: new Date().toISOString() }); state.sessionRecords = state.sessionRecords.slice(-100);
    save(); renderStats(); updateAudioButtons();
    const label = style === 'frequency' ? `Binaural ${selectedFrequency.label.toLowerCase()}` : `${ambient.name} + musik original`;
    $('#audioStatus').textContent = `${label} untuk ${kind} diputar dengan volume rendah; binaural disisipkan pelan. Bukan terapi medis.`;
    const duration = Number($('#audioDuration').value);
    if (duration > 0) audioTimer = setTimeout(stopAudio, duration * 1000);
    if (authSession) {
      try { const result = await apiRequest('/api/sessions', { method: 'POST', body: { kind, duration_seconds: duration || null } }); if (result.session?.id) { const record = state.sessionRecords.at(-1); if (record) record.remoteId = result.session.id; save(); } }
      catch (error) { /* Local audio and progress remain available offline. */ }
    }
  } catch (error) { toast('Audio tidak dapat diputar. Coba lagi setelah interaksi pengguna.', true); stopAudio(); }
}

$$('[data-session]').forEach(button => button.addEventListener('click', () => {
  const select = button.closest('.session-card')?.querySelector('[data-session-select]');
  playAudio(button.dataset.session, select?.value || state.musicPreset);
}));
$$('[data-session-select]').forEach(select => select.addEventListener('change', () => {
  if (audioOn) stopAudio(); state.musicPreset = select.value; save();
}));
$('#audioLibraryFilters').addEventListener('click', event => {
  const button = event.target.closest('[data-audio-category]');
  if (!button) return;
  audioLibraryCategory = button.dataset.audioCategory; renderAudioLibrary();
});
$('#audioLibraryList').addEventListener('click', event => {
  const button = event.target.closest('[data-audio-preset]');
  if (button) playAudio(button.dataset.audioKind, button.dataset.audioPreset);
});
$('#playAudio').addEventListener('click', () => playAudio($('#frequencyPreset').value, $('#musicPreset').value));
$('#stopAudio').addEventListener('click', stopAudio);
['audioStyle', 'musicPreset', 'frequencyPreset', 'audioDuration'].forEach(id => $(`#${id}`).addEventListener('change', () => { if (audioOn) stopAudio(); state.audioStyle = $('#audioStyle').value; state.musicPreset = $('#musicPreset').value; state.frequencyPreset = $('#frequencyPreset').value; state.audioDuration = Number($('#audioDuration').value); save(); }));
document.addEventListener('visibilitychange', () => { if (document.hidden && audioOn) stopAudio(); });

let breathTimer = null;
let breathIndex = 0;
let breathRunning = false;
const phases = [['Tarik napas', 4000, 'inhale'], ['Tahan', 4000, 'hold'], ['Hembuskan', 6000, 'exhale']];
function stopBreathing() {
  clearTimeout(breathTimer); breathTimer = null; breathRunning = false; breathIndex = 0;
  const circle = $('#breathCircle'); circle.className = 'breath-circle'; circle.textContent = 'Siap?'; $('#startBreathing').textContent = 'Mulai latihan napas';
}
function breathStep() {
  if (!breathRunning) return;
  const [label, duration, className] = phases[breathIndex % phases.length];
  const circle = $('#breathCircle'); circle.className = `breath-circle ${className}`; circle.textContent = label;
  breathTimer = setTimeout(() => { breathIndex += 1; breathStep(); }, duration);
}
function startBreathing() { stopBreathing(); breathRunning = true; $('#startBreathing').textContent = 'Hentikan latihan'; breathStep(); }
function renderResetCount() { $('#resetCount').textContent = state.resets ? `• ${state.resets} ritual selesai` : ''; }

let lastFocusedElement = null;
function openModal(id) {
  lastFocusedElement = document.activeElement; const modal = $(id); modal.hidden = false; document.body.style.overflow = 'hidden'; $('.close-btn', modal)?.focus();
}
function closeModal(id) {
  const modal = $(id); modal.hidden = true; document.body.style.overflow = ''; stopBreathing(); lastFocusedElement?.focus?.();
}
$('#openReset').addEventListener('click', () => openModal('#resetModal'));
$('#closeReset').addEventListener('click', () => closeModal('#resetModal'));
$('#resetModal').addEventListener('click', event => { if (event.target === $('#resetModal')) closeModal('#resetModal'); });
$('#finishReset').addEventListener('click', () => { state.resets += 1; save(); renderResetCount(); closeModal('#resetModal'); toast('Ritual reset tersimpan. Satu langkah nyata sudah Anda lakukan.'); });
$$('[data-open-ritual]').forEach(button => button.addEventListener('click', () => openModal('#ritualModal')));
$('#closeRitual').addEventListener('click', () => closeModal('#ritualModal'));
$('#ritualModal').addEventListener('click', event => { if (event.target === $('#ritualModal')) closeModal('#ritualModal'); });
$('#startBreathing').addEventListener('click', () => { if (breathRunning) stopBreathing(); else startBreathing(); });
$('#finishRitual').addEventListener('click', () => { closeModal('#ritualModal'); showView('journal'); toast('Luangkan waktu untuk menulis satu refleksi.'); });
function activeModal() {
  return [$('#ritualModal'), $('#resetModal')].find(modal => modal && !modal.hidden) || null;
}
function modalFocusableElements(modal) {
  return [...modal.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
    .filter(element => element.getClientRects().length);
}
document.addEventListener('keydown', event => {
  const modal = activeModal();
  if (!modal) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    closeModal(modal.id === 'ritualModal' ? '#ritualModal' : '#resetModal');
    return;
  }
  if (event.key !== 'Tab') return;
  const focusable = modalFocusableElements(modal);
  if (!focusable.length) { event.preventDefault(); return; }
  const first = focusable[0]; const last = focusable.at(-1);
  if (event.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) {
    event.preventDefault(); last.focus();
  } else if (!event.shiftKey && (document.activeElement === last || !modal.contains(document.activeElement))) {
    event.preventDefault(); first.focus();
  }
});

function crisisSupportReply() {
  return 'Saya turut prihatin. Kamu tidak harus melalui ini sendirian. Hubungi orang terdekat atau layanan darurat setempat sekarang, dan jangan sendirian jika kamu merasa dalam bahaya.';
}
function safetyUnavailableReply() {
  return 'Saya tidak dapat menyelesaikan pemeriksaan keselamatan dengan aman saat ini. Jika kamu dalam bahaya atau merasa akan menyakiti diri, hubungi orang terdekat atau layanan darurat setempat sekarang. Silakan coba lagi nanti.';
}

function offlineCompanionReply(text) {
  const t = text.toLowerCase();
  if (CRISIS_PATTERN.test(t)) return crisisSupportReply();
  if (/cemas|takut|panik|gugup/.test(t)) return 'Saya mendengar bahwa ini terasa berat. Coba hentikan sejenak dan bernapas normal. Apa satu hal yang sedang kamu butuhkan: didengarkan, dirapikan, atau diarahkan?';
  if (/fokus|belajar|kerja|pekerjaan/.test(t)) return 'Mari pilih satu tugas paling penting, lalu kerjakan selama lima menit tanpa multitasking. Apa tugas itu?';
  if (/tidur|lelah|istirahat/.test(t)) return 'Istirahat juga bagian dari progres. Apakah kamu bisa menurunkan volume, meredupkan layar, dan memberi diri waktu tenang?';
  if (/usaha|bisnis|uang|keuangan/.test(t)) return 'Kita bisa memecahnya menjadi satu tindakan nyata dan terukur. Bagian usaha apa yang ingin kamu evaluasi hari ini?';
  if (/rumah|bersih|energi/.test(t)) return 'Kita bisa menjadikannya ritual reset yang praktis: rapikan satu area, bersihkan, lalu tetapkan niat baik. Pilih satu tindakan yang bisa kamu lakukan.';
  if (/syukur|terima kasih/.test(t)) return 'Syukur itu layak dicatat. Apa satu hal kecil hari ini yang membuatmu bersyukur?';
  return 'Terima kasih sudah berbagi. Apa satu hal yang ingin kamu rasakan lebih ringan atau lebih terarah hari ini?';
}

function addMessage(role, text) {
  if (role === 'bot') lastBotReply = text;
  const div = document.createElement('div'); div.className = `message ${role}`; div.textContent = text; $('#chatLog').appendChild(div); $('#chatLog').scrollTop = $('#chatLog').scrollHeight;
}
function renderChat() {
  $('#chatLog').innerHTML = '';
  if (!chatMessages.length) addMessage('bot', authSession ? 'Halo, saya SwarA. Saya siap membantu refleksi Anda. Mode AI mengikuti konfigurasi backend.' : 'Halo, saya SwarA. Saya companion refleksi dalam mode demo offline. Apa yang ingin kamu bicarakan hari ini?');
  else chatMessages.forEach(message => addMessage(message.role, message.text));
  $('#companionMode').textContent = authSession ? (runtimeConfig.aiMode === 'configured' ? 'Companion · AI terkonfigurasi' : 'Companion · demo backend') : 'Companion · demo offline rule-based';
  $('#companionNotice').innerHTML = authSession ? '<strong>Mode terhubung:</strong> pesan dikirim ke backend hanya saat Anda mengirim. Memori digunakan hanya dengan consent; chat mentah tidak disimpan.' : '<strong>Mode lokal:</strong> jawaban disusun dari aturan sederhana. Hubungkan akun untuk sinkronisasi dan backend opsional. Jangan gunakan sebagai diagnosis atau terapi.';
}

async function sendCompanion(text) {
  const message = text.trim();
  if (!message) return;
  addMessage('user', message); chatMessages.push({ role: 'user', text: message }); $('#companionInput').value = ''; $('#chatStatus').textContent = 'SwarA sedang menyiapkan jawaban…';
  const submit = $('#chatForm button[type="submit"]'); submit.disabled = true;
  let reply; let mode = 'demo'; let safetyEscalated = false;
  const requestedMulti = runtimeConfig.aiMode === 'configured';
  if (authSession) {
    try {
      const result = await apiRequest('/api/companion/chat', { method: 'POST', body: { message, includeMemory: state.memoryEnabled, agentMode: requestedMulti ? 'multi' : 'single' } });
      if (typeof result.reply !== 'string' || !result.reply.trim()) throw new Error('Backend returned an invalid reply');
      reply = result.reply; mode = result.mode || 'ai'; safetyEscalated = result.safetyEscalated === true;
    } catch (error) {
      if (requestedMulti) {
        reply = safetyUnavailableReply(); mode = 'demo'; safetyEscalated = true;
        toast('Pemeriksaan backend gagal; jawaban keselamatan digunakan.', true);
      } else {
        reply = offlineCompanionReply(message);
        toast('Backend/AI tidak tersedia; jawaban demo offline digunakan.', true);
      }
    }
  } else reply = offlineCompanionReply(message);
  if (state.memoryEnabled && mode === 'demo' && !authSession) reply += ` Saya dapat menggunakan ${state.journal.length} refleksi lokal sebagai konteks hanya dengan izinmu.`;
  addMessage('bot', reply); chatMessages.push({ role: 'bot', text: reply }); chatMessages = chatMessages.slice(-30);
  $('#chatStatus').textContent = safetyEscalated ? 'Peringatan keselamatan · companion bukan layanan darurat.' : mode === 'ai' ? 'Jawaban AI · bukan diagnosis atau terapi.' : 'Jawaban demo · bukan diagnosis atau terapi.';
  submit.disabled = false; renderChatStatusOnly();
}
function renderChatStatusOnly() { $('#companionMode').textContent = authSession ? (runtimeConfig.aiMode === 'configured' ? 'Companion · AI terkonfigurasi' : 'Companion · demo backend') : 'Companion · demo offline rule-based'; }
$('#chatForm').addEventListener('submit', event => { event.preventDefault(); sendCompanion($('#companionInput').value); });
$$('.quick-prompt').forEach(button => button.addEventListener('click', () => { $('#companionInput').value = button.textContent; sendCompanion(button.textContent); }));

let speechRunId = 0;
let speechPauseTimer = null;

function speechSupported() {
  return 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
}

function voiceRank(voice) {
  // This is only a device-voice heuristic; it cannot certify a natural or whisper-like voice.
  const name = String(voice.name || '').toLowerCase();
  let rank = voice.localService ? 2 : 0;
  if (/natural|neural|premium|enhanced|whisper|bisik|soft/.test(name)) rank += 1;
  return rank;
}

function voiceChoices() {
  const indonesian = availableVoices.filter(voice => (voice.lang || '').toLowerCase().startsWith('id'));
  const pool = indonesian.length ? indonesian : availableVoices;
  return [...pool].sort((a, b) => voiceRank(b) - voiceRank(a));
}

function selectedVoice(selector) {
  const rawVoice = $(selector)?.value;
  const choices = voiceChoices();
  if (rawVoice === 'auto') return choices[0] || null;
  const rawVoiceIndex = rawVoice || '';
  const index = rawVoiceIndex === '' ? null : Number(rawVoiceIndex);
  return index !== null && Number.isInteger(index) && choices[index] ? choices[index] : null;
}

function populateVoiceOptions() {
  const select = $('#voiceSelect');
  const affirmationSelect = $('#affirmationVoiceSelect');
  const speak = $('#speakCompanion');
  const stop = $('#stopSpeaking');
  if (!speechSupported()) {
    [select, affirmationSelect, speak, stop, $('#stopAffirmationVoice'), $('#stopSurpriseVoice')].filter(Boolean).forEach(element => { element.disabled = true; });
    $('#voiceStatus').textContent = 'Web Speech API tidak tersedia di browser ini; jawaban dan bimbingan tetap dapat dibaca.';
    if ($('#affirmationVoiceStatus')) $('#affirmationVoiceStatus').textContent = 'Suara perangkat tidak tersedia; langkah bimbingan tetap dapat dibaca.';
    return;
  }
  try { availableVoices = window.speechSynthesis.getVoices() || []; }
  catch (error) { availableVoices = []; }
  const indonesian = availableVoices.filter(voice => (voice.lang || '').toLowerCase().startsWith('id'));
  const choices = voiceChoices();
  const options = `<option value="auto">Suara perangkat rekomendasi</option><option value="">Suara sistem default${indonesian.length ? '' : ' (tidak ada suara Indonesia terdeteksi)'}</option>` + choices.map((voice, index) => `<option value="${index}">${esc(voice.name)} · ${esc(voice.lang)}</option>`).join('');
  [select, affirmationSelect].filter(Boolean).forEach(element => {
    const firstPopulation = !element.dataset.voiceInitialized;
    const previous = element.value;
    const previousIsValid = [...element.options].some(option => option.value === previous);
    element.innerHTML = options;
    element.value = firstPopulation && element === affirmationSelect ? 'auto' : (previousIsValid ? previous : 'auto');
    element.dataset.voiceInitialized = 'true';
    element.disabled = false;
  });
  [speak, stop, $('#stopAffirmationVoice'), $('#stopSurpriseVoice')].filter(Boolean).forEach(element => { element.disabled = false; });
  $('#voiceStatus').textContent = indonesian.length ? 'Suara Indonesia tersedia; rekomendasi memakai suara lokal terbaik yang terdeteksi.' : 'Suara Indonesia tidak terdeteksi; pilih suara yang tersedia di perangkat.';
  if ($('#affirmationVoiceStatus')) $('#affirmationVoiceStatus').textContent = 'Frasa dipecah menjadi klausa dengan jeda 2,5 detik. Rate, pitch, dan volume narasi diturunkan menjadi 0,72/0,78/0,55 untuk suara lebih lembut; musik latar juga diturunkan. Kualitas suara bergantung pada perangkat.';
}

function stopSpeech(statusSelector, message = 'Pembacaan dihentikan.') {
  speechRunId += 1;
  clearTimeout(speechPauseTimer); speechPauseTimer = null;
  if (speechSupported()) window.speechSynthesis.cancel();
  stopNarrationMusic();
  const status = $(statusSelector);
  if (status) status.textContent = message;
}

function speakSegments(segments, { rate = 0.82, pitch = 0.95, volume = 0.85, statusSelector = '#voiceStatus', voiceSelector = '#voiceSelect', label = 'SwarA', onStart = null, onComplete = null, onError = null } = {}) {
  if (!speechSupported()) { toast('Suara tidak didukung browser ini; gunakan teks bimbingan.', true); return; }
  if (!segments.length) return;
  stopSpeech(statusSelector, `${label} disiapkan…`);
  const runId = ++speechRunId;
  const status = $(statusSelector);
  let index = 0;
  const finish = () => {
    if (status) status.textContent = 'Pembacaan selesai.';
    if (onComplete) onComplete();
  };
  const speakNext = () => {
    if (runId !== speechRunId) return;
    if (index >= segments.length) { finish(); return; }
    const segment = segments[index++];
    const utterance = new window.SpeechSynthesisUtterance(segment.text);
    utterance.lang = 'id-ID'; utterance.rate = rate; utterance.pitch = pitch; utterance.volume = volume;
    const voice = selectedVoice(voiceSelector); if (voice) utterance.voice = voice;
    utterance.onstart = () => { if (runId === speechRunId && status) status.textContent = `${label} sedang berbicara…`; };
    utterance.onend = () => {
      if (runId !== speechRunId) return;
      if (index < segments.length) {
        if (status) status.textContent = 'Jeda panjang…';
        speechPauseTimer = setTimeout(speakNext, segment.pauseAfter ?? 700);
      } else finish();
    };
    utterance.onerror = () => {
      if (runId !== speechRunId) return;
      if (status) status.textContent = 'Pembacaan tidak dapat dimulai; gunakan teks bimbingan.';
      if (onError) onError(); else if (onComplete) onComplete();
    };
    window.speechSynthesis.speak(utterance);
  };
  if (onStart) onStart();
  speakNext();
}

function speakLastReply() {
  if (!lastBotReply) { toast('Kirim pesan ke SwarA terlebih dahulu.', true); return; }
  speakSegments([{ text: lastBotReply, pauseAfter: 0 }], { rate: 0.88, pitch: 1, volume: 0.9, statusSelector: '#voiceStatus', voiceSelector: '#voiceSelect', label: 'SwarA' });
}

function speakAffirmation(id, statusSelector = '#affirmationVoiceStatus') {
  const item = affirmations.find(entry => entry.id === id);
  if (!item) { toast('Afirmasi tidak ditemukan.', true); return; }
  // Practical guidance comes first; the affirmation is spoken at the end.
  // Phrase-level pauses are defined in guidanceSegments().
  const segments = guidanceSegments(item);
  speakSegments(segments, {
    rate: 0.72, pitch: 0.78, volume: 0.55, statusSelector,
    voiceSelector: $('#affirmationVoiceSelect') ? '#affirmationVoiceSelect' : '#voiceSelect', label: 'Bimbingan SwarA',
    onStart: () => startNarrationMusic(item.category),
    onComplete: stopNarrationMusic,
    onError: stopNarrationMusic,
  });
}

$('#speakCompanion').addEventListener('click', speakLastReply);
$('#stopSpeaking').addEventListener('click', () => stopSpeech('#voiceStatus', 'Pembacaan suara dihentikan.'));
$('#stopAffirmationVoice')?.addEventListener('click', () => stopSpeech('#affirmationVoiceStatus', 'Bimbingan afirmasi dihentikan.'));
$('#stopSurpriseVoice')?.addEventListener('click', () => stopSpeech('#surpriseVoiceStatus', 'Bimbingan kejutan dihentikan.'));
if ('speechSynthesis' in window) window.speechSynthesis.addEventListener?.('voiceschanged', populateVoiceOptions);

// Supabase Auth REST is used only when the backend publishes its public config.
// Tokens stay in sessionStorage, never in the persistent local data store.
async function supabaseAuthRequest(path, body) {
  if (!runtimeConfig.supabaseUrl || !runtimeConfig.supabasePublishableKey) throw new Error('Backend Supabase belum dikonfigurasi.');
  const result = await fetch(`${runtimeConfig.supabaseUrl}/auth/v1/${path}`, { method: 'POST', headers: { apikey: runtimeConfig.supabasePublishableKey, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await result.json().catch(() => ({}));
  if (!result.ok) throw new Error(data.error_description || data.msg || data.message || 'Autentikasi gagal.');
  return data;
}

function sessionFromAuth(data) {
  if (!data.access_token || !data.user) return null;
  return { accessToken: data.access_token, refreshToken: data.refresh_token || '', user: data.user, expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000 };
}

async function validAuthSession() {
  if (!authSession) return null;
  if (authSession.expiresAt && authSession.expiresAt - Date.now() < 60_000 && authSession.refreshToken) {
    const data = await supabaseAuthRequest('token?grant_type=refresh_token', { refresh_token: authSession.refreshToken });
    const refreshed = sessionFromAuth(data); if (refreshed) saveAuthSession(refreshed); else saveAuthSession(null);
  }
  return authSession;
}

async function apiRequest(path, { method = 'GET', body } = {}, canRefresh = true) {
  const session = await validAuthSession();
  if (!session) throw new Error('Silakan masuk terlebih dahulu.');
  // Accept `/api/me` and `/me` without producing `/api/api/me`.
  const normalizedPath = path.startsWith('/api/') ? path : `/api${path.startsWith('/') ? path : `/${path}`}`;
  const result = await fetch(`${API_BASE}${normalizedPath}`, { method, credentials: 'same-origin', headers: { Accept: 'application/json', Authorization: `Bearer ${session.accessToken}`, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) }, body: body !== undefined ? JSON.stringify(body) : undefined });
  if (result.status === 401 && canRefresh && session.refreshToken) {
    try {
      const refreshedData = await supabaseAuthRequest('token?grant_type=refresh_token', { refresh_token: session.refreshToken });
      const refreshed = sessionFromAuth(refreshedData);
      if (refreshed) {
        saveAuthSession(refreshed);
        return apiRequest(path, { method, body }, false);
      }
    } catch (error) {
      saveAuthSession(null);
    }
  }
  if (result.status === 204) return null;
  const data = await result.json().catch(() => null);
  if (!result.ok) { const error = new Error(data?.error || `Permintaan gagal (${result.status})`); error.status = result.status; throw error; }
  return data;
}

async function loadRuntimeConfig() {
  try {
    const result = await fetch(`${API_BASE}/api/config`, { credentials: 'same-origin' });
    if (!result.ok) throw new Error('Config unavailable');
    const data = await result.json();
    runtimeConfig = { mode: data.mode === 'supabase' ? 'supabase' : 'local', supabaseUrl: data.supabaseUrl || null, supabasePublishableKey: data.supabasePublishableKey || null, aiMode: data.aiMode || 'demo' };
  } catch (error) { runtimeConfig = { mode: 'local', supabaseUrl: null, supabasePublishableKey: null, aiMode: 'demo' }; }
}

function mergeRemoteData(remote) {
  if (remote.profile) state.memoryEnabled = remote.profile.ai_memory_consent === true;
  if (Array.isArray(remote.goals)) {
    if (remote.goals.length) {
      const goal = remote.goals.find(item => item.active);
      if (goal) { state.goal = goal.title; state.goalId = goal.id; }
      else if (state.goalId) { state.goal = ''; state.goalId = null; }
    } else if (state.goalId) {
      // A previously synced goal was deleted remotely; do not resurrect it.
      state.goal = ''; state.goalId = null;
    }
  }
  const journalMap = new Map();
  state.journal.forEach(entry => journalMap.set(entry.remoteId || entry.id, entry));
  (remote.entries || []).forEach(entry => journalMap.set(entry.id, { id: entry.id, remoteId: entry.id, date: new Date(entry.reflected_at).toLocaleString('id-ID'), mood: entry.mood || 'Biasa saja', sleep: entry.sleep_hours ?? '', note: entry.note || '' }));
  state.journal = [...journalMap.values()].slice(-100);
  state.sessionRecords = [...state.sessionRecords, ...(remote.sessions || [])].slice(-100);
  state.sessions = Math.max(state.sessions, (remote.sessions || []).length);
  state.affirmations = [...new Set([...state.affirmations, ...(remote.completions || []).map(item => item.affirmation_key)])].slice(-500);
  save();
}

async function loadRemoteData() {
  if (!authSession) return;
  try {
    const [profile, goals, journal, sessions, affirmationsRemote] = await Promise.all([apiRequest('/api/me'), apiRequest('/api/goals'), apiRequest('/api/journal'), apiRequest('/api/sessions'), apiRequest('/api/affirmations')]);
    mergeRemoteData({ profile: profile.profile, goals: goals.goals, entries: journal.entries, sessions: sessions.sessions, completions: affirmationsRemote.completions });
    renderStats(); renderJournal(); renderAffirmations();
  } catch (error) { toast('Data lokal tetap tersedia; sinkronisasi akun gagal.', true); }
}

function renderAuth() {
  const status = $('#authStatus');
  if (authSession) {
    status.textContent = `Akun terhubung${authSession.user.email ? ` sebagai ${authSession.user.email}` : ''}. Token hanya disimpan untuk tab ini.`;
    $('#authForm').hidden = true; $('#logoutAuth').hidden = false;
  } else {
    status.textContent = runtimeConfig.mode === 'supabase' ? 'Backend Supabase tersedia. Masuk untuk sinkronisasi opsional; mode lokal tetap tersedia.' : 'Backend Supabase belum dikonfigurasi. Semua fitur inti tetap dapat dipakai dalam mode lokal.';
    $('#authForm').hidden = runtimeConfig.mode !== 'supabase'; $('#logoutAuth').hidden = true;
  }
  $('#privacyModeNote').textContent = runtimeConfig.aiMode === 'configured' ? 'Provider AI dikonfigurasi di server; kunci tidak pernah dikirim ke browser.' : 'AI belum dikonfigurasi; companion menggunakan fallback demo.';
  renderStats(); renderChat();
}

$('#authForm').addEventListener('submit', async event => {
  event.preventDefault();
  const email = $('#authEmail').value.trim(); const password = $('#authPassword').value;
  if (!email || !password) { toast('Isi email dan kata sandi.', true); return; }
  $('#authSubmit').disabled = true;
  try {
    const data = await supabaseAuthRequest('token?grant_type=password', { email, password }); const session = sessionFromAuth(data);
    if (!session) throw new Error('Sesi tidak diterima.'); saveAuthSession(session); event.target.reset(); await loadRemoteData(); renderAuth(); toast('Akun terhubung. Data lokal tetap tersedia.');
  } catch (error) { toast(error.message, true); } finally { $('#authSubmit').disabled = false; }
});
$('#authSignup').addEventListener('click', async () => {
  const email = $('#authEmail').value.trim(); const password = $('#authPassword').value;
  if (!email || password.length < 6) { toast('Gunakan email dan kata sandi minimal 6 karakter.', true); return; }
  $('#authSignup').disabled = true;
  try {
    const data = await supabaseAuthRequest('signup', { email, password }); const session = sessionFromAuth(data);
    if (session) { saveAuthSession(session); await loadRemoteData(); renderAuth(); toast('Akun dibuat dan terhubung.'); }
    else toast('Pendaftaran diterima. Periksa email untuk konfirmasi.');
  } catch (error) { toast(error.message, true); } finally { $('#authSignup').disabled = false; }
});
$('#logoutAuth').addEventListener('click', () => { saveAuthSession(null); chatMessages = []; renderAuth(); renderChat(); toast('Sesi dilepas. Data lokal tetap tersimpan di browser.'); });

$('#memoryToggle').addEventListener('change', async event => {
  const enabled = event.target.checked; const previous = state.memoryEnabled; state.memoryEnabled = enabled; save(); renderStats();
  if (authSession) {
    try { await apiRequest('/api/me/consent', { method: 'PATCH', body: { ai_memory_consent: enabled } }); }
    catch (error) { state.memoryEnabled = previous; event.target.checked = previous; save(); renderStats(); toast('Consent server gagal diperbarui.', true); return; }
  }
  if (!enabled) { chatMessages = []; renderChat(); }
  toast(enabled ? 'SwarA dapat menggunakan ringkasan refleksi dengan izinmu.' : 'Memori SwarA dinonaktifkan.');
});

function downloadJson(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$('#exportData').addEventListener('click', async () => {
  try { if (authSession) { const data = await apiRequest('/api/me/export'); downloadJson(data, 'swara-kesadaran-export.json'); } else downloadJson({ exported_at: new Date().toISOString(), data: state }, 'swara-kesadaran-data.json'); toast('Data diekspor.'); }
  catch (error) { toast('Ekspor server gagal; ekspor data lokal dapat dicoba.', true); }
});
$('#deleteData').addEventListener('click', async () => {
  if (!confirm('Hapus seluruh data Swara Kesadaran dari browser ini? Jika akun terhubung, data server juga akan dihapus.')) return;
  try { if (authSession) await apiRequest('/api/me/data', { method: 'DELETE' }); }
  catch (error) { toast('Penghapusan server gagal; data lokal tidak dihapus.', true); return; }
  localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(LEGACY_STORAGE_KEY); state = normalizeState({}); chatMessages = []; save(); renderStats(); renderJournal(); renderAffirmations(); renderChat(); renderLiteracy(); stopAudio(); toast('Data telah dihapus.');
});

async function initialize() {
  renderAudioCatalog(); renderFilters(); renderAffirmations(); renderLiteracy(); renderJournal(); renderStats(); renderChat(); renderAuth(); renderSurprise(); updateVolumeLabel(); updateAudioButtons(); populateVoiceOptions();
  $('#audioStyle').value = state.audioStyle; $('#musicPreset').value = state.musicPreset; $('#frequencyPreset').value = state.frequencyPreset; $('#audioDuration').value = String(state.audioDuration);
  await loadRuntimeConfig(); renderAuth();
  if (authSession) await loadRemoteData();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('./sw.js').catch(() => { /* Offline prototype still works without SW. */ });
}

initialize();
