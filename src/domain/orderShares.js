import { MEALS, combineMealItems, mealItems, setQuantity, validDate } from './planner.js';
import { THEMES } from './themes.js';
import { createToken } from './token.js';

function reject(message, status = 400) {
  throw Object.assign(new Error(message), { status });
}

const stageKey = (date, meal) => `${date}:${meal}`;
const deadlineOf = (share) => share.deadlineAt ?? share.expiresAt;

function stageShares(state) {
  const stages = new Map();
  for (const [token, share] of Object.entries(state.orderShares ?? {})) {
    const key = stageKey(share.date, share.meal);
    const previous = stages.get(key)?.share;
    // A saved deadline identifies the canonical link even if an older duplicate expired later.
    if (
      !previous ||
      (previous.deadlineAt === undefined &&
        (share.deadlineAt !== undefined || deadlineOf(share) >= deadlineOf(previous)))
    ) {
      stages.set(key, { token, share });
    }
  }
  return stages;
}

function findStage(state, date, meal) {
  if (!validDate(date) || !MEALS.some(({ id }) => id === meal)) reject('请选择日期和餐次');
  return stageShares(state).get(stageKey(date, meal));
}

function shareSettings(token, share) {
  const { date, meal, themeId, completion } = share;
  return {
    token,
    date,
    meal,
    deadlineAt: deadlineOf(share),
    themeId,
    completedAt: completion?.at ?? null,
  };
}

export function findOrderShare(state, date, meal, now = Date.now()) {
  const match = findStage(state, date, meal);
  if (!match) return null;
  const { token, share } = match;
  return {
    ...shareSettings(token, share),
    guestItems: share.completion ? [] : shortItems(combineMealItems(guestItems(share))),
    serverNow: now,
  };
}

export function saveOrderShare(state, { date, meal, deadlineAt, themeId } = {}, now = Date.now()) {
  const match = findStage(state, date, meal);
  if (
    deadlineAt !== undefined &&
    (!Number.isSafeInteger(deadlineAt) || deadlineAt <= now || deadlineAt > 8.64e15)
  )
    reject('请选择未来的点餐截止时间');
  if (themeId !== undefined && !THEMES.some(({ id }) => id === themeId)) reject('请选择分享主题');

  const previous = match?.share;
  if (deadlineAt !== undefined && previous && (previous.completion || deadlineOf(previous) <= now))
    reject('本餐已结束点菜，截止时间不能修改', 409);
  state.orderShares ??= {};
  const token = match?.token ?? createToken();
  const defaultDeadline = Math.ceil((now + 2 * 60 * 60_000) / 60_000) * 60_000;
  const share = {
    ...previous,
    date,
    meal,
    deadlineAt: deadlineAt ?? (previous && deadlineOf(previous)) ?? defaultDeadline,
    themeId: themeId ?? previous?.themeId,
  };
  delete share.expiresAt;
  delete share.minutes;
  state.orderShares[token] = share;
  return shareSettings(token, share);
}

export function validGuestId(id) {
  return typeof id === 'string' && /^[0-9a-f]{32}$/.test(id);
}

function readShare(state, token) {
  const share = /^[0-9a-f]{32}$/.test(token) ? state.orderShares?.[token] : undefined;
  if (!share) reject('点菜链接不存在', 404);
  return findStage(state, share.date, share.meal).share;
}

function guestItems(share) {
  return Object.values(share.guests ?? {}).flatMap(({ items }) => items);
}

export function pendingGuestItems(state, date, meal) {
  const share = findStage(state, date, meal)?.share;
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
  const share = readShare(state, token);
  const mine = ownOrder(state, share, viewer);
  const orders = share.completion?.orders ?? orderRecords(state, share);
  return {
    ...shareSettings(token, share),
    serverNow: now,
    owner: viewer.owner,
    orders,
    bag: combineMealItems(orders.flatMap(({ items }) => items)),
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
  const share = readShare(state, token);
  if (share.completion || deadlineOf(share) <= now) reject('本餐已结束点菜', 409);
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

function finishShare(state, share, at) {
  const orders = orderRecords(state, share);
  for (const dish of guestItems(share)) setQuantity(state, share.date, share.meal, dish, dish.qty);
  share.deadlineAt = deadlineOf(share);
  share.completion = { at, orders };
}

export function nextOrderDeadline(state) {
  let earliest = Infinity;
  for (const { share } of stageShares(state).values()) {
    if (!share.completion && deadlineOf(share) < earliest) earliest = deadlineOf(share);
  }
  return earliest;
}

export function closeDueOrderShares(state, now = Date.now()) {
  let changed = false;
  for (const { share } of stageShares(state).values()) {
    const deadline = deadlineOf(share);
    if (share.completion || !(deadline <= now)) continue;
    finishShare(state, share, deadline);
    changed = true;
  }
  return changed;
}

export function completeSharedOrder(state, token, now = Date.now()) {
  const share = readShare(state, token);
  if (!share.completion) finishShare(state, share, Math.min(now, deadlineOf(share) ?? now));
  return sharedOrderData(state, token, { owner: true }, now);
}
