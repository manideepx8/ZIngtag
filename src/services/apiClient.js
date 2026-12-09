const API_BASE = '/api';
const DEFAULT_TIMEOUT_MS = 5000;

async function request(path, options = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      signal: controller.signal,
      ...options,
    });

    if (res.status === 502 || res.status === 503 || res.status === 504) {
      return { ok: false, offline: true, status: res.status };
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { ok: false, offline: true, status: res.status };
    }

    const data = await res.json();
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: data?.error || `Request failed (${res.status})`,
        ...data,
      };
    }

    return { ok: true, ...data };
  } catch {
    return { ok: false, offline: true };
  } finally {
    clearTimeout(timeoutId);
  }
}

export function checkHealth() {
  return request('/health', { method: 'GET' });
}

export function fetchBootstrap() {
  return request('/bootstrap', { method: 'GET' });
}

export function loginAccount({ username, password }) {
  return request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export function registerAccount({ username, password, displayName, phone }) {
  return request('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ username, password, displayName, phone }),
  });
}

export function createLostItem(payload) {
  return request('/items/lost', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function createFoundItem(payload) {
  return request('/items/found', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function syncMatches(payload) {
  return request('/matches/sync', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function verifyLostItemOwnership(lostItemId, payload = {}) {
  return request(`/items/lost/${encodeURIComponent(lostItemId)}/verify-ownership`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function logExecutiveCall(caseId, payload = {}) {
  return request(`/executive/cases/${encodeURIComponent(caseId)}/call`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function verifyExecutiveCase(caseId, payload = {}) {
  return request(`/executive/cases/${encodeURIComponent(caseId)}/verify`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function handoverExecutiveCase(caseId, payload = {}) {
  return request(`/executive/cases/${encodeURIComponent(caseId)}/handover`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function markNotificationsRead(payload = {}) {
  return request('/notifications/read', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
