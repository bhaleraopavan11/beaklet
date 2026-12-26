// Every call to the Express API goes through here. Shapes are described in docs/API.md.

export class ApiError extends Error {
  constructor(message, status, fields) {
    super(message);
    this.status = status;
    this.fields = fields || {}; // per-field messages for forms
  }
}

async function request(path, options = {}) {
  const { body } = options;
  // A FormData body (photo upload) must go as it is: the browser writes its own content type.
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  let res;
  try {
    res = await fetch(`/api${path}`, {
      ...options,
      headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
      body: body && !isForm ? JSON.stringify(body) : body,
    });
  } catch {
    throw new ApiError('We could not reach the server. Please check your connection and try again.', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || 'Something went wrong. Please try again.', res.status, data.fields);
  return data;
}

const post = (path, body) => request(path, { method: 'POST', body: body || {} });
const put = (path, body) => request(path, { method: 'PUT', body });
const id = encodeURIComponent;
const withToken = (token) => (token ? `?token=${id(token)}` : '');

export const api = {
  config: () => request('/config'),
  products: () => request('/products'),
  product: (slug) => request(`/products/${id(slug)}`),

  // orders: `extra` may carry couponCode, email and state so the totals match what will be charged
  quote: (items, extra = {}) => post('/orders/quote', { items, ...extra }),
  createOrder: (order) => post('/orders', order),
  verifyOrder: (number, body) => post(`/orders/${id(number)}/verify`, body),
  order: (number, token) => request(`/orders/${id(number)}${withToken(token)}`),
  invoiceUrl: (number, token) => `/api/orders/${id(number)}/invoice.pdf${withToken(token)}`,

  captureCart: (email, items, couponCode) => post('/carts/capture', { email, items, couponCode }),
  restoreCart: (token) => request(`/carts/restore/${id(token)}`),

  me: () => request('/auth/me'),
  login: (email, password, remember, code) => post('/auth/login', { email, password, remember, ...(code && { code }) }),
  logout: () => post('/auth/logout'),
  register: (email) => post('/auth/register', { email }),
  forgotPassword: (email) => post('/auth/forgot', { email }),
  resetPassword: (token, password) => post('/auth/reset', { token, password }),

  myOrders: () => request('/account/orders'),
  addresses: () => request('/account/addresses'),
  saveAddresses: (addresses) => put('/account/addresses', addresses),
  saveDetails: (details) => put('/account/details', details),

  subscribe: (email, list = 'newsletter') => post('/subscribe', { email, list }),
  sendMessage: (message) => post('/messages', message), // JSON, or FormData for a return with photos
};
