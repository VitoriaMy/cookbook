import { request } from './client';
export const menuApi = {
  list: () => request('/dishes'),
  create: (dish) => request('/dishes', { method: 'POST', body: dish }),
  update: (id, dish) => request(`/dishes/${encodeURIComponent(id)}`, { method: 'PUT', body: dish }),
  remove: (id) => request(`/dishes/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
