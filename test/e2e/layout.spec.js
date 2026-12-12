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
  state.ingredients = {
    pantry: [],
    shopping: Array.from({ length: 40 }, (_, index) => ({
      name: `待买食材 ${index + 1}`,
      checked: false,
    })),
  };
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
  const root = page.locator('html');
  await expect(root).toHaveCSS('--viewport-rem', '98.31%');
  await page.setViewportSize({ width: 320, height: 650 });
  await expect(root).toHaveCSS('--viewport-rem', '98.56%');
  await page.setViewportSize({ width: 390, height: 650 });
  await expect(root).toHaveCSS('--viewport-rem', '99.22%');
  await page.setViewportSize({ width: 320, height: 568 });
  await expect(root).toHaveCSS('--viewport-rem', '98.31%');
  const themeButton = page.getByRole('button', { name: '切换页面主题' });
  const portraitRem = await root.evaluate((html) => parseFloat(getComputedStyle(html).fontSize));
  const portraitButtonHeight = (await themeButton.boundingBox()).height;
  const lunch = page.locator('.meal-tabs').getByRole('button', { name: /午餐/ });
  await lunch.click();
  await page.setViewportSize({ width: 568, height: 320 });
  await expect(root).toHaveCSS('--viewport-rem', '70%');
  const nav = page.getByRole('navigation', { name: '主导航' });
  await expect(nav.locator('.app-nav-items')).toHaveCSS('flex-direction', 'column');
  await expect(nav.getByRole('link', { name: '点菜' })).toHaveAttribute('aria-current', 'page');
  const landscapeRem = await root.evaluate((html) => parseFloat(getComputedStyle(html).fontSize));
  const navBox = await nav.boundingBox();
  const orderBox = await page.locator('.order-page').boundingBox();
  expect(navBox.x).toBeCloseTo(orderBox.x + orderBox.width, 1);
  expect(navBox.height).toBe(orderBox.height);
  expect(landscapeRem).toBeLessThan(portraitRem * 0.875);
  expect((await themeButton.boundingBox()).height).toBeLessThan(portraitButtonHeight);
  await expect(nav).toBeInViewport({ ratio: 1 });
  const date = await page.locator('.order-selection').boundingBox();
  const toolbar = await page.locator('.menu-toolbar').boundingBox();
  expect(toolbar.x).toBeGreaterThanOrEqual(date.x + date.width);
  await expect(page.locator('.menu-content')).toHaveCSS('display', 'flex');
  await expect(page.locator('.menu-dish').first()).toBeInViewport();
  await page.getByRole('button', { name: '选择菜谱日期' }).click();
  const calendar = page.getByRole('dialog', { name: '选择菜谱日期' });
  const closeCalendar = calendar.getByRole('button', { name: '关闭弹窗' });
  await expect(calendar).toBeInViewport({ ratio: 1 });
  await expect(closeCalendar).toBeInViewport({ ratio: 1 });
  await closeCalendar.click();
  const lastDish = page.getByRole('button', { name: '添加家常白米饭一份' });
  await lastDish.scrollIntoViewIfNeeded();
  await expect(lastDish).toBeInViewport({ ratio: 1 });
  await lastDish.click();
  await expect(page.locator('.pocket-summary')).toContainText('1份');
  await page.setViewportSize({ width: 704, height: 320 });
  await expect(root).toHaveCSS('--viewport-rem', '70%');
  await page.setViewportSize({ width: 704, height: 300 });
  await expect(root).toHaveCSS('--viewport-rem', '68%');
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(root).toHaveCSS('--viewport-rem', '77%');
  await expect(nav).toBeInViewport({ ratio: 1 });
  await page.locator('.order-scroll').evaluate((element) => element.scrollTo(0, 0));
  await page.screenshot({ path: 'test-results/layout-landscape.png' });
  await page.setViewportSize({ width: 932, height: 430 });
  await expect(root).toHaveCSS('--viewport-rem', '81%');
  await expect(page.getByRole('complementary', { name: '当前餐袋' })).toBeHidden();
  await expect(page.locator('.pocket-summary')).toBeInViewport({ ratio: 1 });
  await expectFitsWidth(page.locator('html, .phone-shell, .order-scroll'));
  await page.setViewportSize({ width: 1024, height: 500 });
  await expect(root).toHaveCSS('--viewport-rem', '84.64%');
  await page.setViewportSize({ width: 1024, height: 501 });
  await expect(root).toHaveCSS('--viewport-rem', '84.69%');
  await page.setViewportSize({ width: 320, height: 568 });
  await expect(root).toHaveCSS('--viewport-rem', '98.31%');
  await expect(root).toHaveCSS('font-size', `${portraitRem}px`);
  await expect(nav.locator('.app-nav-items')).toHaveCSS('flex-direction', 'row');
  expect((await nav.boundingBox()).x).toBe(0);
  await expect(lunch).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.pocket-summary')).toContainText('1份');
});

