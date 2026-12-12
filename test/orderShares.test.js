import { expect, test, vi } from 'vitest';
import { accountApi } from '../src/api/account';
import { menuApi } from '../src/api/menu';
import { orderSharesApi } from '../src/api/orderShares';
import { plannerApi } from '../src/api/planner';
import { saveSession } from '../src/api/session';
import { DEMO_ACCOUNT } from '../src/domain/account';

const selection = { date: '2026-12-12', meal: 'lunch', minutes: 30 };
const order = {
  submissionId: 'a'.repeat(32),
  items: [{ dishId: 'd1', price: 2800, qty: 2 }],
};

async function logIn() {
  const { token } = await accountApi.logIn(DEMO_ACCOUNT);
  saveSession(token);
  return token;
}

test('仅登录用户能生成链接，访客可提交到指定餐袋并安全重试', async () => {
  await expect(orderSharesApi.create(selection)).rejects.toMatchObject({ status: 401 });
  const token = await logIn();
  await plannerApi.adjust(selection.date, 'dinner', 'd2', 1);
  const share = await orderSharesApi.create(selection);
  saveSession('');

  const shared = await orderSharesApi.get(share.token);
  expect(shared).toMatchObject({
    date: selection.date,
    meal: selection.meal,
    expiresAt: share.expiresAt,
  });
  expect(shared).not.toHaveProperty('drafts');
  expect(shared).not.toHaveProperty('receipts');
  await expect(plannerApi.save(selection.date, selection.meal)).rejects.toMatchObject({
    status: 401,
  });
  await expect(orderSharesApi.submit(share.token, order)).resolves.toMatchObject({ total: 5600 });
  await expect(orderSharesApi.submit(share.token, order)).resolves.toMatchObject({ total: 5600 });
  await orderSharesApi.submit(share.token, { ...order, submissionId: 'b'.repeat(32) });

  saveSession(token);
  const planner = await plannerApi.list();
  expect(planner.drafts[selection.date].lunch).toMatchObject([{ id: 'd1', qty: 4 }]);
  expect(planner.drafts[selection.date].dinner).toMatchObject([{ id: 'd2', qty: 1 }]);
  expect(planner.plans).toEqual({});
});

test('链接到期时读取及提交均被拒绝', async () => {
  const now = Date.now();
  const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
  await logIn();
  await expect(orderSharesApi.create({ ...selection, minutes: 99999 })).rejects.toMatchObject({
    status: 400,
  });
  const share = await orderSharesApi.create(selection);
  expect(share.expiresAt).toBe(now + 30 * 60_000);
  clock.mockReturnValue(share.expiresAt);
  await expect(orderSharesApi.get(share.token)).rejects.toMatchObject({ status: 410 });
  await expect(orderSharesApi.submit(share.token, order)).rejects.toMatchObject({ status: 410 });
  expect((await plannerApi.list()).drafts).toEqual({});
});

test('菜品价格变动或数量溢出时不会部分写入', async () => {
  await logIn();
  const share = await orderSharesApi.create(selection);
  const { dishes } = await menuApi.snapshot();
  await menuApi.update('d1', { ...dishes[0], price: 3200 });
  await expect(orderSharesApi.submit(share.token, order)).rejects.toMatchObject({ status: 409 });
  const ninetyNine = { ...order, items: [{ dishId: 'd1', price: 3200, qty: 99 }] };
  await orderSharesApi.submit(share.token, ninetyNine);
  const overflow = {
    submissionId: 'c'.repeat(32),
    items: [
      { dishId: 'd2', price: 1800, qty: 1 },
      { dishId: 'd1', price: 3200, qty: 1 },
    ],
  };
  await expect(orderSharesApi.submit(share.token, overflow)).rejects.toMatchObject({ status: 409 });
  expect((await plannerApi.list()).drafts[selection.date].lunch).toMatchObject([
    { id: 'd1', qty: 99 },
  ]);
});
