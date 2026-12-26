// Every call the back office makes. Kept apart from the shop's api.js so the shop never ships admin code.
import { ApiError } from '../lib/api.js';

/** Fired when the server says we are no longer signed in, so the screen can show the sign-in form. */
export const SIGNED_OUT = 'bka:signedout';
/** Fired when the shop requires two-step sign-in and this admin has not set it up yet. */
export const MFA_NEEDED = 'bka:mfaneeded';

async function call(path, { method = 'GET', body, form } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      // A FormData body sets its own content type (it carries the file boundary).
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: form || (body ? JSON.stringify(body) : undefined),
    });
  } catch {
    throw new ApiError('We could not reach the server. Check your internet connection and try again.', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event(SIGNED_OUT));
    if (res.status === 403 && data.fields?.mfa === 'setup') window.dispatchEvent(new Event(MFA_NEEDED));
    throw new ApiError(data.error || 'Something went wrong on the server. Please try again.', res.status, data.fields);
  }
  return data;
}

const query = (params = {}) => {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v !== '' && v != null && q.set(k, v));
  return q.size ? `?${q}` : '';
};

const enc = encodeURIComponent;

export const adminApi = {
  me: () => call('/auth/me'),
  login: (email, password, code) => call('/auth/login', { method: 'POST', body: { email, password, ...(code && { code }) } }),
  logout: () => call('/auth/logout', { method: 'POST' }),

  security: () => call('/admin/security'),
  mfa: (step, body) => call(`/admin/security/mfa/${step}`, { method: 'POST', body }),

  summary: () => call('/admin/summary'),
  list: (resource, params) => call(`/admin/${resource}${query(params)}`),
  get: (resource, id) => call(`/admin/${resource}/${enc(id)}`),
  create: (resource, body) => call(`/admin/${resource}`, { method: 'POST', body }),
  put: (resource, id, body) => call(`/admin/${resource}/${enc(id)}`, { method: 'PUT', body }),
  patch: (resource, id, body) => call(`/admin/${resource}/${enc(id)}`, { method: 'PATCH', body }),
  remove: (resource, id) => call(`/admin/${resource}/${enc(id)}`, { method: 'DELETE' }),

  addNote: (number, body) => call(`/admin/orders/${enc(number)}/notes`, { method: 'POST', body }),
  refund: (number, body) => call(`/admin/orders/${enc(number)}/refund`, { method: 'POST', body }),
  checkRefund: (number, refundId) => call(`/admin/orders/${enc(number)}/refunds/${enc(refundId)}/check`, { method: 'POST' }),
  getSettings: () => call('/admin/settings'),
  saveSettings: (body) => call('/admin/settings', { method: 'PUT', body }),
  upload: (file) => {
    const form = new FormData();
    form.append('file', file);
    return call('/admin/uploads', { method: 'POST', form });
  },
};

/** Download a spreadsheet file. Fetched first so a server error shows as a message, not as a broken file. */
export async function downloadCsv(resource, filename, params) {
  const res = await fetch(`/api/admin/${resource}/export.csv${query(params)}`).catch(() => null);
  if (!res?.ok) {
    if (res?.status === 401) window.dispatchEvent(new Event(SIGNED_OUT));
    throw new ApiError('The file could not be made. Please try again.', res?.status || 0);
  }
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}

/** Lists normally come as { items, total, page, pages }; a plain array is accepted too. */
export function asList(data) {
  const items = Array.isArray(data) ? data : data?.items || [];
  return { items, total: data?.total ?? items.length, page: data?.page ?? 1, pages: data?.pages ?? 1 };
}

export const idOf = (thing) => thing?.id || thing?._id;
