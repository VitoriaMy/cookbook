import { request } from './client';

export const ingredientsApi = {
  list: () => request('/ingredients'),
  setPantry: (name, category, present) =>
    request('/ingredients/pantry', { method: 'PUT', body: { name, category, present } }),
  add: (name) => request('/ingredients/shopping', { method: 'POST', body: { name } }),
  check: (name, checked) =>
    request('/ingredients/shopping', { method: 'PATCH', body: { name, checked } }),
  remove: (name) => request('/ingredients/shopping', { method: 'DELETE', body: { name } }),
  clearPending: () => request('/ingredients/shopping/pending', { method: 'DELETE' }),
  import: (date, meal, selected) =>
    request('/ingredients/shopping/import', { method: 'POST', body: { date, meal, selected } }),
};
