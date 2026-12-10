import { test, expect } from '@playwright/test';
import { THEMES, getTheme, THEME_STORAGE_KEY } from '../../src/domain/themes.js';

function rgb(hex) {
  return `rgb(${[1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)).join(', ')})`;
}

for (const item of THEMES) {
  test(`内置主题 ${item.name}：切换、刷新恢复、跨页和弹层一致`, async ({ page }) => {
    const palette = getTheme(item.id).colors;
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
    if (item.artwork) {
      const art = page.locator('.theme-hero-art');
      await expect(art).toBeVisible();
      await expect.poll(() => art.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
      const navIcons = page.getByRole('tablist').locator('img');
      await expect(navIcons).toHaveCount(3);
      await expect
        .poll(() => navIcons.evaluateAll((icons) => icons.every((img) => img.naturalWidth > 0)))
        .toBe(true);
      const orderIcons = await page
        .locator('.theme-icon-art')
        .evaluateAll((icons) => icons.map((icon) => icon.querySelector('img').src));
      expect(new Set(orderIcons).size).toBe(orderIcons.length);
      const selectedIcon = page
        .getByRole('tab', { name: '点菜', selected: true })
        .locator('.van-tabbar-item__icon');
      await expect(selectedIcon).toHaveCSS('background-color', rgb(palette.hero));
      await expect(navIcons.first()).toHaveCSS('object-fit', 'contain');
      await expect(
        page.getByRole('button', { name: '添加香煎鸡腿饭一份' }).locator('svg'),
      ).toBeVisible();
      await expect(page.locator('.order-hero')).toHaveCSS('display', 'grid');
      await page.screenshot({ path: 'test-results/theme-starfolk-order-phone.png' });
      await page.setViewportSize({ width: 768, height: 1024 });
      await expect(art).toBeInViewport();
      await page.screenshot({ path: 'test-results/theme-starfolk-order-tablet.png' });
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
    await page.locator('.van-popup__close-icon').click();
    await page.getByRole('tab', { name: '本月菜谱' }).click();
    await expect(page.locator('.calendar-card')).toHaveCSS(
      'background-color',
      rgb(palette.surface),
    );
    await expect(page.locator('.selected-day')).toContainText('香煎鸡腿饭');
    await page.screenshot({ path: `test-results/theme-${item.id}-month.png` });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    if (item.artwork) {
      const selectedIcon = page
        .getByRole('tab', { name: '本月菜谱', selected: true })
        .locator('.van-tabbar-item__icon');
      await expect(selectedIcon).toHaveCSS('background-color', rgb(palette.hero));
      await expect(
        page.getByRole('tab', { name: '点菜', selected: false }).locator('.van-tabbar-item__icon'),
      ).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await selectedIcon.locator('img').dispatchEvent('error');
      await expect(selectedIcon.locator('img')).toHaveCount(0);
      await expect(selectedIcon.locator('svg')).toBeVisible();
      await expect(selectedIcon).toHaveCSS('background-color', rgb(palette.hero));
      await page.getByRole('button', { name: '切换页面主题' }).click();
      await dialog.getByRole('button', { name: '松间绿', exact: true }).click();
      await dialog.getByRole('button', { name: '完成', exact: true }).click();
      await expect(page.getByRole('tablist').locator('svg')).toHaveCount(3);
      await expect(page.getByRole('tablist').locator('img')).toHaveCount(0);
    }
  });
}
