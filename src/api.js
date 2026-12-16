let studioToken = localStorage.getItem('archibot_studio_token') || '';

export function setStudioToken(token) {
  studioToken = token || '';
  if (studioToken) {
    localStorage.setItem('archibot_studio_token', studioToken);
  } else {
    localStorage.removeItem('archibot_studio_token');
  }
}

function authHeaders(extra = {}) {
  return studioToken ? { ...extra, 'x-studio-token': studioToken } : extra;
}

async function handleJson(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  getAuthStatus: () =>
    fetch('/api/auth/status', { headers: authHeaders() }).then(handleJson),
  login: (password) =>
    fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    }).then(handleJson),
  logout: () =>
    fetch('/api/auth/logout', {
      method: 'POST',
      headers: authHeaders(),
    }).then(handleJson),
  getBots: () => fetch('/api/bots', { headers: authHeaders() }).then(handleJson),
  getSettings: () =>
    fetch('/api/settings', { headers: authHeaders() }).then(handleJson),
  addKey: (payload) =>
    fetch('/api/keys', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    }).then(handleJson),
  updateKey: (id, payload) =>
    fetch(`/api/keys/${id}`, {
      method: 'PATCH',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    }).then(handleJson),
  deleteKey: (id) =>
    fetch(`/api/keys/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    }).then(handleJson),
  testKey: (id) =>
    fetch(`/api/keys/${id}/test`, {
      method: 'POST',
      headers: authHeaders(),
    }).then(handleJson),
  updateRouting: (payload) =>
    fetch('/api/settings/routing', {
      method: 'PUT',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    }).then(handleJson),
  getJobs: () => fetch('/api/jobs', { headers: authHeaders() }).then(handleJson),
  runJobs: (formData) =>
    fetch('/api/jobs/run', {
      method: 'POST',
      headers: authHeaders(),
      body: formData,
    }).then(handleJson),
  deleteJob: (id) =>
    fetch(`/api/jobs/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    }).then(handleJson),
};
