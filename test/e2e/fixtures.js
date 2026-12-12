import { test as base } from '@playwright/test';
import { SESSION_KEY } from '../../src/api/session.js';
import { MOCK_ACCOUNT_KEY } from '../../src/mocks/account.js';
import { DEFAULT_PROFILE } from '../../src/domain/account.js';

export { expect } from '@playwright/test';

export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(
      ({ sessionKey, accountKey, account }) => {
        localStorage.setItem(sessionKey, account.token);
        localStorage.setItem(accountKey, JSON.stringify(account));
      },
      {
        sessionKey: SESSION_KEY,
        accountKey: MOCK_ACCOUNT_KEY,
        account: { token: 'playwright-authenticated-session', profile: DEFAULT_PROFILE },
      },
    );
    await use(page);
  },
});
