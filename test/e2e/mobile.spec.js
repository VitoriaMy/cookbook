import { test, expect } from './fixtures.js';

test('手机点菜：先选餐次、分袋保存、查看详情、今日和月历联动、刷新恢复', async ({ page }) => {
  const errors = [];
  const menuRequestPaths = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.endsWith('/api/menu')) menuRequestPaths.push(path);
  });
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.text().includes('[MSW] Warning')) errors.push(message.text());
  });
  await page.goto('./');
  await expect(page.getByRole('heading', { name: '好味菜单' })).toBeVisible();
  await expect(page.locator('.pocket-summary')).toContainText('先选一个餐次');
  await page
    .locator('.dish-image img')
    .first()
    .evaluate((img) => img.decode().catch(() => {}));
  expect(
    await page
      .locator('.dish-image img')
      .first()
      .evaluate((img) => img.naturalWidth),
  ).toBeGreaterThan(0);
  expect(menuRequestPaths).toContain(new URL('./api/menu', page.url()).pathname);
  await page.screenshot({ path: 'test-results/order-mobile.png', fullPage: true });

  await page.getByRole('button', { name: '查看香煎鸡腿饭的配料' }).click();
  await expect(page.getByRole('heading', { name: '具体配料' })).toBeVisible();
  await expect(page.locator('.ingredient-tags')).toContainText('鸡腿肉');
  await page.getByRole('button', { name: '关闭弹窗' }).click();
  await page.getByRole('button', { name: '添加香煎鸡腿饭一份' }).click();
  await expect(page.getByRole('dialog', { name: '这次想点哪一餐？' })).toBeVisible();
  await page.locator('.meal-picker').getByRole('button', { name: /早餐/ }).click();
  await expect(page.locator('.pocket-summary')).toContainText('早餐 · 1道菜 1份');
  await page.getByRole('button', { name: '保存早餐', exact: true }).click();
  await expect(page.getByRole('heading', { name: '今日菜单', exact: true })).toBeVisible();
  await expect(page.locator('.meal-card.breakfast')).toContainText('香煎鸡腿饭');

  await page.locator('.meal-card.lunch').getByRole('button', { name: '去点菜' }).click();
  await page.getByRole('button', { name: '添加番茄鸡蛋面一份' }).click();
  await expect(page.locator('.pocket-summary')).toContainText('午餐 · 1道菜 1份');
  await page.getByRole('button', { name: '添加番茄鸡蛋面一份' }).click();
  await expect(page.locator('.pocket-summary')).toContainText('午餐 · 1道菜 2份');
  await page.getByRole('button', { name: '减少番茄鸡蛋面一份' }).click();
  await expect(page.locator('.pocket-summary')).toContainText('午餐 · 1道菜 1份');
  await page.getByRole('button', { name: '保存午餐', exact: true }).click();
  await page.locator('.meal-card.dinner').getByRole('button', { name: '去点菜' }).click();
  await page.getByRole('button', { name: '时蔬素食', exact: true }).click();
  await page.getByRole('button', { name: '添加田园时蔬沙拉一份' }).click();
  await page.getByRole('button', { name: '保存晚餐', exact: true }).click();
  await expect(page.locator('.day-summary')).toContainText('68');
  await page.getByRole('button', { name: '午餐', exact: true }).click();
  await expect(page.locator('.meal-card')).toHaveCount(1);
  await expect(page.locator('.meal-card')).toContainText('番茄鸡蛋面');
  await page.getByRole('button', { name: '一日三餐' }).click();
  await expect(page.locator('.van-toast')).not.toBeVisible();
  await page.locator('.scroll-page').evaluate((el) => el.scrollTo(0, 0));
  await page.screenshot({ path: 'test-results/today-mobile.png', fullPage: true });

  await page.getByRole('link', { name: '本月菜单', exact: true }).click();
  await expect(page.getByRole('navigation', { name: '主导航' }).getByRole('link')).toHaveCount(3);
  await expect(page.getByRole('link', { name: '菜单', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.locator('.month-summary')).toContainText('68');
  await expect(page.locator('.selected-day')).toContainText('香煎鸡腿饭');
  await expect(page.locator('.selected-day')).toContainText('番茄鸡蛋面');
  await expect(page.locator('.selected-day')).toContainText('田园时蔬沙拉');
  await page.locator('.scroll-page').evaluate((el) => el.scrollTo(0, 0));
  await page.screenshot({ path: 'test-results/month-mobile.png', fullPage: true });
  await page.reload();
  await expect(page.locator('.month-summary')).toContainText('68');
  await expect(page.locator('.selected-day')).toContainText('田园时蔬沙拉');
  await page.getByRole('button', { name: '上个月' }).click();
  await expect(page.locator('.month-summary')).toContainText('0');
  expect(errors).toEqual([]);
});

