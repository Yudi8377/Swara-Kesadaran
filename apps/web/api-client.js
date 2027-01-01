// Optional API client for custom integrations. The self-contained index.html
// uses an equivalent inline client so the offline preview needs no module loading.
// Callers must keep tokens in memory/sessionStorage; never commit or log them.

export async function swaraConfig(baseUrl = '') {
  const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/api/config`, { credentials: 'same-origin' });
  if (!response.ok) throw new Error(`Config request failed (${response.status})`);
  return response.json();
}

export async function swaraHealthCheck(baseUrl = '') {
  const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/api/health`);
  if (!response.ok) throw new Error(`Health check failed (${response.status})`);
  return response.json();
}

export async function swaraApiRequest(baseUrl, path, { token, method = 'GET', body } = {}) {
  if (!token) throw new Error('Supabase user access token is required');
  // Accept both `/goals` and `/api/goals` without creating `/api/api/goals`.
  const normalizedPath = path.startsWith('/api/') ? path : `/api${path.startsWith('/') ? path : `/${path}`}`;
  const response = await fetch(`${baseUrl.replace(/\/+$/, '')}${normalizedPath}`, {
    method,
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.error || `API request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return data;
}

export async function supabaseAuthRequest({ supabaseUrl, publishableKey, path, body }) {
  if (!supabaseUrl || !publishableKey) throw new Error('Supabase public config is required');
  const response = await fetch(`${supabaseUrl.replace(/\/+$/, '')}/auth/v1/${path}`, {
    method: 'POST',
    headers: { apikey: publishableKey, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error_description || data.msg || data.message || 'Authentication failed');
  return data;
}
