import { test, expect } from '@playwright/test';
import { initialState, SEED_DISHES, STORAGE_KEY, todayKey } from '../../src/domain/planner.js';

test('从已有食材筛掉配料，按餐次导入买菜清单并刷新恢复', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 650 });
  const state = initialState();
  state.plans[todayKey()] = {
    breakfast: { items: [{ ...SEED_DISHES[0], qty: 1 }] },
    dinner: { items: [{ ...SEED_DISHES[1], qty: 1 }] },
  };
  await page.addInitScript(
    ({ key, state }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(state));
    },
    { key: STORAGE_KEY, state },
  );
  await page.goto('./');
  await page.getByRole('tab', { name: '食材', exact: true }).click();
  await expect(page.getByRole('navigation', { name: '食材分类' }).getByRole('button')).toHaveCount(
    11,
  );
  await page.getByRole('button', { name: '蛋奶', exact: true }).click();
  await page.getByRole('button', { name: '鸡蛋', exact: true }).click();
  await expect(page.getByRole('button', { name: '鸡蛋', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('searchbox').fill('西红柿');
  await page.getByRole('button', { name: '番茄', exact: true }).click();
  await expect(page.getByRole('button', { name: '番茄', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByLabel('食材名称').fill('紫苏');
  await page.getByLabel('分类', { exact: true }).selectOption('调料');
  await page.getByRole('button', { name: '添加到现有食材' }).click();
  await expect(
    page.getByRole('region', { name: '调料', exact: true }).getByRole('button', { name: '紫苏' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('tab', { name: '菜谱', exact: true }).click();
  await page.getByRole('button', { name: '晚餐', exact: true }).click();
  await page.getByRole('button', { name: '用这份菜谱生成买菜清单' }).click();
  await expect(page.getByRole('heading', { name: '买菜清单' })).toBeVisible();
  await expect(page.getByRole('button', { name: '晚餐', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByLabel('手动添加待买食材').fill('鲜牛奶');
  await page.getByRole('button', { name: '添加', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: '鲜牛奶' })).toBeVisible();
  await page.getByRole('button', { name: '一键导入' }).click();
  await expect(page.getByRole('status')).toContainText('已添加 4 种食材，跳过已有 2 种');
  await expect(page.getByRole('checkbox')).toHaveCount(5);
  await expect(page.getByRole('checkbox', { name: '鸡蛋' })).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: '番茄' })).toHaveCount(0);
  await page.getByRole('button', { name: '一键导入' }).click();
  await expect(page.getByRole('status')).toContainText('跳过清单重复 4 种');
  await page.getByRole('checkbox', { name: '面条' }).click();
  await expect(
    page.getByRole('region', { name: '已买食材' }).getByRole('checkbox', { name: '面条' }),
  ).toBeChecked();
  await page.reload();
  await expect(page.getByRole('checkbox', { name: '鲜牛奶' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: '面条' })).toBeChecked();
  await page.getByRole('button', { name: '移除鲜牛奶' }).click();
  await expect(page.getByRole('checkbox', { name: '鲜牛奶' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/shopping-phone.png' });
  await page.setViewportSize({ width: 834, height: 1112 });
  await page.getByRole('button', { name: '现有食材' }).click();
  await page.getByRole('button', { name: '只看已有' }).click();
  for (const name of ['紫苏', '鸡蛋', '番茄']) {
    await expect(page.getByRole('button', { name, exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  }
  await page.screenshot({ path: 'test-results/pantry-tablet.png' });
});