test('手机手动添加、编辑和移除菜品，支持新分类和图片上传', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: '添菜', exact: true }).click();
  await page.getByLabel('菜品名称').fill('家常番茄炒蛋');
  await page.getByLabel('菜品分类').fill('我的拿手菜');
  await page.getByLabel('单价（元 / 份）').fill('12.50');
  await page.getByLabel('具体配料').fill('番茄、鸡蛋、盐');
  await page.getByLabel('菜品介绍（选填）').fill('酸甜下饭的家常味道。');
  await page.getByRole('button', { name: '菜谱（选填）' }).click();
  await page.getByLabel('菜谱用料').fill('番茄 2 个\n鸡蛋 3 个');
  await page.getByLabel('菜谱做法').fill('1. 炒鸡蛋。\n2. 放入番茄炒出汁。');
  await page.locator('input[type=file]').setInputFiles({
    name: 'dish.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6iX8AAAAASUVORK5CYII=',
      'base64',
    ),
  });
  await expect(page.locator('.upload-preview img')).toBeVisible();
  await page.getByRole('button', { name: '加入菜单', exact: true }).click();
  await expect(page.getByRole('button', { name: '家常番茄炒蛋', exact: true })).toBeVisible();
  await page
    .getByRole('navigation', { name: '菜品大类' })
    .getByRole('button', { name: '我的拿手菜', exact: true })
    .click();
  await expect(page.locator('.menu-dish')).toHaveCount(1);
  await expect(page.locator('.menu-dish')).toContainText('12.50');
  await page.getByRole('button', { name: '查看家常番茄炒蛋的配料' }).click();
  const recipe = page.getByRole('region', { name: '菜品菜谱' });
  const materials = recipe.getByRole('region', { name: '用料' });
  const method = recipe.getByRole('region', { name: '做法' });
  await expect(materials.locator('p')).toHaveText('番茄 2 个\n鸡蛋 3 个');
  await expect(method.locator('p')).toHaveText('1. 炒鸡蛋。\n2. 放入番茄炒出汁。');
  await expect(method.getByRole('heading', { name: '做法' })).toHaveCSS('font-weight', '700');
  await page.getByRole('button', { name: '编辑菜品', exact: true }).click();
  await page.getByLabel('单价（元 / 份）').fill('16');
  await expect(page.getByLabel('菜谱做法')).toHaveValue('1. 炒鸡蛋。\n2. 放入番茄炒出汁。');
  await page.getByRole('button', { name: '粘贴全文' }).click();
  const pasted = '家常番茄炒蛋\n\n用料：番茄、鸡蛋\n做法：先炒蛋，再炒番茄。<小贴士>';
  await page.getByLabel('菜谱全文').fill(pasted);
  await page.getByRole('button', { name: '保存修改' }).click();
  await expect(page.locator('.menu-dish').first()).toContainText('16');
  await page.reload();
  await page
    .getByRole('navigation', { name: '菜品大类' })
    .getByRole('button', { name: '我的拿手菜', exact: true })
    .click();
  await expect(page.locator('.menu-dish')).toContainText('16');
  await page.getByRole('button', { name: '查看家常番茄炒蛋的配料' }).click();
  await expect(materials.locator('p')).toHaveText('番茄、鸡蛋');
  await expect(method.locator('p')).toHaveText('先炒蛋，再炒番茄。<小贴士>');
  await expect(method.locator('p')).toHaveCSS('white-space', 'pre-wrap');
  await page
    .getByRole('dialog', { name: '家常番茄炒蛋' })
    .getByRole('button', { name: '关闭弹窗' })
    .click();
  await page.locator('.meal-tabs').getByRole('button', { name: '午餐' }).click();
  await page.getByRole('button', { name: '添加家常番茄炒蛋一份' }).click();
  await page.getByRole('button', { name: '查看当前餐袋' }).click();
  const pocket = page.getByRole('dialog', { name: '午餐餐袋' });
  await pocket.getByRole('button', { name: '查看家常番茄炒蛋的菜品详情' }).click();
  await expect(method.locator('p')).toHaveText('先炒蛋，再炒番茄。<小贴士>');
  await page
    .getByRole('dialog', { name: '家常番茄炒蛋' })
    .getByRole('button', { name: '关闭弹窗' })
    .click();
  await pocket.getByRole('button', { name: '关闭弹窗' }).click();
  await page.getByRole('button', { name: '管理菜单', exact: true }).click();
  await page.getByRole('button', { name: '编辑家常番茄炒蛋' }).click();
  await expect(page.getByLabel('菜谱全文')).toHaveValue(pasted);
  await page.getByRole('button', { name: '删除菜品' }).click();
  await page.getByRole('button', { name: '确认', exact: true }).click();
  await expect(page.getByRole('button', { name: '家常番茄炒蛋', exact: true })).toHaveCount(0);
});

