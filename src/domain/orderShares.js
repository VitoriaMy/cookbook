import { MEALS, mealItems, setQuantity, validDate } from './planner.js';
import { THEMES } from './themes.js';
import { createToken } from './token.js';

export const SHARE_DURATIONS = [
  { minutes: 30, label: '30 分钟' },
  { minutes: 120, label: '2 小时' },
  { minutes: 1440, label: '24 小时' },
];

function reject(message, status = 400) {
  throw Object.assign(new Error(message), { status });
}

function matchingShares(state, date, meal) {
  if (!validDate(date) || !MEALS.some(({ id }) => id === meal)) reject('请选择日期和餐次');
  return Object.entries(state.orderShares ?? {})
    .filter(([, share]) => share.date === date && share.meal === meal)
    .sort(([, first], [, second]) => second.expiresAt - first.expiresAt);
}

function shareSettings(token, { date, meal, minutes, expiresAt, themeId, completion }) {
  return { token, date, meal, minutes, expiresAt, themeId, completedAt: completion?.at ?? null };
}

export function findOrderShare(state, date, meal) {
  const match = matchingShares(state, date, meal)[0];
  return match ? shareSettings(...match) : null;
}

export function saveOrderShare(state, { date, meal, minutes, themeId } = {}, now = Date.now()) {
  const [match, ...duplicates] = matchingShares(state, date, meal);
  if (minutes !== undefined && !SHARE_DURATIONS.some((duration) => duration.minutes === minutes))
    reject('请选择链接有效期');
  if (themeId !== undefined && !THEMES.some(({ id }) => id === themeId)) reject('请选择分享主题');

  state.orderShares ??= {};
  const [token, previous] = match ?? [createToken(), null];
  const duration = minutes ?? previous?.minutes ?? 120;
  const expiresAt =
    minutes === undefined && previous?.expiresAt > now
      ? previous.expiresAt
      : now + duration * 60_000;
  const share = {
    ...previous,
    date,
    meal,
    minutes: duration,
    expiresAt,
    themeId: themeId ?? previous?.themeId,
  };
  for (const [duplicate] of duplicates) delete state.orderShares[duplicate];
  state.orderShares[token] = share;
  return shareSettings(token, share);
}

export function validGuestId(id) {
  return typeof id === 'string' && /^[0-9a-f]{32}$/.test(id);
}

function readShare(state, token, owner, now) {
  const share = /^[0-9a-f]{32}$/.test(token) ? state.orderShares?.[token] : undefined;
  if (!share) reject('点菜链接不存在或已失效', 404);
  if (!owner && share.expiresAt <= now) reject('点菜链接已过期，请发起人重新分享', 410);
  return share;
}

function guestItems(share) {
  return Object.values(share.guests ?? {}).flatMap(({ items }) => items);
}

export function pendingGuestItems(state, date, meal) {
  const share = matchingShares(state, date, meal)[0]?.[1];
  return share && !share.completion ? guestItems(share) : [];
}

function ownerItems(state, share) {
  return mealItems(state, share.date, share.meal);
}

function ownOrder(state, share, { owner, guestId }) {
  if (!owner) return share.guests?.[guestId] ?? { items: [], revision: 0 };
  const items = ownerItems(state, share);
  return { items, revision: JSON.stringify(items.map(({ id, price, qty }) => [id, price, qty])) };
}

function shortItems(items) {
  return items.map(({ id, name, price, qty }) => ({ id, name, price, qty }));
}

function orderRecords(state, share) {
  return [
    { label: '分享人', items: shortItems(ownerItems(state, share)) },
    ...Object.values(share.guests ?? {}).map(({ number, items }) => ({
      label: `访客 ${number}`,
      items: shortItems(items),
    })),
  ].filter(({ items }) => items.length);
}

function sharedMenu(state, share, ownItems) {
  const locked = new Map(guestItems(share).map((dish) => [dish.id, dish.price]));
  for (const dish of ownerItems(state, share)) locked.set(dish.id, dish.price);
  const menu = state.dishes.map((dish) => ({ ...dish, price: locked.get(dish.id) ?? dish.price }));
  const available = new Set(menu.map(({ id }) => id));
  return [
    ...menu,
    ...ownItems
      .filter(({ id }) => !available.has(id))
      .map((dish) => ({
        ...dish,
        unavailable: true,
      })),
  ];
}

export function sharedOrderData(state, token, viewer, now = Date.now()) {
  const share = readShare(state, token, viewer.owner, now);
  const mine = ownOrder(state, share, viewer);
  return {
    ...shareSettings(token, share),
    owner: viewer.owner,
    orders: share.completion?.orders ?? orderRecords(state, share),
    mine: share.completion ? null : { items: shortItems(mine.items), revision: mine.revision },
    categories: state.categories,
    dishes: share.completion ? [] : sharedMenu(state, share, mine.items),
  };
}

export function submitSharedOrder(
  state,
  token,
  viewer,
  { revision, items } = {},
  now = Date.now(),
) {
  const share = readShare(state, token, viewer.owner, now);
  if (share.completion) reject('本餐已结束点菜', 409);
  if (!viewer.owner && !validGuestId(viewer.guestId)) reject('无法识别本次点菜，请刷新页面', 403);
  const previous = ownOrder(state, share, viewer);
  if (revision !== previous.revision) reject('你的点菜已更新，请刷新后再修改', 409);
  const menu = new Map(sharedMenu(state, share, previous.items).map((dish) => [dish.id, dish]));
  if (!Array.isArray(items) || items.length > menu.size) reject('点菜记录格式不正确');

  const current = new Map();
  for (const dish of [...ownerItems(state, share), ...guestItems(share)]) {
    current.set(dish.id, (current.get(dish.id) ?? 0) + dish.qty);
  }
  const previousQuantities = new Map(previous.items.map(({ id, qty }) => [id, qty]));
  const seen = new Set();
  const selected = items.map((item) => {
    const { dishId, qty, price } = item ?? {};
    const dish = menu.get(dishId);
    if (!dish || dish.price !== price) reject('菜单已更新，请刷新后重新点菜', 409);
    if (seen.has(dishId)) reject('点菜记录中有重复菜品');
    seen.add(dishId);
    if (!Number.isInteger(qty) || qty < 1 || qty > 99) reject('每道菜请选择 1 至 99 份');
    const oldQty = previousQuantities.get(dishId) ?? 0;
    if (dish.unavailable && qty > oldQty) reject('菜品已下架，只能减少份数', 409);
    const next = (current.get(dishId) ?? 0) + qty - oldQty;
    if (next > 99) reject(`餐袋内${dish.name}最多可有 99 份，请调整数量`, 409);
    const { unavailable, ...snapshot } = dish;
    return { ...snapshot, qty };
  });

  if (viewer.owner) {
    state.drafts[share.date] ??= {};
    state.drafts[share.date][share.meal] = selected;
  } else {
    share.guests ??= {};
    const number = previous.number ?? Object.keys(share.guests).length + 1;
    share.guests[viewer.guestId] = { number, revision: previous.revision + 1, items: selected };
  }
  return sharedOrderData(state, token, viewer, now);
}

export function completeSharedOrder(state, token, now = Date.now()) {
  const share = readShare(state, token, true, now);
  if (!share.completion) {
    const orders = orderRecords(state, share);
    for (const dish of guestItems(share))
      setQuantity(state, share.date, share.meal, dish, dish.qty);
    share.completion = { at: now, orders };
  }
  return sharedOrderData(state, token, { owner: true }, now);
}
