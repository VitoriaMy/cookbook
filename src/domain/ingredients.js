import { dayItems } from './planner.js';

export const INGREDIENT_GROUPS = [
  {
    name: '蔬菜',
    items: [
      '番茄',
      '小番茄',
      '西兰花',
      '生菜',
      '黄瓜',
      '胡萝卜',
      '土豆',
      '洋葱',
      '南瓜',
      '芦笋',
      '青椒',
      '菠菜',
      '白菜',
      '香菇',
    ],
  },
  {
    name: '肉类',
    items: ['鸡腿肉', '鸡胸肉', '鸡翅', '猪肉', '五花肉', '排骨', '牛肉', '羊肉', '培根', '火腿'],
  },
  { name: '海鲜', items: ['虾', '虾仁', '三文鱼', '鲈鱼', '鳕鱼', '鱿鱼', '扇贝', '蛤蜊', '螃蟹'] },
  { name: '蛋奶', items: ['鸡蛋', '鸭蛋', '鹌鹑蛋', '牛奶', '原味酸奶', '奶酪', '黄油', '淡奶油'] },
  {
    name: '水果',
    items: ['苹果', '香蕉', '橙子', '柠檬', '草莓', '蓝莓', '牛油果', '葡萄', '芒果', '梨'],
  },
  {
    name: '米面杂粮',
    items: ['大米', '米饭', '小米', '糙米', '燕麦', '面条', '米粉', '面粉', '玉米', '藜麦'],
  },
  {
    name: '粮油调味',
    items: [
      '食用油',
      '橄榄油',
      '芝麻油',
      '盐',
      '海盐',
      '白糖',
      '生抽',
      '老抽',
      '醋',
      '蚝油',
      '料酒',
      '蜂蜜',
    ],
  },
  {
    name: '坚果豆类',
    items: ['花生', '核桃', '腰果', '杏仁', '芝麻', '黄豆', '绿豆', '红豆', '鹰嘴豆', '豆腐'],
  },
  {
    name: '烘焙',
    items: [
      '全麦吐司',
      '高筋面粉',
      '低筋面粉',
      '酵母',
      '泡打粉',
      '可可粉',
      '巧克力',
      '糖粉',
      '奶油奶酪',
    ],
  },
  {
    name: '调料',
    items: [
      '小葱',
      '大蒜',
      '生姜',
      '香菜',
      '黑胡椒',
      '白胡椒',
      '干辣椒',
      '花椒',
      '八角',
      '孜然',
      '桂皮',
    ],
  },
  { name: '饮品', items: ['水', '矿泉水', '茶叶', '咖啡豆', '豆浆', '橙汁', '椰子水', '苏打水'] },
];

const aliases = new Map([
  ['西红柿', '番茄'],
  ['圣女果', '小番茄'],
  ['马铃薯', '土豆'],
  ['食盐', '盐'],
  ['蒜', '大蒜'],
  ['姜', '生姜'],
]);
const catalog = new Map(
  INGREDIENT_GROUPS.flatMap(({ name, items }) => items.map((item) => [item, name])),
);

export function ingredientName(value) {
  const name = value.normalize('NFKC').trim().replace(/\s+/g, ' ');
  return aliases.get(name) || name;
}

export const ingredientKey = (value) => ingredientName(value).toLowerCase();
export const ingredientCategory = (name) => catalog.get(ingredientKey(name));

export function matchesIngredient(name, query) {
  const key = ingredientKey(query);
  return (
    ingredientKey(name).includes(key) ||
    [...aliases].some(([alias, canonical]) => canonical === name && alias.includes(key))
  );
}

export const emptyIngredients = () => ({ pantry: [], shopping: [] });

export function setPantry(pantry, name, category, present) {
  const key = ingredientKey(name);
  if (!present) return pantry.filter((item) => ingredientKey(item.name) !== key);
  return pantry.some((item) => ingredientKey(item.name) === key)
    ? pantry
    : [...pantry, { name, category: ingredientCategory(name) || category }];
}

export function addToShopping(shopping, name) {
  const existing = shopping.find((item) => ingredientKey(item.name) === ingredientKey(name));
  if (existing) existing.checked = false;
  else shopping.push({ name, checked: false });
}

export function uniqueIngredients(values) {
  const names = new Map();
  for (const value of values) {
    const name = ingredientName(value);
    const key = name.toLowerCase();
    if (key && !names.has(key)) names.set(key, name);
  }
  return names;
}

export function importIngredients(state, date, meal, selected) {
  const dishes = meal === 'all' ? dayItems(state, date) : state.plans[date]?.[meal]?.items || [];
  const { pantry, shopping } = state.ingredients;
  const owned = new Set(pantry.map((item) => ingredientKey(item.name)));
  const listed = new Set(shopping.map((item) => ingredientKey(item.name)));
  const selectedKeys = selected && new Set(selected.map(ingredientKey));
  const result = { added: 0, owned: 0, listed: 0, dishes: dishes.length };
  for (const [key, name] of uniqueIngredients(dishes.flatMap((dish) => dish.ingredients))) {
    if (selectedKeys && !selectedKeys.has(key)) continue;
    if (owned.has(key)) result.owned++;
    else if (listed.has(key)) result.listed++;
    else {
      shopping.push({ name, checked: false });
      result.added++;
    }
  }
  return result;
}