test('短横屏右侧导航保持可用，月历和买菜清单随可用宽度重新排版', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await seedLongContent(page);
  await page.goto('./');
  const nav = page.getByRole('navigation', { name: '主导航' });
  const recipes = nav.getByRole('link', { name: '菜谱', exact: true });
  await recipes.focus();
  await recipes.press('Enter');
  await expect(recipes).toHaveAttribute('aria-current', 'page');
  await page.getByRole('link', { name: '本月菜谱', exact: true }).click();
  const calendar = page.getByRole('region', { name: '月度菜谱日历' });
  const dateDetails = page.locator('.selected-day');
  await expect(calendar).toBeVisible();
  const narrowCalendar = await calendar.boundingBox();
  expect((await dateDetails.boundingBox()).y).toBeGreaterThan(
    narrowCalendar.y + narrowCalendar.height,
  );
  await page.setViewportSize({ width: 844, height: 390 });
  await expect
    .poll(async () => (await dateDetails.boundingBox()).x)
    .toBeGreaterThan((await calendar.boundingBox()).x + (await calendar.boundingBox()).width);

  await page.setViewportSize({ width: 568, height: 320 });
  const ingredients = nav.getByRole('link', { name: '食材', exact: true });
  await ingredients.click();
  await expect(ingredients).toHaveAttribute('aria-current', 'page');
  const pantry = page.locator('.pantry-layout .ingredient-list-card');
  const custom = page.locator('.pantry-layout .ingredient-custom');
  await expect(pantry).toBeVisible();
  expect((await custom.boundingBox()).x).toBeGreaterThan(
    (await pantry.boundingBox()).x + (await pantry.boundingBox()).width,
  );
  await page.getByRole('button', { name: '买菜清单', exact: false }).click();
  const preview = page.getByRole('region', { name: '从菜谱导入' });
  const list = page.getByRole('region', { name: '买菜清单明细' });
  const previewContent = preview.locator('.ingredient-list-content');
  const listContent = list.locator('.ingredient-list-content');
  await expect(preview.getByRole('article')).toHaveCount(15);
  const previewBox = await preview.boundingBox();
  expect((await list.boundingBox()).x).toBeGreaterThan(previewBox.x + previewBox.width);
  const add = preview.getByRole('button', { name: /^加入待买/ });
  await expect(add).toBeInViewport({ ratio: 1 });
  const lastItem = list.getByRole('checkbox', { name: '待买食材 40', exact: true });
  await lastItem.scrollIntoViewIfNeeded();
  await expect(lastItem).toBeInViewport({ ratio: 1 });
  expect(await listContent.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  expect(await previewContent.evaluate((element) => element.scrollTop)).toBe(0);
  await expect(nav).toBeInViewport({ ratio: 1 });
  await expectFitsWidth(
    page.locator('html, .app-workspace, .ingredients-page, .ingredient-layout'),
  );

  await page.setViewportSize({ width: 320, height: 568 });
  const views = page.getByRole('navigation', { name: '买菜清单视图' });
  await expect(views).toBeVisible();
  await views.getByRole('button', { name: '从菜谱导入' }).click();
  await expect(add).toBeInViewport({ ratio: 1 });
  await expect(list).toBeHidden();
  await expect(ingredients).toHaveAttribute('aria-current', 'page');
  await expect(nav.locator('.app-nav-items')).toHaveCSS('flex-direction', 'row');
});

