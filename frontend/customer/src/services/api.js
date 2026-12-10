import { apiBaseUrl } from '../../../shared/utils/api-base.js';

export class PublicApiError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

// From the latest session response. Every POST must send it back.
let csrfToken = '';
let onSignedOut = () => {};

// Called when the server no longer knows who the customer is.
export function setSignedOutHandler(handler) {
  onSignedOut = handler ?? (() => {});
}

async function request(action, { method = 'GET', query = {}, body, signal } = {}) {
  const qs = new URLSearchParams(query).toString();
  const headers = { Accept: 'application/json' };
  if (method === 'POST') {
    headers['X-CSRF-Token'] = csrfToken;
    headers['Content-Type'] = 'application/json';
  }
  const response = await fetch(`${apiBaseUrl()}/customer/${action}${qs ? `?${qs}` : ''}`, {
    method,
    // The session cookie belongs to the API address, so it must travel across sites.
    credentials: 'include',
    headers,
    body: method === 'POST' ? JSON.stringify(body ?? {}) : undefined,
    signal,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new PublicApiError(response.status, payload.error || 'service_unavailable');
  }
  return payload;
}

export async function fetchPublic(action, options) {
  try {
    return await request(action, options);
  } catch (error) {
    if (error.code === 'login_required') onSignedOut();
    throw error;
  }
}

function keepToken(session) {
  csrfToken = session.csrf ?? '';
  return session;
}

export async function fetchSession(signal) {
  return keepToken(await request('session', { signal }));
}

export async function openOrderLink(body, signal) {
  await fetchSession(signal);
  return request('open-order-link', { method: 'POST', body, signal });
}

export async function postCustomer(action, body) {
  try {
    return await request(action, { method: 'POST', body });
  } catch (error) {
    if (error.code === 'login_required') onSignedOut();
    if (error.code !== 'csrf_invalid') throw error;
    // The token no longer matches, usually because the session ran out. The refused request
    // changed nothing, so it is safe to send again while the customer is still signed in.
    const session = await fetchSession();
    if (!session.customer && action !== 'login') {
      onSignedOut();
      throw new PublicApiError(401, 'login_required');
    }
    return request(action, { method: 'POST', body });
  }
}

export async function signIn(username, password) {
  return keepToken(await postCustomer('login', { username, password }));
}

export async function signOut() {
  return keepToken(await postCustomer('logout'));
}
