// Reference API client for a future backend integration.
// This file is not loaded by the current offline prototype.
// The caller must obtain a Supabase user access token through Supabase Auth.
// Do not store access tokens in localStorage or commit them to the repository.

export async function swaraApiRequest(baseUrl, path, { token, method = 'GET', body } = {}) {
  if (!baseUrl) throw new Error('API base URL is required');
  if (!token) throw new Error('Supabase user access token is required');

  const response = await fetch(`${baseUrl.replace(/\/+$/, '')}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || `API request failed (${response.status})`);
  return data;
}

export async function swaraHealthCheck(baseUrl) {
  if (!baseUrl) throw new Error('API base URL is required');
  const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/api/health`);
  if (!response.ok) throw new Error(`Health check failed (${response.status})`);
  return response.json();
}