test('小屏编辑弹层的保存按钮固定可见，表单可滚动到底', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await page.goto('./');
  await page.getByRole('button', { name: '添菜', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '添加我的拿手菜' });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.dish-form')).toHaveCSS('display', 'flex');
  const save = dialog.getByRole('button', { name: '加入菜单', exact: true });
  await expect
    .poll(async () => (await save.boundingBox())?.y + (await save.boundingBox())?.height)
    .toBeLessThanOrEqual(480);
  await page.getByLabel('菜品介绍（选填）').fill('最后一个输入框也可以完整操作');
  await page.setViewportSize({ width: 568, height: 320 });
  await expect(dialog.locator('.dish-form')).toHaveCSS('display', 'grid');
  const description = page.getByLabel('菜品介绍（选填）');
  await expect(description).toHaveValue('最后一个输入框也可以完整操作');
  await description.scrollIntoViewIfNeeded();
  const field = await description.boundingBox();
  const footer = await dialog.locator('.sheet-footer').boundingBox();
  expect(field.y + field.height).toBeLessThanOrEqual(footer.y + 1);
  await expect(save).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: 'test-results/layout-editor.png' });
});

test('详情、日期及主题弹窗打开时转屏，内容和按钮仍可操作', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await seedLongContent(page);
  await page.goto('./#/order?date=2024-09-15');
  const title = '香煎鸡腿西兰花番茄滑蛋双拼饭加料家庭分享套餐';
  await page.getByRole('button', { name: `查看${title}的配料` }).click();
  const detail = page.getByRole('dialog', { name: title });
  const image = detail.locator('.detail-image');
  const ingredients = detail.locator('.ingredient-tags');
  const portraitImage = await image.boundingBox();
  expect((await ingredients.boundingBox()).y).toBeGreaterThan(
    portraitImage.y + portraitImage.height,
  );
  await page.setViewportSize({ width: 568, height: 320 });
  await expect(detail.locator('.dish-detail')).toHaveCSS('display', 'grid');
  await expect
    .poll(async () => (await ingredients.boundingBox()).x)
    .toBeGreaterThan((await image.boundingBox()).x + (await image.boundingBox()).width);
  await expect(detail.getByRole('button', { name: '加入餐袋' })).toBeInViewport({ ratio: 1 });
  await expectFitsWidth(detail.locator('.sheet-body, .ingredient-tags span'));
  await page.screenshot({ path: 'test-results/layout-detail-landscape.png' });
  await detail.getByRole('button', { name: '编辑菜品' }).click();
  const editor = page.getByRole('dialog', { name: '编辑菜品' });
  await editor.getByRole('button', { name: '删除菜品' }).click();
  const confirmation = page.getByRole('dialog', { name: '从菜单移除这道菜？' });
  await page.setViewportSize({ width: 568, height: 260 });
  const confirmButton = confirmation.getByRole('button', { name: '确认', exact: true });
  await expect(confirmButton).toBeVisible();
  const confirmBox = await confirmButton.boundingBox();
  expect(confirmBox.y + confirmBox.height).toBeLessThanOrEqual(261);
  await confirmation.getByRole('button', { name: '取消', exact: true }).click();
  await editor.getByRole('button', { name: '关闭弹窗' }).click();
  await page.setViewportSize({ width: 568, height: 320 });

  const dateButton = page.getByRole('button', { name: '选择菜谱日期' });
  await dateButton.click();
  const picker = page.getByRole('dialog', { name: '选择菜谱日期' });
  await expect(picker.getByRole('button', { name: '2024年9月15日' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  const landscape = await picker.boundingBox();
  expect(landscape.x).toBeGreaterThan(0);
  await picker.getByRole('button', { name: '上个月' }).press('Enter');
  await expect(picker.getByRole('button', { name: '2024年8月31日' })).toBeVisible();
  await page.setViewportSize({ width: 320, height: 568 });
  await expect(picker.getByRole('button', { name: '关闭弹窗' })).toBeInViewport({ ratio: 1 });
  await expect.poll(async () => (await picker.boundingBox()).width).toBe(320);
  await picker.getByRole('button', { name: '2024年8月31日' }).click();
  await expect(picker).toBeHidden();
  await expect(dateButton).toContainText('8月31日');

  await page.getByRole('button', { name: '切换页面主题' }).click();
  const themes = page.getByRole('dialog', { name: '选一种餐桌心情' });
  const illustrated = themes.getByRole('button', { name: '星星人' });
  await expect(illustrated).toHaveCSS('grid-column-start', '1');
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(illustrated).toHaveCSS('grid-column-start', 'auto');
  await expect(themes.getByRole('button', { name: '完成' })).toBeInViewport({ ratio: 1 });
  await expectFitsWidth(themes.locator('.sheet-body, .theme-option'));
});

test('视口高度变短时，页面、表单与保存按钮仍随 CSS 重排', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: '添菜', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '添加我的拿手菜' });
  await expect(dialog).toBeVisible();
  await page.setViewportSize({ width: 390, height: 380 });
  await expect(page.locator('.phone-shell')).toHaveCSS('height', '380px');
  const save = dialog.getByRole('button', { name: '加入菜单', exact: true });
  await expect
    .poll(async () => {
      const box = await save.boundingBox();
      return box.y + box.height;
    })
    .toBeLessThanOrEqual(380);
  const field = page.getByLabel('菜品介绍（选填）');
  await field.scrollIntoViewIfNeeded();
  await field.fill('输入时也能看到保存按钮');
  const fieldBox = await field.boundingBox();
  const footer = await dialog.locator('.sheet-footer').boundingBox();
  expect(fieldBox.y + fieldBox.height).toBeLessThanOrEqual(footer.y + 1);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.phone-shell')).toHaveCSS('height', '844px');
  await expect(field).toHaveValue('输入时也能看到保存按钮');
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
  { width: 1024, height: 1366 },
  { width: 1024, height: 768 },
  { width: 1366, height: 1024 },
]) {
  const wide = viewport.width / viewport.height >= 6 / 5;
  const sidePocket = wide && viewport.width >= 960;
  const split = wide && viewport.width >= 800;
  const size = `${viewport.width}x${viewport.height}`;
  test(`平板 ${size} 根据可用宽度安排分栏`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('./');
    await expect(page.locator('.menu-dish')).toHaveCount(8);
    const shell = await page.locator('.phone-shell').boundingBox();
    expect(shell.width).toBe(Math.min(viewport.width, 1320));
    const first = await page.locator('.menu-dish').nth(0).boundingBox();
    const second = await page.locator('.menu-dish').nth(1).boundingBox();
    expect(Math.abs(first.y - second.y)).toBeLessThan(1);
    expect(second.x).toBeGreaterThan(first.x + first.width);
    await expectFitsWidth(page.locator('.menu-dish, .dish-list, .order-controls'));
    const pocket = page.getByRole('complementary', { name: '当前餐袋' });
    const categories = page.getByRole('navigation', { name: '菜品大类' });
    if (sidePocket) {
      await expect(pocket).toBeVisible();
      await expect(page.locator('.pocket-bar')).toBeHidden();
      const menu = page.getByRole('region', { name: '菜品列表' });
      const menuBox = await menu.boundingBox();
      const pocketBox = await pocket.boundingBox();
      const navBox = await page.getByRole('navigation', { name: '主导航' }).boundingBox();
      expect(pocketBox.x).toBeGreaterThanOrEqual(menuBox.x + menuBox.width);
      expect(pocketBox.x + pocketBox.width).toBeLessThanOrEqual(shell.x + shell.width + 1);
      expect(pocketBox.y + pocketBox.height).toBeLessThanOrEqual(navBox.y + 1);
      await menu.getByRole('button', { name: '添加香煎鸡腿饭一份' }).click();
      await page.locator('.meal-picker').getByRole('button', { name: /午餐/ }).click();
      await expect(pocket.getByRole('heading', { name: '午餐餐袋' })).toBeVisible();
      await pocket.getByRole('button', { name: '添加香煎鸡腿饭一份' }).click();
      await expect(pocket.locator('.order-pocket-total')).toContainText('¥56');
      const save = pocket.getByRole('button', { name: '保存午餐', exact: true });
      await expect(save).toBeInViewport({ ratio: 1 });
      await page.screenshot({ path: `test-results/layout-tablet-${size}-order.png` });
      await save.click();
      await expect(page.locator('.meal-card.lunch')).toContainText('香煎鸡腿饭');
    } else {
      await expect(pocket).toBeHidden();
      const bar = page.locator('.pocket-bar');
      await expect(bar.getByRole('button', { name: '查看当前餐袋' })).toBeInViewport({ ratio: 1 });
      await expect(bar.getByRole('button', { name: '选择餐次' })).toBeInViewport({ ratio: 1 });
      const barBounds = await bar.boundingBox();
      expect(barBounds.y + barBounds.height).toBeLessThanOrEqual(viewport.height + 1);
      const firstCategory = await categories.getByRole('button').nth(0).boundingBox();
      const secondCategory = await categories.getByRole('button').nth(1).boundingBox();
      expect(secondCategory.x).toBeGreaterThan(firstCategory.x + firstCategory.width);
      expect(firstCategory.y).toBe(secondCategory.y);
      expect(first.y).toBeGreaterThan(firstCategory.y + firstCategory.height);
      await page.screenshot({ path: `test-results/layout-tablet-${size}-order.png` });
    }
    await seedLongContent(page);
    await page.goto('./#/today');
    await page.reload();
    await expect(page.locator('.meal-card')).toHaveCount(3);
    await expect(page.locator('.meal-dish')).toHaveCount(15);
    const breakfast = await page.locator('.meal-card.breakfast').boundingBox();
    const lunch = await page.locator('.meal-card.lunch').boundingBox();
    const dinner = await page.locator('.meal-card.dinner').boundingBox();
    if (viewport.width >= 1024) {
      expect(breakfast.y).toBe(lunch.y);
      expect(lunch.x).toBeGreaterThan(breakfast.x + breakfast.width);
    } else {
      expect(lunch.y).toBeGreaterThan(breakfast.y + breakfast.height);
    }
    if (wide) expect(dinner.y).toBe(breakfast.y);
    else expect(dinner.y).toBeGreaterThan(breakfast.y + breakfast.height);
    await expectFitsWidth(
      page.locator('.meal-card, .meal-card-heading, .meal-dish, .meal-total, .day-summary'),
    );
    await page.screenshot({ path: `test-results/layout-tablet-${size}-today.png` });
    await page.getByRole('link', { name: '本月菜谱', exact: true }).click();
    await expect(page.locator('.calendar-card')).toBeVisible();
    const calendar = await page.locator('.calendar-card').boundingBox();
    const selected = await page.locator('.selected-day').boundingBox();
    if (split) expect(selected.x).toBeGreaterThan(calendar.x + calendar.width);
    else expect(selected.y).toBeGreaterThan(calendar.y + calendar.height);
    await page.screenshot({ path: `test-results/layout-tablet-${size}-month.png` });
    await expect(page.locator('.month-note')).toHaveCount(1);
    await page.locator('.month-note').scrollIntoViewIfNeeded();
    await expect(page.locator('.month-note')).toBeInViewport({ ratio: 1 });

    await page.goto('./#/ingredients?section=shopping');
    const preview = page.getByRole('region', { name: '从菜谱导入' });
    const list = page.getByRole('region', { name: '买菜清单明细' });
    const previewContent = preview.locator('.ingredient-list-content');
    const listContent = list.locator('.ingredient-list-content');
    await expect(preview.getByRole('article')).toHaveCount(15);
    await expect(list.getByRole('checkbox')).toHaveCount(40);
    const previewBox = await preview.boundingBox();
    const listBox = await list.boundingBox();
    expect(listBox.x).toBeGreaterThan(previewBox.x + previewBox.width);
    const importTitle = preview.getByRole('heading', { name: '从菜谱导入' });
    const deletePending = list.getByRole('button', { name: '全部删除' });
    const importTitleTop = (await importTitle.boundingBox()).y;
    const deletePendingTop = (await deletePending.boundingBox()).y;
    await previewContent.evaluate((element) => element.scrollTo(0, element.scrollHeight));
    expect(await previewContent.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    expect(await listContent.evaluate((element) => element.scrollTop)).toBe(0);
    expect((await importTitle.boundingBox()).y).toBe(importTitleTop);
    await expect(preview.getByRole('button', { name: /^加入待买/ })).toBeInViewport({ ratio: 1 });
    await expect(deletePending).toBeInViewport({ ratio: 1 });
    const tabbarTop = (await page.locator('.app-tabbar').boundingBox()).y;
    expect(listBox.y + listBox.height).toBeLessThanOrEqual(tabbarTop + 1);
    await previewContent.evaluate((element) => element.scrollTo(0, 0));
    await listContent.evaluate((element) => element.scrollTo(0, element.scrollHeight));
    expect(await listContent.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    expect(await previewContent.evaluate((element) => element.scrollTop)).toBe(0);
    expect((await deletePending.boundingBox()).y).toBe(deletePendingTop);
    await page.getByLabel('手动添加待买食材').fill('鲜牛奶');
    await page.getByRole('button', { name: '添加', exact: true }).click();
    const addedItem = list.getByRole('checkbox', { name: '鲜牛奶' });
    await list.getByRole('listitem').filter({ hasText: '鲜牛奶' }).scrollIntoViewIfNeeded();
    await expect(addedItem).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: `test-results/layout-tablet-${size}-shopping.png` });
  });
}

