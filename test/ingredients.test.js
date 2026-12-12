import { beforeEach, expect, test } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { ingredientsApi } from '../src/api/ingredients';
import { initialState, SEED_DISHES, STORAGE_KEY } from '../src/domain/planner';
import { useIngredientsStore } from '../src/stores/ingredients';
import { useAccountStore } from '../src/stores/account';
import { DEMO_ACCOUNT } from '../src/domain/account';

beforeEach(async () => {
  setActivePinia(createPinia());
  await useAccountStore().logIn(DEMO_ACCOUNT);
});

test('旧菜谱数据可导入指定餐次，排除已有食材、同名配料和草稿', async () => {
  const date = '2026-12-11';
  const state = initialState();
  state.plans[date] = {
    breakfast: { items: [{ ...SEED_DISHES[0], qty: 1 }] },
    dinner: {
      items: [
        { ...SEED_DISHES[1], qty: 2, ingredients: ['西红柿', '鸡蛋', ' 鸡蛋 ', '面条', '食盐'] },
      ],
    },
  };
  state.drafts[date] = { lunch: [{ ...SEED_DISHES[3], qty: 1 }] };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  const store = useIngredientsStore();
  await store.load();
  expect(store.pantry).toEqual([]);
  await store.change('setPantry', '番茄', '蔬菜', true);
  await store.change('setPantry', '西红柿', '蔬菜', true);
  await store.change('add', '面条');
  expect(await store.change('import', date, 'lunch')).toEqual({
    added: 0,
    owned: 0,
    listed: 0,
    dishes: 0,
  });
  expect(await store.change('import', date, 'dinner')).toEqual({
    added: 2,
    owned: 1,
    listed: 1,
    dishes: 1,
  });
  expect(store.shopping.map(({ name }) => name)).toEqual(['面条', '鸡蛋', '盐']);
  expect(await store.change('import', date, 'all')).toEqual({
    added: 5,
    owned: 1,
    listed: 3,
    dishes: 2,
  });
  expect((await store.change('import', date, 'all')).added).toBe(0);
  await store.change('check', '盐', true);
  setActivePinia(createPinia());
  const reloaded = useIngredientsStore();
  await reloaded.load();
  expect(reloaded.pantry).toEqual([{ name: '番茄', category: '蔬菜' }]);
  expect(reloaded.shopping.find(({ name }) => name === '盐').checked).toBe(true);
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)).plans).toEqual(state.plans);
});

test('验证导入范围与自定义食材，手动添加已买食材会重新标为待买', async () => {
  await expect(ingredientsApi.import('2026-02-30', 'all')).rejects.toThrow('日期');
  await expect(ingredientsApi.setPantry('香椿芽', '不存在的分类', true)).rejects.toThrow('分类');
  await expect(ingredientsApi.add(' ')).rejects.toThrow('食材名称');
  await ingredientsApi.setPantry('香椿芽', '蔬菜', true);
  await ingredientsApi.add('苹果');
  await ingredientsApi.check('苹果', true);
  const data = await ingredientsApi.add(' 苹果 ');
  expect(data.shopping).toEqual([{ name: '苹果', checked: false }]);
  expect((await ingredientsApi.remove('苹果')).shopping).toEqual([]);
  expect((await ingredientsApi.setPantry('香椿芽', '蔬菜', false)).pantry).toEqual([]);
});

test('加入现有食材时同步移除同名待买项，保留已买和其他食材', async () => {
  const state = initialState();
  state.ingredients = {
    pantry: [],
    shopping: [
      { name: '西红柿', checked: false },
      { name: '鸡蛋', checked: true },
      { name: '面条', checked: false },
    ],
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  const store = useIngredientsStore();

  await store.change('setPantry', '番茄', '蔬菜', true);
  await store.change('setPantry', '鸡蛋', '蛋奶', true);
  expect(store.pantry).toEqual([
    { name: '番茄', category: '蔬菜' },
    { name: '鸡蛋', category: '蛋奶' },
  ]);
  expect(store.shopping).toEqual([
    { name: '鸡蛋', checked: true },
    { name: '面条', checked: false },
  ]);
  await store.change('setPantry', '番茄', '蔬菜', false);
  expect((await ingredientsApi.list()).shopping).toEqual(store.shopping);
});

test('只导入当前餐次选中的缺少配料，清空待买时保留已买和现有食材', async () => {
  const date = '2026-12-11';
  const state = initialState();
  state.plans[date] = {
    breakfast: { items: [{ ...SEED_DISHES[0], qty: 1 }] },
    dinner: { items: [{ ...SEED_DISHES[1], qty: 1 }] },
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  await ingredientsApi.setPantry('鸡蛋', '蛋奶', true);
  await ingredientsApi.add('鲜牛奶');
  await ingredientsApi.check('鲜牛奶', true);
  await expect(ingredientsApi.import(date, 'dinner', '面条')).rejects.toThrow('配料选择');
  expect((await ingredientsApi.import(date, 'dinner', [])).importResult.added).toBe(0);
  const imported = await ingredientsApi.import(date, 'dinner', [' 面条 ', '蜂蜜', '鸡蛋']);
  expect(imported.importResult).toEqual({ added: 1, owned: 1, listed: 0, dishes: 1 });
  expect(imported.shopping).toEqual([
    { name: '鲜牛奶', checked: true },
    { name: '面条', checked: false },
  ]);
  await ingredientsApi.clearPending();
  expect(await ingredientsApi.list()).toEqual({
    pantry: [{ name: '鸡蛋', category: '蛋奶' }],
    shopping: [{ name: '鲜牛奶', checked: true }],
  });
});
