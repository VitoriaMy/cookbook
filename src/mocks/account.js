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
