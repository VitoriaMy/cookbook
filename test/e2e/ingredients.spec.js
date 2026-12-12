import { test, expect } from '@playwright/test';
import { initialState, SEED_DISHES, STORAGE_KEY, todayKey } from '../../src/domain/planner.js';

test('按餐次选择配料，清空待买项并保留已买项', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 650 });
  const state = initialState();
  state.plans[todayKey()] = {
    breakfast: {
      items: [
        { ...SEED_DISHES[0], qty: 1 },
        { ...SEED_DISHES[5], qty: 1 },
      ],
    },
    dinner: { items: [{ ...SEED_DISHES[1], qty: 1 }] },
  };
  await page.addInitScript(
    ({ key, state }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(state));
    },
    { key: STORAGE_KEY, state },
  );
  await page.goto('./');
  await page.getByRole('link', { name: '食材', exact: true }).click();
  await expect(page.getByRole('navigation', { name: '食材分类' }).getByRole('button')).toHaveCount(
    11,
  );
  await page.getByRole('button', { name: '蛋奶', exact: true }).click();
  await page.getByRole('button', { name: '鸡蛋', exact: true }).click();
  await expect(page.getByRole('button', { name: '鸡蛋', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: '鸡蛋', exact: true }).locator('svg')).toHaveCount(
    0,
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
  await page.getByRole('link', { name: '菜谱', exact: true }).click();
  await page.getByRole('button', { name: '晚餐', exact: true }).click();
  await page.getByRole('button', { name: '用这份菜谱生成买菜清单' }).click();
  await expect(page.getByRole('heading', { name: '买菜清单' })).toBeVisible();
  const view = page.getByRole('navigation', { name: '买菜清单视图' });
  const showList = view.getByRole('button', { name: '清单明细' });
  const showImport = view.getByRole('button', { name: '从菜谱导入' });
  await expect(showImport).toHaveAttribute('aria-pressed', 'true');
  const preview = page.getByRole('region', { name: '从菜谱导入' });
  const breakfast = preview.getByRole('article', { name: '香煎鸡腿饭' });
  const soup = preview.getByRole('article', { name: '奶油南瓜汤' });
  const dinner = preview.getByRole('article', { name: '番茄鸡蛋面' });
  const dinnerScope = preview.getByRole('button', { name: '晚餐', exact: true });
  const addPicked = preview.getByRole('button', { name: /^加入待买/ });
  const selectAll = preview.getByRole('button', { name: '选择全部', exact: true });
  await expect(dinnerScope).toHaveAttribute('aria-pressed', 'true');
  await expect(breakfast).toHaveCount(0);
  await preview.getByRole('button', { name: '全天', exact: true }).click();
  await expect(breakfast).toBeVisible();
  await expect(dinner).toBeVisible();
  const chicken = breakfast.getByRole('button', { name: '鸡腿肉', exact: true });
  const pumpkin = soup.getByRole('button', { name: '南瓜', exact: true });
  const noodles = dinner.getByRole('button', { name: '面条', exact: true });
  await expect(addPicked).toBeDisabled();
  await breakfast.getByRole('button', { name: '选择香煎鸡腿饭食材', exact: true }).click();
  await expect(chicken).toHaveAttribute('aria-pressed', 'true');
  await expect(pumpkin).toHaveAttribute('aria-pressed', 'false');
  await breakfast.getByRole('button', { name: '取消选择香煎鸡腿饭食材', exact: true }).click();
  await expect(chicken).toHaveAttribute('aria-pressed', 'false');
  await preview.getByRole('button', { name: '选择早餐食材', exact: true }).click();
  await expect(chicken).toHaveAttribute('aria-pressed', 'true');
  await expect(pumpkin).toHaveAttribute('aria-pressed', 'true');
  await expect(noodles).toHaveAttribute('aria-pressed', 'false');
  await expect(dinner.getByRole('button', { name: '盐', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await preview.getByRole('button', { name: '取消选择早餐食材', exact: true }).click();
  await expect(addPicked).toBeDisabled();
  await selectAll.click();
  await expect(addPicked).toContainText('（13）');
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await preview.getByRole('button', { name: '取消全选', exact: true }).click();
  await expect(addPicked).toBeDisabled();
  await dinnerScope.click();
  await expect(breakfast).toHaveCount(0);
  await expect(dinner.getByRole('button', { name: '鸡蛋 家里已有' })).toBeDisabled();
  await noodles.click();
  await showList.click();
  await expect(preview).toBeHidden();
  await page.getByLabel('手动添加待买食材').fill('鲜牛奶');
  await page.getByRole('button', { name: '添加', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: '鲜牛奶' })).toBeVisible();
  await showImport.click();
  await expect(noodles).toHaveAttribute('aria-pressed', 'true');
  await expect(noodles.locator('svg')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/shopping-phone.png' });
  await page.setViewportSize({ width: 320, height: 480 });
  await noodles.scrollIntoViewIfNeeded();
  await expect(noodles).toBeInViewport({ ratio: 1 });
  await expect(addPicked).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 568, height: 320 });
  const list = page.getByRole('region', { name: '买菜清单明细' });
  expect((await list.boundingBox()).y).toBeGreaterThan((await preview.boundingBox()).y);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect
    .poll(async () => (await list.boundingBox()).x)
    .toBeGreaterThan((await preview.boundingBox()).x + (await preview.boundingBox()).width);
  await expect(noodles).toHaveAttribute('aria-pressed', 'true');
  await addPicked.click();
  await expect(page.getByRole('status')).toContainText('已添加 1 种食材');
  await page.setViewportSize({ width: 320, height: 650 });
  await showList.click();
  await expect(page.getByRole('checkbox', { name: '面条' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: '盐' })).toHaveCount(0);
  await showImport.click();
  await expect(dinner.getByRole('button', { name: '面条 已在清单' })).toBeDisabled();
  await selectAll.click();
  await expect(addPicked).toContainText('（3）');
  await addPicked.click();
  await expect(page.getByRole('status')).toContainText('已添加 3 种食材');
  await expect(selectAll).toBeDisabled();
  await expect(addPicked).toBeDisabled();
  await showList.click();
  await expect(page.getByRole('checkbox')).toHaveCount(5);
  await expect(page.getByRole('checkbox', { name: '鸡蛋' })).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: '番茄' })).toHaveCount(0);
  await page.getByRole('checkbox', { name: '面条' }).click();
  await expect(
    page.getByRole('region', { name: '已买食材' }).getByRole('checkbox', { name: '面条' }),
  ).toBeChecked();
  await page.reload();
  await showList.click();
  await expect(page.getByRole('checkbox', { name: '鲜牛奶' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: '面条' })).toBeChecked();
  await page.getByRole('button', { name: '移除鲜牛奶' }).click();
  await expect(page.getByRole('checkbox', { name: '鲜牛奶' })).toHaveCount(0);
  const pending = page.getByRole('region', { name: '待买食材' });
  const clear = list.getByRole('button', { name: '全部删除' });
  await clear.click();
  const dialog = page.getByRole('dialog', { name: '删除全部待买食材？' });
  await dialog.getByRole('button', { name: '取消', exact: true }).click();
  await expect(pending.getByRole('checkbox')).toHaveCount(3);
  await clear.click();
  await dialog.getByRole('button', { name: '确认', exact: true }).click();
  await expect(pending).toHaveCount(0);
  await page.reload();
  await showList.click();
  await expect(page.getByRole('checkbox', { name: '面条' })).toBeChecked();
  await expect(page.getByRole('checkbox')).toHaveCount(1);
  await page.goto('./#/ingredients?section=shopping');
  await expect(showList).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('手动添加待买食材')).toBeInViewport();
  await expect(preview).toBeHidden();
  await page.screenshot({ path: 'test-results/shopping-list-phone.png' });
  await page.getByLabel('手动添加待买食材').fill('食盐');
  await page.getByRole('button', { name: '添加', exact: true }).click();
  await expect(pending.getByRole('checkbox', { name: '盐', exact: true })).toBeVisible();
  const ingredientModes = page.getByRole('navigation', { name: '食材功能' });
  const shoppingMode = ingredientModes.getByRole('button', { name: /^买菜清单/ });
  await expect(shoppingMode).toContainText('1');
  await ingredientModes.getByRole('button', { name: '现有食材' }).click();
  await page.getByRole('button', { name: '粮油调味', exact: true }).click();
  const salt = page.getByRole('button', { name: '盐', exact: true });
  await salt.click();
  await expect(salt).toHaveAttribute('aria-pressed', 'true');
  await expect(shoppingMode).toHaveText('买菜清单');
  await shoppingMode.click();
  await expect(pending.getByRole('checkbox', { name: '盐', exact: true })).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: '面条' })).toBeChecked();
  await page.setViewportSize({ width: 834, height: 1112 });
  await page.getByRole('button', { name: '现有食材' }).click();
  await page.getByRole('button', { name: '只看已有' }).click();
  for (const name of ['紫苏', '鸡蛋', '番茄']) {
    await expect(page.getByRole('button', { name, exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  }
  const pantryBox = await page.getByRole('region', { name: '选择现有食材' }).boundingBox();
  const formBox = await page.getByLabel('食材名称', { exact: true }).boundingBox();
  expect(formBox.x).toBeGreaterThan(pantryBox.x + pantryBox.width);
  await expect(page.getByLabel('食材名称', { exact: true })).toBeInViewport();
  await page.screenshot({ path: 'test-results/pantry-tablet.png' });
});
