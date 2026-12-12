import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { http, HttpResponse } from 'msw';
import { server } from './setup';
import { useMenuStore } from '../src/stores/menu';
import { usePlannerStore } from '../src/stores/planner';
import { useAccountStore } from '../src/stores/account';
import { DEMO_ACCOUNT } from '../src/domain/account';
import { displayDishRecipe } from '../src/domain/dishRecipe';
import { menuApi } from '../src/api/menu';
import { plannerApi } from '../src/api/planner';
import { STORAGE_KEY } from '../src/domain/planner';

beforeEach(async () => {
  setActivePinia(createPinia());
  await useAccountStore().logIn(DEMO_ACCOUNT);
});
describe('Mock HTTP API 与模块化 Pinia 集成', () => {
  it('手动新增菜品 → 三餐点菜 → 保存 → 月度汇总 → 刷新恢复', async () => {
    const menu = useMenuStore();
    const planner = usePlannerStore();
    await Promise.all([menu.load(), planner.load()]);
    const dish = await menu.save({
      name: '番茄炒蛋',
      category: '我的拿手菜',
      price: 1250,
      ingredients: ['番茄', '鸡蛋', '盐'],
      image: '',
      description: '',
    });
    expect(menu.categories).toContain('我的拿手菜');
    await planner.adjust('2026-12-10', 'breakfast', dish.id, 1);
    await planner.adjust('2026-12-10', 'lunch', dish.id, 1);
    await planner.adjust('2026-12-10', 'lunch', dish.id, 1);
    await planner.save('2026-12-10', 'breakfast');
    await planner.save('2026-12-10', 'lunch');
    await planner.adjust('2026-12-10', 'dinner', 'd2', 1);
    await planner.save('2026-12-10', 'dinner');
    expect(planner.monthSummary('2026-12')).toEqual({ days: 1, meals: 3, total: 5550 });
    setActivePinia(createPinia());
    const reloaded = usePlannerStore();
    await reloaded.load();
    expect(reloaded.savedItems('2026-12-10', 'lunch')[0].qty).toBe(2);
    expect(reloaded.monthSummary('2026-12').total).toBe(5550);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)).dishes[0].name).toBe('番茄炒蛋');
  });
  it('编辑和删除菜单不会改变历史菜谱的价格与配料', async () => {
    const menu = useMenuStore();
    const planner = usePlannerStore();
    await menu.load();
    const dish = { ...menu.dishes[0] };
    await planner.adjust('2026-12-10', 'lunch', dish.id, 1);
    await planner.save('2026-12-10', 'lunch');
    await menu.save({ ...dish, price: 9900, ingredients: ['新配料'] }, dish.id);
    await menu.remove(dish.id);
    await planner.load();
    expect(planner.savedItems('2026-12-10', 'lunch')[0].price).toBe(2800);
    expect(planner.savedItems('2026-12-10', 'lunch')[0].ingredients[0]).toBe('鸡腿肉');
  });
  it('菜品菜谱保留段落与配料数据，允许替换或清空', async () => {
    const { dishes } = await menuApi.snapshot();
    const dish = dishes[0];
    const recipe = { format: 'structured', ingredients: '鸡腿肉 200 克', method: '腌制。\n煎熟。' };
    await expect(menuApi.update(dish.id, { ...dish, recipe })).resolves.toMatchObject({
      recipe,
      ingredients: dish.ingredients,
    });
    await expect(menuApi.update(dish.id, { ...dish, price: 3000 })).resolves.toMatchObject({
      recipe,
    });
    await expect(
      menuApi.update(dish.id, { ...dish, recipe: { format: 'text', text: '长'.repeat(12001) } }),
    ).rejects.toMatchObject({ status: 400 });
    const pasted = { format: 'text', text: '用料：鸡腿肉\n\n做法：煎熟。' };
    await menuApi.update(dish.id, { ...dish, recipe: pasted });
    await expect(menuApi.snapshot()).resolves.toMatchObject({
      dishes: [{ id: dish.id, recipe: pasted }, ...dishes.slice(1)],
    });
    await expect(menuApi.update(dish.id, { ...dish, recipe: null })).resolves.toMatchObject({
      recipe: null,
    });
  });
  it('粘贴的菜谱只有两段标题明确时才分区显示', () => {
    const text = '家常鸡腿\n\n## 所需食材\n鸡腿肉 200 克\n**做法：**先腌制。\n\n再煎熟。';
    expect(displayDishRecipe({ format: 'text', text })).toEqual([
      { title: '', text: '家常鸡腿' },
      { title: '用料', text: '鸡腿肉 200 克' },
      { title: '做法', text: '先腌制。\n\n再煎熟。' },
    ]);
    const freeform = '鸡腿切片，准备好所有用料。\n\n用中火煎熟。';
    expect(displayDishRecipe({ format: 'text', text: freeform })).toEqual([
      { title: '', text: freeform },
    ]);
  });
  it('分类操作保留排序和旧菜单数据，删除分类会保留菜品和已保存菜谱', async () => {
    const menu = useMenuStore();
    const planner = usePlannerStore();
    await menu.load();
    await planner.adjust('2026-12-10', 'lunch', 'd1', 1);
    await planner.save('2026-12-10', 'lunch');
    await menu.changeCategory({ type: 'add', name: '下午茶' });
    await menu.changeCategory({ type: 'move', name: '家常荤菜', offset: -1 });
    await menu.changeCategory({ type: 'rename', name: '主食饭面', target: '米饭面点' });
    expect(menu.categories.slice(0, 2)).toEqual(['家常荤菜', '米饭面点']);
    expect(menu.dishes.find(({ id }) => id === 'd1').category).toBe('米饭面点');
    await expect(
      menu.changeCategory({ type: 'rename', name: '米饭面点', target: '下午茶' }),
    ).rejects.toThrow('分类名称已存在');
    await menu.changeCategory({ type: 'remove', name: '米饭面点' });
    await menu.changeCategory({ type: 'remove', name: '早餐小食' });
    setActivePinia(createPinia());
    const reloaded = useMenuStore();
    await reloaded.load();
    expect(reloaded.categories[0]).toBe('家常荤菜');
    expect(reloaded.categories).toContain('下午茶');
    expect(reloaded.categories).not.toContain('主食饭面');
    expect(reloaded.categories).not.toContain('米饭面点');
    expect(reloaded.categories).not.toContain('早餐小食');
    expect(reloaded.dishes.filter(({ category }) => category === '未分类')).toHaveLength(4);
    expect(reloaded.dishes).toHaveLength(8);
    await reloaded.changeCategory({ type: 'remove', name: '未分类', target: '下午茶' });
    expect(reloaded.categories).not.toContain('未分类');
    expect(reloaded.dishes.filter(({ category }) => category === '下午茶')).toHaveLength(4);
    const history = await plannerApi.list();
    expect(history.plans['2026-12-10'].lunch.items[0].category).toBe('主食饭面');
  });
  it('草稿刷新后保留，清空需保存才更新菜谱，其他餐次不变', async () => {
    const planner = usePlannerStore();
    await planner.adjust('2026-12-10', 'lunch', 'd1', 1);
    await planner.save('2026-12-10', 'lunch');
    await planner.adjust('2026-12-10', 'dinner', 'd2', 1);
    await planner.save('2026-12-10', 'dinner');
    await planner.clear('2026-12-10', 'lunch');
    await planner.load();
    expect(planner.items('2026-12-10', 'lunch')).toEqual([]);
    expect(planner.savedItems('2026-12-10', 'lunch')).toHaveLength(1);
    await planner.save('2026-12-10', 'lunch');
    expect(planner.savedItems('2026-12-10', 'lunch')).toEqual([]);
    expect(planner.savedItems('2026-12-10', 'dinner')).toHaveLength(1);
  });
  it('API失败时保留原有状态、恢复loading并可重试', async () => {
    const planner = usePlannerStore();
    await planner.adjust('2026-12-10', 'lunch', 'd1', 1);
    server.use(
      http.put('*/api/planner/:date/:meal', () =>
        HttpResponse.json({ message: '暂时不能保存' }, { status: 503 }),
      ),
    );
    await expect(planner.save('2026-12-10', 'lunch')).rejects.toThrow('暂时不能保存');
    expect(planner.busy).toBe(false);
    expect(planner.items('2026-12-10', 'lunch')).toHaveLength(1);
    expect(planner.savedItems('2026-12-10', 'lunch')).toEqual([]);
    server.resetHandlers();
    await planner.save('2026-12-10', 'lunch');
    expect(planner.savedItems('2026-12-10', 'lunch')).toHaveLength(1);
  });
  it('API校验无效输入，移除单道菜后日/月统计同步更新', async () => {
    await expect(menuApi.create({ name: '', price: -1 })).rejects.toThrow();
    await expect(plannerApi.adjust('2026-02-30', 'lunch', 'd1', 1)).rejects.toThrow('日期');
    const planner = usePlannerStore();
    await planner.adjust('2026-12-10', 'lunch', 'd1', 1);
    await planner.save('2026-12-10', 'lunch');
    await planner.removeItem('2026-12-10', 'lunch', 'd1');
    expect(planner.monthSummary('2026-12')).toEqual({ days: 0, meals: 0, total: 0 });
  });
  it('本地存储写入失败时不会返回虚假的成功结果', async () => {
    const menu = useMenuStore();
    await menu.load();
    const before = menu.dishes.length;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('QuotaExceededError');
    });
    await expect(
      menu.save({
        name: '测试菜',
        category: '家常菜',
        price: 1200,
        ingredients: ['鸡蛋'],
        image: '',
      }),
    ).rejects.toThrow('存储空间');
    expect(menu.dishes).toHaveLength(before);
    expect(menu.saving).toBe(false);
  });
});
