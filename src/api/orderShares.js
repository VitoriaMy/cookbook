import { request } from './client';

const path = (token) => `/shared-orders/${encodeURIComponent(token)}`;
const guestHeaders = (guestId) => (guestId ? { 'X-Twinkle-Guest': guestId } : undefined);

export const orderSharesApi = {
  find: (date, meal) => request(`/shared-orders?${new URLSearchParams({ date, meal })}`),
  create: (invitation) => request('/shared-orders', { method: 'POST', body: invitation }),
  get: (token, guestId) => request(path(token), { headers: guestHeaders(guestId) }),
  submit: (token, order, guestId) =>
    request(path(token), { method: 'POST', body: order, headers: guestHeaders(guestId) }),
  complete: (token) => request(`${path(token)}/complete`, { method: 'POST' }),
};
