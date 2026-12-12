import { MEALS, mealItems, setQuantity, total, validDate } from './planner.js';
import { createToken } from './token.js';

export const SHARE_DURATIONS = [
  { minutes: 30, label: '30 分钟' },
  { minutes: 120, label: '2 小时' },
  { minutes: 1440, label: '24 小时' },
];

function reject(message, status = 400) {
  throw Object.assign(new Error(message), { status });
}

export function createOrderShare(state, { date, meal, minutes } = {}, now = Date.now()) {
  if (!validDate(date) || !MEALS.some(({ id }) => id === meal)) reject('请选择日期和餐次');
  if (!SHARE_DURATIONS.some((duration) => duration.minutes === minutes)) reject('请选择链接有效期');

  state.orderShares ??= {};
  for (const [token, share] of Object.entries(state.orderShares)) {
    if (share.expiresAt <= now) delete state.orderShares[token];
  }
  const token = createToken();
  const expiresAt = now + minutes * 60_000;
  state.orderShares[token] = { date, meal, expiresAt, receipts: {} };
  return { token, date, meal, expiresAt };
}

export function activeOrderShare(state, token, now = Date.now()) {
  const share = /^[0-9a-f]{32}$/.test(token) ? state.orderShares?.[token] : undefined;
  if (!share) reject('点菜链接不存在或已失效', 404);
  if (share.expiresAt <= now) reject('点菜链接已过期，请发起人重新分享', 410);
  return share;
}

export function sharedOrderMenu(state, { date, meal }) {
  const existing = new Map(mealItems(state, date, meal).map((dish) => [dish.id, dish.price]));
  return state.dishes.map((dish) => ({ ...dish, price: existing.get(dish.id) ?? dish.price }));
}

export function submitSharedOrder(state, token, { submissionId, items } = {}, now = Date.now()) {
  const share = activeOrderShare(state, token, now);
  if (typeof submissionId !== 'string' || !/^[0-9a-f]{32}$/.test(submissionId))
    reject('点菜请求不正确');
  if (share.receipts[submissionId]) return share.receipts[submissionId];
  if (!Array.isArray(items) || !items.length || items.length > state.dishes.length) {
    reject('请至少选择一道菜单中的菜品');
  }

  const menu = new Map(sharedOrderMenu(state, share).map((dish) => [dish.id, dish]));
  const current = new Map(
    mealItems(state, share.date, share.meal).map((dish) => [dish.id, dish.qty]),
  );
  const selected = items.map((item) => {
    const { dishId, qty, price } = item ?? {};
    const dish = menu.get(dishId);
    if (!dish || dish.price !== price) reject('菜单已更新，请刷新后重新点菜', 409);
    if (!Number.isInteger(qty) || qty < 1 || qty > 99) reject('每道菜请选择 1 至 99 份');
    const next = (current.get(dishId) ?? 0) + qty;
    if (next > 99) reject(`餐袋内${dish.name}最多可有 99 份，请调整数量`, 409);
    current.set(dishId, next);
    return { ...dish, qty };
  });

  for (const dish of selected) setQuantity(state, share.date, share.meal, dish, dish.qty);
  const receipt = { date: share.date, meal: share.meal, total: total(selected) };
  share.receipts[submissionId] = receipt;
  return receipt;
}
