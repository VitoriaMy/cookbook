import { test, expect } from '@playwright/test';
import { initialState, todayKey, STORAGE_KEY, MEALS } from '../../src/domain/planner.js';

async function seedLongContent(page) {
  const state = initialState();
  const dish = {
    ...state.dishes[0],
    id: 'long-dish',
    name: '香煎鸡腿西兰花番茄滑蛋双拼饭加料家庭分享套餐',
    category: '我的拿手家常营养搭配套餐',
    price: 9999999,
    ingredients: ['超长配料名称用于检查完整展示不应被截断'.repeat(3), '鸡蛋', '番茄'],
  };
  state.dishes.unshift(dish);
  const items = [dish, ...state.dishes.slice(1, 5)].map((item) => ({ ...item, qty: 99 }));
  state.plans[todayKey()] = Object.fromEntries(
    MEALS.map((meal) => [meal.id, { items, updatedAt: new Date().toISOString() }]),
  );
  await page.addInitScript(({ key, data }) => localStorage.setItem(key, JSON.stringify(data)), {
    key: STORAGE_KEY,
    data: state,
  });
}

async function expectFitsWidth(locator) {
  const sizes = await locator.evaluateAll((elements) =>
    elements.map((element) => ({
      text: element.textContent.trim().slice(0, 35),
      overflow: element.scrollWidth - element.clientWidth,
    })),
  );
  expect(sizes.filter((size) => size.overflow > 1)).toEqual([]);
}

test('手机横竖屏切换后餐袋保留，短横屏仍可点到最后一道菜', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('./');
  await expect(page.getByRole('heading', { name: '好味菜单' })).toBeVisible();
  const lunch = page.locator('.meal-tabs').getByRole('button', { name: /午餐/ });
  await lunch.click();
  await page.setViewportSize({ width: 568, height: 320 });
  const nav = page.getByRole('tablist', { name: '主导航' });
  await expect(nav.getByRole('tab', { name: '点菜' })).toHaveCSS('flex-direction', 'row');
  await expect(nav).toBeInViewport({ ratio: 1 });
  const date = await page.locator('.order-selection').boundingBox();
  const toolbar = await page.locator('.menu-toolbar').boundingBox();
  expect(toolbar.x).toBeGreaterThanOrEqual(date.x + date.width);
  await expect(page.locator('.menu-dish').first()).toBeInViewport();
  await page.getByRole('button', { name: '选择菜谱日期' }).click();
  const calendar = page.locator('.van-calendar__popup');
  await expect(calendar).toBeInViewport({ ratio: 1 });
  await calendar.locator('.van-popup__close-icon').click();
  const lastDish = page.getByRole('button', { name: '添加家常白米饭一份' });
  await lastDish.scrollIntoViewIfNeeded();
  await expect(lastDish).toBeInViewport({ ratio: 1 });
  await lastDish.click();
  await expect(page.locator('.pocket-summary')).toContainText('1份');
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(nav).toBeInViewport({ ratio: 1 });
  await page.locator('.order-scroll').evaluate((element) => element.scrollTo(0, 0));
  await page.screenshot({ path: 'test-results/layout-landscape.png' });
  await page.setViewportSize({ width: 320, height: 568 });
  await expect(nav.getByRole('tab', { name: '点菜' })).toHaveCSS('flex-direction', 'column');
  await expect(lunch).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.pocket-summary')).toContainText('1份');
});

test('小屏编辑弹层的保存按钮固定可见，表单可滚动到底', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await page.goto('./');
  await page.getByRole('button', { name: '添菜', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '添加我的拿手菜' });
  await expect(dialog).toBeVisible();
  const save = dialog.getByRole('button', { name: '加入菜单', exact: true });
  await expect
    .poll(async () => (await save.boundingBox())?.y + (await save.boundingBox())?.height)
    .toBeLessThanOrEqual(480);
  await page.getByLabel('菜品介绍（选填）').fill('最后一个输入框也可以完整操作');
  await page.setViewportSize({ width: 568, height: 320 });
  const description = page.getByLabel('菜品介绍（选填）');
  await expect(description).toHaveValue('最后一个输入框也可以完整操作');
  await description.scrollIntoViewIfNeeded();
  const field = await description.boundingBox();
  const footer = await dialog.locator('.sheet-footer').boundingBox();
  expect(field.y + field.height).toBeLessThanOrEqual(footer.y + 1);
  await expect(save).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: 'test-results/layout-editor.png' });
});

test('模拟软键盘缩小可视区域时，弹层按钮仍可见且表单可滚动', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: '添菜', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '添加我的拿手菜' });
  await expect(dialog).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(window.visualViewport, 'height', { value: 380, configurable: true });
    window.visualViewport.dispatchEvent(new Event('resize'));
  });
  const save = dialog.getByRole('button', { name: '加入菜单', exact: true });
  await expect
    .poll(async () => {
      const box = await save.boundingBox();
      return box.y + box.height;
    })
    .toBeLessThanOrEqual(380);
  const field = page.getByLabel('菜品介绍（选填）');
  await field.fill('输入时也能看到保存按钮');
  const fieldBox = await field.boundingBox();
  const footer = await dialog.locator('.sheet-footer').boundingBox();
  expect(fieldBox.y + fieldBox.height).toBeLessThanOrEqual(footer.y + 1);
  await page.evaluate(() => {
    delete window.visualViewport.height;
    window.visualViewport.dispatchEvent(new Event('resize'));
  });
  await expect
    .poll(async () => (await page.locator('.phone-shell').boundingBox()).height)
    .toBe(844);
});

