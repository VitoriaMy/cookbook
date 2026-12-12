import { expect, test, vi } from 'vitest';
import { accountApi } from '../src/api/account';
import { menuApi } from '../src/api/menu';
import { orderSharesApi } from '../src/api/orderShares';
import { plannerApi } from '../src/api/planner';
import { saveSession } from '../src/api/session';
import { DEMO_ACCOUNT } from '../src/domain/account';

const selection = { date: '2026-12-12', meal: 'lunch', minutes: 30, themeId: 'starfolk' };
const first = 'a'.repeat(32);
const second = 'b'.repeat(32);
const chicken = (qty) => ({ dishId: 'd1', price: 2800, qty });
const rice = (qty) => ({ dishId: 'd2', price: 1800, qty });

async function logIn() {
  const { token } = await accountApi.logIn(DEMO_ACCOUNT);
  saveSession(token);
  return token;
}

test('任何持链接的人可看全部记录，访客只能修改自己的点菜', async () => {
  await expect(orderSharesApi.create(selection)).rejects.toMatchObject({ status: 401 });
  await expect(orderSharesApi.find(selection.date, selection.meal)).rejects.toMatchObject({
    status: 401,
  });
  await logIn();
  await plannerApi.adjust(selection.date, selection.meal, 'd2', 1);
  const share = await orderSharesApi.create(selection);
  saveSession('');
  const { token } = share;

  const shared = await orderSharesApi.get(token, first);
  expect(shared).toMatchObject({
    date: selection.date,
    meal: selection.meal,
    expiresAt: share.expiresAt,
    themeId: 'starfolk',
    owner: false,
    mine: { items: [], revision: 0 },
  });
  expect(shared).not.toHaveProperty('drafts');
  await expect(
    orderSharesApi.submit(token, { revision: 0, items: [chicken(1)] }),
  ).rejects.toMatchObject({
    status: 403,
  });

  await orderSharesApi.submit(token, { revision: 0, items: [chicken(2)] }, first);
  const other = await orderSharesApi.get(token, second);
  expect(other.mine).toEqual({ items: [], revision: 0 });
  expect(other.orders).toMatchObject([
    { label: '分享人', items: [{ id: 'd2', qty: 1 }] },
    { label: '访客 1', items: [{ id: 'd1', qty: 2 }] },
  ]);
  expect(JSON.stringify(other)).not.toContain(first);

  await orderSharesApi.submit(token, { revision: 0, items: [chicken(1)] }, second);
  await expect(
    orderSharesApi.submit(token, { revision: 0, items: [] }, first),
  ).rejects.toMatchObject({ status: 409 });
  const cleared = await orderSharesApi.submit(token, { revision: 1, items: [] }, first);
  expect(cleared.mine).toEqual({ revision: 2, items: [] });
  expect(cleared.orders).toMatchObject([
    { label: '分享人', items: [{ id: 'd2', qty: 1 }] },
    { label: '访客 2', items: [{ id: 'd1', qty: 1 }] },
  ]);
});

test('仅分享人可以结束点菜，记录只汇总一次且完成后只读', async () => {
  const ownerSession = await logIn();
  await plannerApi.adjust(selection.date, selection.meal, 'd1', 1);
  const { token } = await orderSharesApi.create(selection);
  saveSession('');
  await orderSharesApi.submit(token, { revision: 0, items: [chicken(2)] }, first);
  await orderSharesApi.submit(token, { revision: 0, items: [rice(4)] }, second);
  await expect(orderSharesApi.complete(token)).rejects.toMatchObject({ status: 401 });

  saveSession(ownerSession);
  const owner = await orderSharesApi.get(token);
  expect(owner.owner).toBe(true);
  expect(owner.mine.items).toMatchObject([{ id: 'd1', qty: 1 }]);
  await orderSharesApi.submit(token, { revision: owner.mine.revision, items: [chicken(3)] });
  const completed = await orderSharesApi.complete(token);
  expect(completed.completedAt).toBeGreaterThan(0);
  await expect(orderSharesApi.complete(token)).resolves.toEqual(completed);
  expect((await plannerApi.list()).drafts[selection.date].lunch).toMatchObject([
    { id: 'd1', qty: 5 },
    { id: 'd2', qty: 4 },
  ]);
  await orderSharesApi.create({ ...selection, minutes: 120 });

  saveSession('');
  const guest = await orderSharesApi.get(token, first);
  expect(guest.orders).toEqual(completed.orders);
  expect(guest.mine).toBeNull();
  await expect(
    orderSharesApi.submit(token, { revision: 1, items: [] }, first),
  ).rejects.toMatchObject({ status: 409 });
});

test('续期沿用链接及记录，不同日期和餐次各有链接', async () => {
  const now = Date.now();
  const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
  const ownerSession = await logIn();
  await expect(orderSharesApi.create({ ...selection, minutes: 99999 })).rejects.toMatchObject({
    status: 400,
  });
  const share = await orderSharesApi.create(selection);
  expect(share.expiresAt).toBe(now + 30 * 60_000);
  saveSession('');
  await orderSharesApi.submit(share.token, { revision: 0, items: [chicken(2)] }, first);
  clock.mockReturnValue(share.expiresAt);
  await expect(orderSharesApi.get(share.token, first)).rejects.toMatchObject({ status: 410 });

  saveSession(ownerSession);
  await expect(orderSharesApi.find(selection.date, selection.meal)).resolves.toEqual(share);
  const updated = await orderSharesApi.create({
    ...selection,
    minutes: 120,
    themeId: 'black-pink',
  });
  expect(updated).toMatchObject({
    token: share.token,
    themeId: 'black-pink',
    expiresAt: share.expiresAt + 120 * 60_000,
  });
  const dinner = await orderSharesApi.create({ ...selection, meal: 'dinner' });
  const tomorrow = await orderSharesApi.create({ ...selection, date: '2026-12-13' });
  expect(new Set([share.token, dinner.token, tomorrow.token]).size).toBe(3);

  saveSession('');
  await expect(orderSharesApi.get(share.token, first)).resolves.toMatchObject({
    themeId: 'black-pink',
    mine: { items: [{ id: 'd1', qty: 2 }], revision: 1 },
  });
});

test('菜价更新或总数量超出时不会留下部分点菜', async () => {
  const ownerSession = await logIn();
  const { token } = await orderSharesApi.create(selection);
  const { dishes } = await menuApi.snapshot();
  await menuApi.update('d1', { ...dishes[0], price: 3200 });
  saveSession('');
  await expect(
    orderSharesApi.submit(token, { revision: 0, items: [chicken(1)] }, first),
  ).rejects.toMatchObject({ status: 409 });
  await orderSharesApi.submit(
    token,
    { revision: 0, items: [{ dishId: 'd1', price: 3200, qty: 99 }] },
    first,
  );
  await expect(
    orderSharesApi.submit(
      token,
      { revision: 0, items: [rice(1), { dishId: 'd1', price: 3200, qty: 1 }] },
      second,
    ),
  ).rejects.toMatchObject({ status: 409 });
  expect((await orderSharesApi.get(token, second)).mine.items).toEqual([]);

  saveSession(ownerSession);
  await expect(plannerApi.adjust(selection.date, selection.meal, 'd1', 1)).rejects.toMatchObject({
    status: 409,
  });
  await orderSharesApi.complete(token);
  expect((await plannerApi.list()).drafts[selection.date].lunch).toMatchObject([
    { id: 'd1', qty: 99 },
  ]);
});
