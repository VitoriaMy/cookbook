import { request } from './client';
const path = (date, meal) => `/planner/${encodeURIComponent(date)}/${encodeURIComponent(meal)}`;
export const plannerApi = {
  list: () => request('/planner'),
  adjust: (date, meal, dishId, delta) =>
    request(`${path(date, meal)}/draft`, { method: 'PATCH', body: { dishId, delta } }),
  clear: (date, meal) => request(`${path(date, meal)}/draft`, { method: 'DELETE' }),
  save: (date, meal) => request(path(date, meal), { method: 'PUT' }),
  removeItem: (date, meal, dishId) =>
    request(`${path(date, meal)}/items/${encodeURIComponent(dishId)}`, { method: 'DELETE' }),
};