test('320px 下长菜名、多菜品摘要和大金额完整换行，底部内容可达', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await seedLongContent(page);
  await page.goto('./#/month');
  const brand = page.getByRole('link', { name: 'Twinkle，返回点菜' });
  const wordmark = brand.locator('.brand-wordmark');
  await expect(wordmark).toHaveText('Twinkle');
  await expect(brand).toBeInViewport({ ratio: 1 });
  await expect(page).toHaveTitle('本月菜谱 · Twinkle');
  expect(
    await wordmark.evaluate(async (element) => {
      const { fontSize } = getComputedStyle(element);
      const fonts = await document.fonts.load(`${fontSize} "Gochi Hand"`, element.textContent);
      return fonts.some((font) => font.status === 'loaded');
    }),
  ).toBe(true);
  await expect(page.locator('.month-meal')).toHaveCount(3);
  await expectFitsWidth(
    page.locator('.month-meal-text small, .day-amount, .month-meal, .day-summary'),
  );
  await page.locator('.month-note').scrollIntoViewIfNeeded();
  const note = await page.locator('.month-note').boundingBox();
  const nav = await page.locator('.app-tabbar').boundingBox();
  expect(note.y + note.height).toBeLessThanOrEqual(nav.y + 1);
  await page.screenshot({ path: 'test-results/layout-month-long.png' });
  await page.getByRole('link', { name: '今日菜谱', exact: true }).click();
  await expect(page.locator('.meal-dish')).toHaveCount(15);
  await expectFitsWidth(page.locator('.meal-dish, .meal-dish-label, .meal-dish-label small'));
  const lastMealTotal = page.locator('.meal-total').last();
  await lastMealTotal.scrollIntoViewIfNeeded();
  const total = await lastMealTotal.boundingBox();
  expect(total.y + total.height).toBeLessThanOrEqual(
    (await page.locator('.app-tabbar').boundingBox()).y + 1,
  );
});

for (const viewport of [
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
]) {
  test(`平板 ${viewport.width}×${viewport.height} 使用多列布局，横竖屏切换保持内容可见`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto('./');
    await expect(page.locator('.menu-dish')).toHaveCount(8);
    const shell = await page.locator('.phone-shell').boundingBox();
    expect(shell.width).toBe(viewport.width);
    const first = await page.locator('.menu-dish').nth(0).boundingBox();
    const second = await page.locator('.menu-dish').nth(1).boundingBox();
    expect(Math.abs(first.y - second.y)).toBeLessThan(1);
    expect(second.x).toBeGreaterThan(first.x + first.width);
    await expectFitsWidth(page.locator('.menu-dish, .dish-list, .order-controls'));
    await page.screenshot({ path: `test-results/layout-tablet-${viewport.width}-order.png` });
    await seedLongContent(page);
    await page.goto('./#/today');
    await page.reload();
    await expect(page.locator('.meal-card')).toHaveCount(3);
    await expect(page.locator('.meal-dish')).toHaveCount(15);
    const meals = await page.locator('.meal-card').all();
    const mealTops = await Promise.all(meals.map(async (card) => (await card.boundingBox()).y));
    expect(new Set(mealTops).size).toBe(1);
    await expectFitsWidth(
      page.locator('.meal-card, .meal-card-heading, .meal-dish, .meal-total, .day-summary'),
    );
    await page.screenshot({ path: `test-results/layout-tablet-${viewport.width}-today.png` });
    await page.getByRole('link', { name: '本月菜谱', exact: true }).click();
    await expect(page.locator('.calendar-card')).toBeVisible();
    const calendar = await page.locator('.calendar-card').boundingBox();
    const selected = await page.locator('.selected-day').boundingBox();
    expect(selected.x).toBeGreaterThan(calendar.x + calendar.width);
    await page.screenshot({ path: `test-results/layout-tablet-${viewport.width}-month.png` });
    const chosenDate = page.locator('.calendar-day').first();
    await chosenDate.click();
    await page.setViewportSize({ width: viewport.height, height: viewport.width });
    await expect(chosenDate).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('navigation', { name: '菜谱视图' })).toBeInViewport({ ratio: 1 });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect
      .poll(async () => (await page.locator('.phone-shell').boundingBox()).width)
      .toBe(390);
    const phoneCalendar = await page.locator('.calendar-card').boundingBox();
    const phoneSelected = await page.locator('.selected-day').boundingBox();
    expect(phoneSelected.y).toBeGreaterThan(phoneCalendar.y + phoneCalendar.height);
    await page.locator('.month-note').scrollIntoViewIfNeeded();
    const note = await page.locator('.month-note').boundingBox();
    expect(note.y + note.height).toBeLessThanOrEqual(
      (await page.locator('.app-tabbar').boundingBox()).y + 1,
    );
  });
}
