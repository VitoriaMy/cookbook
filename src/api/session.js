export const SESSION_KEY = 'twinkle-session-v1';

export function sessionToken() {
  return localStorage.getItem(SESSION_KEY) || '';
}

export function saveSession(token) {
  if (token) localStorage.setItem(SESSION_KEY, token);
  else localStorage.removeItem(SESSION_KEY);
}