test('大平板连续转屏时，点菜、月历和清单会在同一页面重新排版', async ({ page }) => {
  const portrait = { width: 1024, height: 1366 };
  const landscape = { width: 1366, height: 1024 };
  const state = initialState();
  state.categories = Array.from(
    { length: 18 },
    (_, index) => `本周精选家庭厨房菜单分类${index + 1}`,
  );
  await page.addInitScript(({ key, data }) => localStorage.setItem(key, JSON.stringify(data)), {
    key: STORAGE_KEY,
    data: state,
  });
  const shell = page.locator('.phone-shell');
  const pageWidths = page.locator('html, body, #app, .phone-shell, .order-scroll, .scroll-page');
  const categories = page.getByRole('navigation', { name: '菜品大类' });
  await page.setViewportSize(landscape);
  await page.goto('./');
  const pocket = page.getByRole('complementary', { name: '当前餐袋' });
  const bottomPocket = page.locator('.pocket-summary');
  const nav = page.getByRole('navigation', { name: '主导航' });
  await expect(pocket).toBeInViewport({ ratio: 1 });
  const landscapeRem = await page
    .locator('html')
    .evaluate((root) => parseFloat(getComputedStyle(root).fontSize));
  await page.setViewportSize(portrait);
  await expect(bottomPocket).toBeInViewport({ ratio: 1 });
  await expect(pocket).toBeHidden();
  await expect(page.locator('html')).toHaveCSS('--viewport-rem', '106.25%');
  await expect(shell).toHaveCSS('height', `${portrait.height}px`);
  await expect
    .poll(() =>
      page.locator('html').evaluate((root) => parseFloat(getComputedStyle(root).fontSize)),
    )
    .toBeGreaterThan(landscapeRem);
  await expect(categories.getByRole('button')).toHaveCount(25);
  await expectFitsWidth(categories);
  await page.locator('.meal-tabs').getByRole('button', { name: /早餐/ }).click();
  await page.getByRole('button', { name: '添加香煎鸡腿饭一份' }).click();
  await expect(bottomPocket).toContainText('1份');
  await page.setViewportSize(landscape);
  await expect(pocket.locator('.order-pocket-total')).toContainText('¥28');
  await expect(pocket).toBeInViewport({ ratio: 1 });
  await expect(bottomPocket).toBeHidden();
  await expect(nav).toBeInViewport({ ratio: 1 });
  await expect(shell).toHaveCSS('height', `${landscape.height}px`);
  await expectFitsWidth(pageWidths);

  const constrained = await page.addStyleTag({ content: '#app { max-width: 64rem; }' });
  await expect(shell).toHaveCSS('width', '1024px');
  await expect(pocket).toBeHidden();
  await expect(bottomPocket).toBeInViewport({ ratio: 1 });
  await expectFitsWidth(categories);
  await expectFitsWidth(pageWidths);
  await constrained.evaluate((style) => style.remove());
  await expect(pocket).toBeInViewport({ ratio: 1 });

  await page.setViewportSize(portrait);
  await expect(shell).toHaveCSS('width', `${portrait.width}px`);
  await expect(shell).toHaveCSS('height', `${portrait.height}px`);
  await expect(bottomPocket).toContainText('1份');
  await expect(bottomPocket).toBeInViewport({ ratio: 1 });
  await expectFitsWidth(pageWidths);

  const shortPortraitShell = await page.addStyleTag({ content: '#app { height: 50rem; }' });
  await expect(pocket).toBeHidden();
  await expect(bottomPocket).toBeInViewport({ ratio: 1 });
  await shortPortraitShell.evaluate((style) => style.remove());

  await nav.getByRole('link', { name: '菜谱', exact: true }).click();
  await page.getByRole('link', { name: '本月菜谱', exact: true }).click();
  const calendar = page.getByRole('region', { name: '月度菜谱日历' });
  const selected = page.locator('.selected-day');
  const calendarBox = await calendar.boundingBox();
  expect((await selected.boundingBox()).y).toBeGreaterThan(calendarBox.y + calendarBox.height);
  await page.setViewportSize(landscape);
  await expect
    .poll(async () => (await selected.boundingBox()).x)
    .toBeGreaterThan((await calendar.boundingBox()).x + (await calendar.boundingBox()).width);
  await expect(nav).toBeInViewport({ ratio: 1 });

  const constrainedRecipe = await page.addStyleTag({ content: '#app { max-width: 64rem; }' });
  await expect(shell).toHaveCSS('width', '1024px');
  const constrainedCalendar = await calendar.boundingBox();
  await expect
    .poll(async () => (await selected.boundingBox()).y)
    .toBeGreaterThan(constrainedCalendar.y + constrainedCalendar.height);
  await expectFitsWidth(pageWidths);
  await constrainedRecipe.evaluate((style) => style.remove());

  await nav.getByRole('link', { name: '食材', exact: true }).click();
  await page.getByRole('button', { name: '买菜清单', exact: true }).click();
  const preview = page.getByRole('region', { name: '从菜谱导入' });
  const list = page.getByRole('region', { name: '买菜清单明细' });
  await expect(list).toBeInViewport({ ratio: 1 });
  const previewBox = await preview.boundingBox();
  expect((await list.boundingBox()).x).toBeGreaterThan(previewBox.x + previewBox.width);
  await page.setViewportSize(portrait);
  const portraitPreview = await preview.boundingBox();
  await expect
    .poll(async () => (await list.boundingBox()).x)
    .toBeGreaterThan(portraitPreview.x + portraitPreview.width);
  await expect(nav).toBeInViewport({ ratio: 1 });
  await expectFitsWidth(pageWidths);
});

