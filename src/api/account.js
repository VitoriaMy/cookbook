import { request } from './client';

export const accountApi = {
  current: () => request('/account'),
  logIn: (credentials) => request('/account/login', { method: 'POST', body: credentials }),
  logOut: () => request('/account/logout', { method: 'POST' }),
  update: (profile) => request('/account', { method: 'PATCH', body: profile }),
};
