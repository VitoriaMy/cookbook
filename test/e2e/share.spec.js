import { readFile } from 'node:fs/promises';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import { getTheme, THEME_STORAGE_KEY } from '../../src/domain/themes.js';
import { test, expect } from './fixtures.js';

async function expectDownload(page, sheet, link, themeId) {
  const preview = sheet.getByRole('img', { name: '点菜二维码' });
  await expect.poll(() => preview.evaluate((image) => image.naturalWidth)).toBe(880);
  const downloaded = page.waitForEvent('download');
  await sheet.getByRole('button', { name: '下载二维码' }).click();
  const download = await downloaded;
  expect(download.suggestedFilename()).toMatch(/^Twinkle-\d{4}-\d{2}-\d{2}-lunch\.png$/);
  const { data, width, height } = PNG.sync.read(await readFile(await download.path()));
  expect(data.subarray(0, 3).toString('hex')).toBe(getTheme(themeId).colors.canvas.slice(1));
  expect(jsQR(new Uint8ClampedArray(data), width, height)?.data).toBe(link);
}

test('分享同一餐可更新设置和下载主题二维码，访客使用原链接点菜', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('./');
  await page.getByRole('button', { name: '切换页面主题' }).click();
  const picker = page.getByRole('dialog', { name: '选一种餐桌心情' });
  await picker.getByRole('button', { name: '星星人', exact: true }).click();
  await picker.getByRole('button', { name: '完成' }).click();
  await page.getByRole('button', { name: '分享点菜' }).click();
  const sheet = page.getByRole('dialog', { name: '分享点菜' });
  await expect(sheet.getByRole('button', { name: '生成链接' })).toBeDisabled();
  await sheet.getByLabel('餐次').selectOption('lunch');
  await sheet.getByLabel('有效期').selectOption('30');
  await expect(sheet.getByLabel('分享主题')).toHaveValue('starfolk');
  await sheet.getByRole('button', { name: '生成链接' }).click();
  const field = sheet.getByRole('textbox', { name: '点菜链接' });
  await expect(field).toHaveValue(/#\/share\/[0-9a-f]{32}$/);
  await expect(sheet.getByText('有效至', { exact: false })).toBeVisible();
  const link = await field.inputValue();
  await expectDownload(page, sheet, link, 'starfolk');

  await sheet.getByRole('button', { name: '关闭弹窗' }).click();
  await page.getByRole('button', { name: '分享点菜' }).click();
  await sheet.getByLabel('餐次').selectOption('lunch');
  await expect(field).toHaveValue(link);
  await expect(sheet.getByLabel('有效期')).toHaveValue('30');
  const preview = sheet.getByRole('img', { name: '点菜二维码' });
  const originalPreview = await preview.getAttribute('src');
  await sheet.getByLabel('有效期').selectOption('120');
  await sheet.getByLabel('分享主题').selectOption('black-pink');
  await sheet.getByRole('button', { name: '更新设置' }).click();
  await expect(field).toHaveValue(link);
  await expect(preview).not.toHaveAttribute('src', originalPreview);
  await expectDownload(page, sheet, link, 'black-pink');

  await page.evaluate((key) => localStorage.setItem(key, 'sea'), THEME_STORAGE_KEY);
  const guestPreview = await page.context().newPage();
  await guestPreview.goto(link);
  await expect(guestPreview.getByRole('heading', { name: '一起点菜' })).toBeVisible();
  await expect(guestPreview.locator('html')).toHaveAttribute('data-theme', 'black-pink');
  expect(await guestPreview.evaluate((key) => localStorage.getItem(key), THEME_STORAGE_KEY)).toBe(
    'sea',
  );
  await guestPreview.getByRole('button', { name: '添加香煎鸡腿饭一份' }).click();
  await guestPreview.getByRole('button', { name: '提交点菜' }).click();
  await expect(guestPreview.getByRole('heading', { name: '点菜已提交' })).toBeVisible();
  await guestPreview.getByRole('link', { name: 'Twinkle，返回点菜' }).click();
  await expect(guestPreview.locator('html')).toHaveAttribute('data-theme', 'sea');
  await guestPreview.close();

  await sheet.getByRole('button', { name: '刷新并查看餐袋' }).click();
  const pocket = page.getByRole('dialog', { name: '午餐餐袋' });
  await expect(pocket).toContainText('香煎鸡腿饭');
  await expect(pocket.getByRole('button', { name: '保存这餐菜谱' })).toBeEnabled();
});
