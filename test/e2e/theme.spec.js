import { test, expect } from '@playwright/test';
import { THEMES, getTheme, THEME_STORAGE_KEY } from '../../src/domain/themes.js';

function rgb(hex) {
  return `rgb(${[1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)).join(', ')})`;
}

async function expectNavSelection(nav, name, palette) {
  const active = nav.getByRole('link', { name, exact: true });
  const idle = nav.locator('.app-nav-link:not([aria-current])').first();
  await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
  await expect(active).toHaveAttribute('aria-current', 'page');
  await expect(active).toHaveCSS('color', rgb(palette['accent-strong']));
  await expect(active.locator('.app-nav-icon')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(idle).toHaveCSS('color', rgb(palette.muted));
  await expect(idle.locator('.app-nav-icon')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');

  const activeSize = await active
    .locator('.app-icon')
    .evaluate((icon) => parseFloat(getComputedStyle(icon).width));
  const idleSize = await idle
    .locator('.app-icon')
    .evaluate((icon) => parseFloat(getComputedStyle(icon).width));
  const frameSize = await active
    .locator('.app-nav-icon')
    .evaluate((frame) => parseFloat(getComputedStyle(frame).height));
  expect(activeSize).toBeCloseTo(idleSize * 1.25, 1);
  expect(activeSize).toBeLessThanOrEqual(frameSize);

  const offsets = await nav.getByRole('link').evaluateAll((links) =>
    links.map((link) => {
      const target = link.getBoundingClientRect();
      const icon = link.querySelector('.app-nav-icon > .app-icon').getBoundingClientRect();
      const label = link.querySelector('.app-nav-label').getBoundingClientRect();
      const centerX = (Math.min(icon.left, label.left) + Math.max(icon.right, label.right)) / 2;
      const centerY = (Math.min(icon.top, label.top) + Math.max(icon.bottom, label.bottom)) / 2;
      return {
        horizontal: Math.abs(centerX - (target.left + target.width / 2)),
        vertical: Math.abs(centerY - (target.top + target.height / 2)),
      };
    }),
  );
  for (const { horizontal, vertical } of offsets) {
    expect(horizontal).toBeLessThanOrEqual(1);
    expect(vertical).toBeLessThanOrEqual(1);
  }
}

for (const item of THEMES) {
  test(`内置主题 ${item.name}：切换、刷新恢复、跨页和弹层一致`, async ({ page }) => {
    const palette = getTheme(item.id).colors;
    const wordmark = page.locator('.brand-wordmark');
    await page.setViewportSize(
      item.id === 'night' ? { width: 768, height: 1024 } : { width: 320, height: 568 },
    );
    await page.goto('./');
    await page.getByRole('button', { name: '添加香煎鸡腿饭一份' }).click();
    await page.locator('.meal-picker').getByRole('button', { name: /早餐/ }).click();
    await expect(page.locator('.pocket-summary')).toContainText('1份');
    await page.getByRole('button', { name: '切换页面主题' }).click();
    const dialog = page.getByRole('dialog', { name: '选一种餐桌心情' });
    await dialog.getByRole('button', { name: item.name, exact: true }).click();
    await expect(dialog.getByRole('button', { name: item.name, exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.locator('html')).toHaveAttribute('data-theme', item.id);
    await expect(page.locator('.app-sheet').last()).toHaveCSS(
      'background-color',
      rgb(palette.surface),
    );
    await page.screenshot({ path: `test-results/theme-${item.id}-picker.png` });
    await dialog.getByRole('button', { name: '完成', exact: true }).click();
    await expect(page.locator('.phone-shell')).toHaveCSS('background-color', rgb(palette.paper));
    await expect(page.locator('.pocket-summary')).toContainText('1份');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', item.id);
    await expect(page.locator('.menu-dish')).toHaveCount(8);
    const nav = page.getByRole('navigation', { name: '主导航' });
    await expectNavSelection(nav, '点菜', palette);
    if (item.artwork) {
      const menuHeading = page.getByRole('heading', { name: '好味菜单', level: 1 });
      await expect(menuHeading).toBeInViewport();
      await expect(menuHeading).toHaveCSS('font-family', /Xiaolai/);
      await expect(wordmark).toHaveCSS('font-family', /Xiaolai/);
      expect(
        await menuHeading.evaluate(async (heading) => {
          const fonts = await document.fonts.load(
            '16px "Xiaolai"',
            `${heading.textContent} Twinkle`,
          );
          return fonts.some((font) => font.status === 'loaded');
        }),
      ).toBe(true);
      const navIcons = nav.locator('img');
      await expect(navIcons).toHaveCount(3);
      await expect(navIcons.nth(0)).toHaveAttribute('src', /brand-boba\.webp$/);
      await expect(navIcons.nth(1)).toHaveAttribute('src', /nav-recipes-idle\.webp$/);
      await expect(navIcons.nth(2)).toHaveAttribute('src', /nav-ingredients-idle\.webp$/);
      const orderImages = page.locator('.theme-icon-art > img');
      await expect
        .poll(() => orderImages.evaluateAll((icons) => icons.every((img) => img.naturalWidth > 0)))
        .toBe(true);
      const orderIcons = await page
        .locator('main .theme-icon-art > img:visible')
        .evaluateAll((icons) => icons.map((icon) => icon.src));
      expect(new Set(orderIcons).size).toBe(orderIcons.length);
      await expect(page.locator('.theme-icon-art svg')).toHaveCount(0);
      await expect(navIcons.first()).toHaveCSS('object-fit', 'contain');
      await expect(
        page.getByRole('button', { name: '添加香煎鸡腿饭一份' }).locator('svg'),
      ).toBeVisible();
      await page.screenshot({ path: 'test-results/theme-starfolk-order-phone.png' });
      await page.setViewportSize({ width: 768, height: 1024 });
      await expect(menuHeading).toBeInViewport();
      await page.screenshot({ path: 'test-results/theme-starfolk-order-tablet.png' });
      await page.setViewportSize({ width: 1024, height: 768 });
      const pocket = page.getByRole('complementary', { name: '当前餐袋' });
      await expect(pocket.locator('.bag-icon img')).toBeInViewport({ ratio: 1 });
      await page.screenshot({ path: 'test-results/theme-starfolk-tablet-landscape.png' });
      await page.setViewportSize({ width: 568, height: 320 });
      await expect(nav.locator('.app-nav-items')).toHaveCSS('flex-direction', 'column');
      await expectNavSelection(nav, '点菜', palette);
      await expect(navIcons.first()).toBeInViewport({ ratio: 1 });
      const mealButtons = page.locator('.meal-tabs > button');
      await expect(mealButtons.first()).toHaveCSS('white-space', 'nowrap');
      expect(
        await mealButtons.evaluateAll((buttons) =>
          buttons.every((button) => button.scrollWidth <= button.clientWidth + 1),
        ),
      ).toBe(true);
      await page.screenshot({ path: 'test-results/theme-starfolk-order-landscape.png' });
      await page.setViewportSize({ width: 500, height: 360 });
      await expect(nav.locator('.app-nav-items')).toHaveCSS('flex-direction', 'row');
      await expect(nav.locator('.app-nav-content').first()).toHaveCSS('flex-direction', 'row');
      await expectNavSelection(nav, '点菜', palette);
      await page.setViewportSize({ width: 320, height: 568 });
    }
    expect(await page.evaluate((key) => localStorage.getItem(key), THEME_STORAGE_KEY)).toBe(
      item.id,
    );
    await page.locator('.meal-tabs').getByRole('button', { name: /早餐/ }).click();
    await expect(page.locator('.pocket-summary')).toContainText('1份');
    await page.getByRole('button', { name: '保存早餐', exact: true }).click();
    await expect(page.locator('.meal-card.breakfast')).toContainText('香煎鸡腿饭');
    await expect(page.locator('.meal-card-body').first()).toHaveCSS(
      'background-color',
      rgb(palette.surface),
    );
    await page.getByRole('button', { name: '选择菜谱日期' }).click();
    await expect(page.locator('.van-calendar')).toBeVisible();
    await expect(page.locator('.van-calendar')).toHaveCSS('background-color', rgb(palette.surface));
    await page
      .getByRole('dialog', { name: '选择菜谱日期' })
      .getByRole('button', { name: '关闭弹窗' })
      .click();
    await page.getByRole('link', { name: '本月菜谱', exact: true }).click();
    await expect(page.locator('.calendar-card')).toHaveCSS(
      'background-color',
      rgb(palette.surface),
    );
    await expect(page.locator('.selected-day')).toContainText('香煎鸡腿饭');
    await expectNavSelection(nav, '菜谱', palette);
    await page.screenshot({ path: `test-results/theme-${item.id}-month.png` });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    if (item.artwork) {
      const recipesLink = page.getByRole('link', { name: '菜谱', exact: true });
      await expect(recipesLink).toHaveAttribute('aria-current', 'page');
      const selectedIcon = recipesLink.locator('.app-nav-icon');
      await expect(selectedIcon.locator('img')).toHaveAttribute('src', /brand-boba\.webp$/);
      const idleOrder = page.getByRole('link', { name: '点菜', exact: true }).locator('img');
      await expect(idleOrder).toHaveAttribute('src', /nav-order-idle\.webp$/);
      await expect.poll(() => idleOrder.evaluate((icon) => icon.naturalWidth)).toBeGreaterThan(0);
      await selectedIcon.locator('img').dispatchEvent('error');
      await expect(selectedIcon.locator('img')).toHaveCount(0);
      await expect(selectedIcon.locator('svg')).toBeVisible();
      await expect(selectedIcon).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await page.getByRole('link', { name: '食材', exact: true }).click();
      await expect(
        page.getByRole('link', { name: '食材', exact: true }).locator('img'),
      ).toHaveAttribute('src', /brand-boba\.webp$/);
      await page.getByRole('button', { name: '切换页面主题' }).click();
      await dialog.getByRole('button', { name: '松间绿', exact: true }).click();
      await dialog.getByRole('button', { name: '完成', exact: true }).click();
      await expect(page.getByRole('navigation', { name: '主导航' }).locator('svg')).toHaveCount(3);
      await expect(page.getByRole('navigation', { name: '主导航' }).locator('img')).toHaveCount(0);
      await expect(page.locator('body')).not.toHaveCSS('font-family', /Xiaolai/);
      await expect(wordmark).toHaveCSS('font-family', /Gochi Hand/);
    }
  });
}
