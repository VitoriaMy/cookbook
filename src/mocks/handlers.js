import { DEMO_ACCOUNT } from '../domain/account';
import { createHandlers } from '../server/handlers';
import { repository } from './repository';
import { readMockAccount, saveMockAccount } from './account';

export const handlers = createHandlers({
  repository,
  readAccount: readMockAccount,
  saveAccount: saveMockAccount,
  credentials: DEMO_ACCOUNT,
  latency: import.meta.env.MODE === 'test' ? 0 : 160,
});