test('手机管理分类，顺序可保存并安全迁移被删除分类的菜品', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('./');
  const sidebar = page.getByRole('navigation', { name: '菜品大类' });
  const category = (name) => sidebar.getByRole('button', { name, exact: true });
  const manager = page.getByRole('dialog', { name: '管理菜品分类' });
  await category('主食饭面').click();
  await page.getByRole('button', { name: '管理菜单', exact: true }).click();
  await page.getByRole('button', { name: '管理分类', exact: true }).click();
  await expect(manager.getByRole('button', { name: '关闭弹窗' })).toBeInViewport({ ratio: 1 });
  await expect
    .poll(async () => {
      const bounds = await manager.boundingBox();
      return bounds.y + bounds.height;
    })
    .toBeLessThanOrEqual(page.viewportSize().height + 1);
  await page.screenshot({ path: 'test-results/category-management-phone.png' });
  await manager.getByLabel('新增分类名称').fill('晚茶');
  await manager.getByRole('button', { name: '添加', exact: true }).click();
  await expect(manager.getByRole('listitem', { name: '晚茶', exact: true })).toBeVisible();
  await manager.getByRole('button', { name: '上移家常荤菜' }).click();
  await expect(manager.getByRole('listitem').first()).toHaveAccessibleName('家常荤菜');
  await manager.getByRole('button', { name: '重命名主食饭面' }).click();
  await manager.getByLabel('新的分类名称').fill('饭团面点');
  await manager.getByRole('button', { name: '保存', exact: true }).click();
  await expect(manager.getByRole('listitem', { name: '饭团面点', exact: true })).toContainText(
    '3 道菜',
  );
  await manager.getByRole('button', { name: '关闭弹窗' }).click();
  await expect(category('饭团面点')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.menu-dish')).toHaveCount(3);
  await page.reload();
  await expect(sidebar.getByRole('button').nth(1)).toHaveText('家常荤菜');
  await expect(category('晚茶')).toBeVisible();
  await page.getByRole('button', { name: '管理菜单', exact: true }).click();
  await page.getByRole('button', { name: '管理分类', exact: true }).click();
  await manager.getByRole('button', { name: '删除分类饭团面点' }).click();
  const confirmation = page.getByRole('dialog', { name: '删除「饭团面点」分类？' });
  await expect(confirmation).toContainText('3 道菜会移到「未分类」');
  await confirmation.getByRole('button', { name: '确认', exact: true }).click();
  await expect(manager.getByRole('listitem', { name: '未分类', exact: true })).toContainText(
    '3 道菜',
  );
  await page.reload();
  await expect(category('饭团面点')).toHaveCount(0);
  await category('未分类').click();
  await expect(page.locator('.menu-dish')).toHaveCount(3);
});

test('窄屏没有横向溢出，搜索和月历跨月可用', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('./');
  await expect(page.getByRole('heading', { name: '好味菜单' })).toBeVisible();
  await page.getByRole('searchbox').fill('不存在的菜品');
  await expect(page.getByRole('heading', { name: '这里还没有菜品' })).toBeVisible();
  await page.getByRole('button', { name: '查看全部菜品' }).click();
  await expect(page.locator('.menu-dish')).toHaveCount(8);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('link', { name: '菜单', exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('link', { name: '本月菜单', exact: true }).click();
  const previousHeading = await page.locator('.calendar-heading h2').textContent();
  await page.getByRole('button', { name: '下个月' }).click();
  await expect(page.locator('.calendar-heading h2')).not.toHaveText(previousHeading);
  expect(await page.locator('.calendar-day').count()).toBeGreaterThanOrEqual(28);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/month-narrow.png', fullPage: true });
});

test('从月历选择其他日期点菜，记录只归属所选日期', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-18T10:00:00+08:00'));
  await page.goto('./#/month');
  await expect(page).toHaveURL(/#\/recipes\/month$/);
  await expect(page.locator('.calendar-heading')).toBeVisible();
  await page.getByRole('button', { name: '下个月' }).click();
  const dateLabel = await page.locator('.calendar-day').first().getAttribute('aria-label');
  const date = dateLabel.slice(0, 10);
  await page.locator('.calendar-day').first().click();
  await page.getByRole('button', { name: '为这一天点菜' }).click();
  await expect(page.getByRole('button', { name: '选择菜单日期' })).toHaveText('12月1日 · 星期二');
  await page.locator('.meal-picker').getByRole('button', { name: /晚餐/ }).click();
  await page.getByRole('button', { name: '添加香煎鸡腿饭一份' }).click();
  await page.getByRole('button', { name: '保存晚餐', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`date=${date}`));
  await expect(page.locator('.meal-card.dinner')).toContainText('香煎鸡腿饭');
  await expect(page.locator('.day-summary')).toContainText('当日安排');
  await page.getByRole('button', { name: '回到今日菜单' }).click();
  await expect(page.locator('.day-summary')).toContainText('0 / 3 餐');
  await page.getByRole('link', { name: '本月菜单', exact: true }).click();
  await expect(page.locator('.month-summary')).toContainText('28');
});
