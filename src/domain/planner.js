export const STORAGE_KEY = 'sancan-table-v1';
export const MEALS = [
  {
    id: 'breakfast',
    name: '早餐',
    time: '07:30',
    subtitle: '给一天一个温柔的开始',
    icon: 'sunrise',
  },
  { id: 'lunch', name: '午餐', time: '12:00', subtitle: '认真吃饭，好好生活', icon: 'sun' },
  { id: 'dinner', name: '晚餐', time: '18:30', subtitle: '用一顿好饭，收尾今天', icon: 'moon' },
];
export const CATEGORIES = ['主食饭面', '家常荤菜', '时蔬素食', '暖心汤羹', '早餐小食', '饮品甜点'];
export const UNCATEGORIZED = '未分类';
const photo = (id) => `/assets/dishes/${id}.jpg`;
export const SEED_DISHES = [
  {
    id: 'd1',
    name: '香煎鸡腿饭',
    category: '主食饭面',
    price: 2800,
    ingredients: ['鸡腿肉', '米饭', '西兰花', '鸡蛋', '生抽', '蜂蜜'],
    description: '外皮微焦，肉汁丰盈，配一碗热腾腾的米饭。',
    image: photo('chicken-rice'),
    tag: '人气家常',
  },
  {
    id: 'd2',
    name: '番茄鸡蛋面',
    category: '主食饭面',
    price: 1800,
    ingredients: ['面条', '番茄', '鸡蛋', '小葱', '盐', '食用油'],
    description: '酸甜番茄慢慢熬成汤底，简单的一碗也很满足。',
    image: photo('tomato-noodles'),
    tag: '一碗满足',
  },
  {
    id: 'd3',
    name: '田园时蔬沙拉',
    category: '时蔬素食',
    price: 2200,
    ingredients: ['生菜', '小番茄', '黄瓜', '胡萝卜', '橄榄油', '黑胡椒'],
    description: '几样当季蔬菜，一份清脆爽口的好心情。',
    image: photo('garden-salad'),
    tag: '清爽时蔬',
  },
  {
    id: 'd4',
    name: '香煎三文鱼',
    category: '家常荤菜',
    price: 4200,
    ingredients: ['三文鱼', '柠檬', '芦笋', '黄油', '海盐', '黑胡椒'],
    description: '小火香煎，挤一点柠檬，留住食材本来的鲜美。',
    image: photo('salmon'),
    tag: '',
  },
  {
    id: 'd5',
    name: '牛油果鸡蛋吐司',
    category: '早餐小食',
    price: 1600,
    ingredients: ['全麦吐司', '牛油果', '鸡蛋', '小番茄', '黑胡椒'],
    description: '酥脆吐司配绵密牛油果，慢慢享用一份早餐。',
    image: photo('toast'),
    tag: '早餐灵感',
  },
  {
    id: 'd6',
    name: '奶油南瓜汤',
    category: '暖心汤羹',
    price: 1200,
    ingredients: ['南瓜', '牛奶', '淡奶油', '洋葱', '盐'],
    description: '细腻香甜，热乎乎的一小碗，暖胃也暖心。',
    image: photo('pumpkin-soup'),
    tag: '',
  },
  {
    id: 'd7',
    name: '鲜果酸奶碗',
    category: '饮品甜点',
    price: 1500,
    ingredients: ['原味酸奶', '草莓', '蓝莓', '香蕉', '燕麦'],
    description: '酸奶与当季鲜果相遇，餐后也有一点小期待。',
    image: photo('yogurt'),
    tag: '',
  },
  {
    id: 'd8',
    name: '家常白米饭',
    category: '主食饭面',
    price: 300,
    ingredients: ['大米', '水'],
    description: '一碗颗粒饱满的白米饭，陪伴每一道家常菜。',
    image: '',
    tag: '',
  },
];
export function initialState() {
  return { version: 1, dishes: structuredClone(SEED_DISHES), plans: {}, drafts: {} };
}
export function todayKey(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  return ['year', 'month', 'day'].map((type) => parts.find((p) => p.type === type).value).join('-');
}
export function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
export function money(cents) {
  return (cents / 100).toLocaleString('zh-CN', {
    minimumFractionDigits: cents % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  });
}
export function parsePrice(value) {
  const text = String(value).trim();
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(text))
    throw new Error('请输入 0 至 99999.99 之间的价格，最多两位小数');
  const [whole, decimal = ''] = text.split('.');
  return Number(whole) * 100 + Number(decimal.padEnd(2, '0'));
}
export function categories(state) {
  return [
    ...new Set([...(state.categories ?? CATEGORIES), ...state.dishes.map((d) => d.category)]),
  ];
}
export function mealItems(state, date, meal) {
  return state.drafts[date]?.[meal] ?? state.plans[date]?.[meal]?.items ?? [];
}
export function total(items) {
  return items.reduce((sum, item) => sum + item.price * item.qty, 0);
}
export function count(items) {
  return items.reduce((sum, item) => sum + item.qty, 0);
}
export function combineMealItems(items) {
  const combined = new Map();
  for (const item of items) {
    const previous = combined.get(item.id);
    if (previous) previous.qty += item.qty;
    else combined.set(item.id, { ...item });
  }
  return [...combined.values()];
}
export function hasDraft(state, date, meal) {
  return Object.hasOwn(state.drafts[date] || {}, meal);
}
export function setQuantity(state, date, meal, dish, delta) {
  if (!validDate(date) || !MEALS.some((m) => m.id === meal)) throw new Error('请先选择日期和餐次');
  const items = structuredClone(mealItems(state, date, meal));
  const index = items.findIndex((item) => item.id === dish.id);
  const next = (index < 0 ? 0 : items[index].qty) + delta;
  if (next > 99) throw new Error('每道菜最多选择 99 份');
  if (next <= 0) {
    if (index >= 0) items.splice(index, 1);
  } else if (index >= 0) items[index].qty = next;
  else items.push({ ...structuredClone(dish), qty: next });
  state.drafts[date] ??= {};
  state.drafts[date][meal] = items;
}
export function saveMeal(state, date, meal, now = new Date()) {
  if (!validDate(date) || !MEALS.some((m) => m.id === meal)) throw new Error('请先选择日期和餐次');
  const items = structuredClone(mealItems(state, date, meal));
  if (items.length) {
    state.plans[date] ??= {};
    state.plans[date][meal] = { items, updatedAt: now.toISOString() };
  } else if (state.plans[date]) {
    delete state.plans[date][meal];
    if (!Object.keys(state.plans[date]).length) delete state.plans[date];
  }
  if (state.drafts[date]) {
    delete state.drafts[date][meal];
    if (!Object.keys(state.drafts[date]).length) delete state.drafts[date];
  }
}
export function dayItems(state, date) {
  return MEALS.flatMap((meal) => state.plans[date]?.[meal.id]?.items || []);
}
export function monthSummary(state, month) {
  const dates = Object.keys(state.plans).filter(
    (date) => date.startsWith(month + '-') && dayItems(state, date).length,
  );
  return {
    days: dates.length,
    meals: dates.reduce(
      (sum, date) => sum + MEALS.filter((m) => state.plans[date][m.id]?.items.length).length,
      0,
    ),
    total: dates.reduce((sum, date) => sum + total(dayItems(state, date)), 0),
  };
}
export function calendarDays(month) {
  const [year, m] = month.split('-').map(Number);
  const first = new Date(year, m - 1, 1, 12);
  const offset = (first.getDay() + 6) % 7;
  const length = new Date(year, m, 0, 12).getDate();
  return Array.from({ length: Math.ceil((length + offset) / 7) * 7 }, (_, i) => {
    const day = i - offset + 1;
    return day < 1 || day > length ? null : `${month}-${String(day).padStart(2, '0')}`;
  });
}
function validDish(dish) {
  return (
    dish &&
    typeof dish.id === 'string' &&
    typeof dish.name === 'string' &&
    typeof dish.category === 'string' &&
    Number.isSafeInteger(dish.price) &&
    dish.price >= 0 &&
    dish.price <= 9999999 &&
    Array.isArray(dish.ingredients) &&
    dish.ingredients.every((i) => typeof i === 'string') &&
    typeof dish.image === 'string'
  );
}
export function decodeState(raw) {
  const state = JSON.parse(raw);
  const record = (value) => value && typeof value === 'object' && !Array.isArray(value);
  const validItems = (items) =>
    Array.isArray(items) &&
    items.every(
      (item) => validDish(item) && Number.isInteger(item.qty) && item.qty > 0 && item.qty <= 99,
    );
  if (
    !state ||
    state.version !== 1 ||
    (state.categories !== undefined &&
      (!Array.isArray(state.categories) ||
        !state.categories.every((name) => typeof name === 'string'))) ||
    !Array.isArray(state.dishes) ||
    !state.dishes.every(validDish) ||
    !record(state.plans) ||
    !record(state.drafts)
  )
    throw new Error('本地数据格式不正确');
  for (const [date, meals] of Object.entries(state.plans)) {
    if (
      !validDate(date) ||
      !record(meals) ||
      !Object.entries(meals).every(
        ([meal, plan]) => MEALS.some((m) => m.id === meal) && plan && validItems(plan.items),
      )
    )
      throw new Error('菜单记录格式不正确');
  }
  for (const [date, meals] of Object.entries(state.drafts)) {
    if (
      !validDate(date) ||
      !record(meals) ||
      !Object.entries(meals).every(
        ([meal, items]) => MEALS.some((m) => m.id === meal) && validItems(items),
      )
    )
      throw new Error('餐袋记录格式不正确');
  }
  return state;
}