test('保持横向视窗时，窗口和容器变窄或根字号增大也会重新排版', async ({ page }) => {
  await page.setViewportSize({ width: 1120, height: 700 });
  await page.goto('./');
  const shell = page.locator('.phone-shell');
  const pocket = page.getByRole('complementary', { name: '当前餐袋' });
  await expect(pocket).toBeVisible();
  await page.locator('.meal-tabs').getByRole('button', { name: /早餐/ }).click();
  const menu = page.getByRole('region', { name: '菜品列表' });
  await menu.getByRole('button', { name: '添加香煎鸡腿饭一份' }).click();
  await expect(pocket.locator('.order-pocket-total')).toContainText('¥28');
  await page.screenshot({ path: 'test-results/responsive-order-wide.png' });

  const largerText = await page.addStyleTag({ content: 'html { font-size: 125%; }' });
  await expect(pocket).toBeHidden();
  await expect(page.locator('.pocket-summary')).toContainText('早餐 · 1道菜 1份');
  await largerText.evaluate((style) => style.remove());
  await expect(pocket).toBeVisible();

  await page.setViewportSize({ width: 860, height: 700 });
  await expect(pocket).toBeHidden();
  await expect(page.locator('.pocket-summary')).toContainText('早餐 · 1道菜 1份');
  const dishes = menu.locator('.menu-dish');
  expect((await dishes.nth(1).boundingBox()).y).toBe((await dishes.first().boundingBox()).y);
  expect(await page.evaluate(() => matchMedia('(orientation: landscape)').matches)).toBe(true);
  await page.screenshot({ path: 'test-results/responsive-order-narrower.png' });

  await page.addStyleTag({ content: '#app { max-width: 33.75rem; }' });
  const rem = await page
    .locator('html')
    .evaluate((html) => parseFloat(getComputedStyle(html).fontSize));
  expect((await shell.boundingBox()).width).toBeCloseTo(33.75 * rem, 1);
  expect(await page.evaluate(() => innerWidth)).toBe(860);
  const first = await dishes.first().boundingBox();
  const second = await dishes.nth(1).boundingBox();
  expect(second.x).toBe(first.x);
  expect(second.y).toBeGreaterThan(first.y);
  await page.setViewportSize({ width: 540, height: 700 });
  await menu.getByRole('button', { name: '查看香煎鸡腿饭的配料' }).click();
  const sheet = page.getByRole('dialog', { name: '香煎鸡腿饭' });
  await expect(sheet).toBeVisible();
  const bounds = await sheet.boundingBox();
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(540);
  await sheet.getByRole('button', { name: '关闭弹窗' }).click();
  await expect(page.locator('.pocket-summary')).toContainText('早餐 · 1道菜 1份');
});
