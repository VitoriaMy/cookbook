import { describe, expect, it } from 'vitest';
import {
  initialState,
  setQuantity,
  saveMeal,
  mealItems,
  dayItems,
  total,
  count,
  parsePrice,
  monthSummary,
  calendarDays,
  todayKey,
  decodeState,
  validDate,
} from '../src/domain/planner';

describe('餐袋和菜谱业务规则', () => {
  it('日期和早午晚三餐互相隔离，草稿不计入已保存菜谱', () => {
    const state = initialState();
    setQuantity(state, '2026-12-10', 'breakfast', state.dishes[0], 1);
    setQuantity(state, '2026-12-10', 'lunch', state.dishes[1], 1);
    setQuantity(state, '2026-12-11', 'breakfast', state.dishes[2], 1);
    expect(mealItems(state, '2026-12-10', 'breakfast')[0].id).toBe('d1');
    expect(mealItems(state, '2026-12-10', 'lunch')[0].id).toBe('d2');
    expect(mealItems(state, '2026-12-10', 'dinner')).toEqual([]);
    expect(dayItems(state, '2026-12-10')).toEqual([]);
    saveMeal(state, '2026-12-10', 'breakfast');
    expect(monthSummary(state, '2026-12')).toEqual({ days: 1, meals: 1, total: 2800 });
  });
  it('必须先选有效餐次，份数不能变成负数或超过99', () => {
    const state = initialState();
    const dish = state.dishes[0];
    expect(() => setQuantity(state, '2026-12-10', null, dish, 1)).toThrow('请先选择');
    setQuantity(state, '2026-12-10', 'lunch', dish, -1);
    expect(mealItems(state, '2026-12-10', 'lunch')).toEqual([]);
    for (let i = 0; i < 99; i++) setQuantity(state, '2026-12-10', 'lunch', dish, 1);
    expect(() => setQuantity(state, '2026-12-10', 'lunch', dish, 1)).toThrow('99');
  });
  it('保存快照，不随菜单价格、配料修改和菜品删除而变化', () => {
    const state = initialState();
    setQuantity(state, '2026-12-10', 'lunch', state.dishes[0], 1);
    saveMeal(state, '2026-12-10', 'lunch');
    state.dishes[0].price = 1;
    state.dishes[0].ingredients[0] = '已变更';
    state.dishes.splice(0, 1);
    const [item] = dayItems(state, '2026-12-10');
    expect(item.price).toBe(2800);
    expect(item.ingredients[0]).toBe('鸡腿肉');
  });
  it('调整已保存餐次时保留原有菜品，减到0并保存则移除这餐', () => {
    const state = initialState();
    setQuantity(state, '2026-12-10', 'dinner', state.dishes[0], 1);
    saveMeal(state, '2026-12-10', 'dinner');
    setQuantity(state, '2026-12-10', 'dinner', state.dishes[1], 1);
    expect(count(mealItems(state, '2026-12-10', 'dinner'))).toBe(2);
    saveMeal(state, '2026-12-10', 'dinner');
    expect(total(dayItems(state, '2026-12-10'))).toBe(4600);
    setQuantity(state, '2026-12-10', 'dinner', state.dishes[0], -1);
    setQuantity(state, '2026-12-10', 'dinner', state.dishes[1], -1);
    saveMeal(state, '2026-12-10', 'dinner');
    expect(state.plans).toEqual({});
    expect(state.drafts).toEqual({});
  });
  it('金额按分计算，拒绝负值及不正确的小数格式', () => {
    expect(parsePrice('0')).toBe(0);
    expect(parsePrice('12.30')).toBe(1230);
    expect(parsePrice('0.1')).toBe(10);
    for (const value of ['-1', '1.111', '1e3', 'NaN', '', '100000'])
      expect(() => parsePrice(value)).toThrow();
    expect(
      total([
        { price: parsePrice('0.1'), qty: 3 },
        { price: parsePrice('0.2'), qty: 1 },
      ]),
    ).toBe(50);
  });
  it('月历正确覆盖闰年、跨年日期，并拒绝无效日期', () => {
    expect(calendarDays('2024-02').filter(Boolean)).toHaveLength(29);
    expect(calendarDays('2026-12').filter(Boolean).at(-1)).toBe('2026-12-31');
    expect(validDate('2026-02-30')).toBe(false);
    expect(validDate('2024-02-29')).toBe(true);
    expect(todayKey(new Date('2026-12-10T16:01:00Z'))).toBe('2026-12-11');
  });
  it('数据能完整序列化恢复，损坏数据不会静默覆盖', () => {
    const state = initialState();
    setQuantity(state, '2026-12-10', 'breakfast', state.dishes[0], 1);
    expect(decodeState(JSON.stringify(state))).toEqual(state);
    expect(() => decodeState('{broken')).toThrow();
    expect(() => decodeState(JSON.stringify({ ...state, plans: { '2026-02-30': {} } }))).toThrow();
  });
});
