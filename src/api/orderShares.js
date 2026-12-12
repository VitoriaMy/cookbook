import { request } from './client';

const path = (token) => `/shared-orders/${encodeURIComponent(token)}`;

export const orderSharesApi = {
  find: (date, meal) => request(`/shared-orders?${new URLSearchParams({ date, meal })}`),
  create: (invitation) => request('/shared-orders', { method: 'POST', body: invitation }),
  get: (token) => request(path(token)),
  submit: (token, order) => request(path(token), { method: 'POST', body: order }),
};
