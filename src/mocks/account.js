import { DEFAULT_PROFILE } from '../domain/account.js';

export const MOCK_ACCOUNT_KEY = 'twinkle-mock-account-v1';

export function readMockAccount() {
  return (
    JSON.parse(localStorage.getItem(MOCK_ACCOUNT_KEY)) ?? { profile: DEFAULT_PROFILE, token: '' }
  );
}

export function saveMockAccount(account) {
  localStorage.setItem(MOCK_ACCOUNT_KEY, JSON.stringify(account));
}

export function createMockToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}
