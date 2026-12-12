import { readFile } from 'node:fs/promises';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import { SESSION_KEY } from '../../src/api/session.js';
import { getTheme, THEME_STORAGE_KEY } from '../../src/domain/themes.js';
import { test, expect } from './fixtures.js';

async function expectDownload(page, sheet, link, themeId) {
  const preview = sheet.getByRole('img', { name: '点菜二维码' });
  await expect.poll(() => preview.evaluate((image) => image.naturalWidth)).toBe(880);
  const downloaded = page.waitForEvent('download');
  await sheet.getByRole('button', { name: '保存', exact: true }).click();
  const download = await downloaded;
  expect(download.suggestedFilename()).toMatch(/^Twinkle-\d{4}-\d{2}-\d{2}-lunch\.png$/);
  const { data, width, height } = PNG.sync.read(await readFile(await download.path()));
  expect(data.subarray(0, 3).toString('hex')).toBe(getTheme(themeId).colors.canvas.slice(1));
  const code = jsQR(new Uint8ClampedArray(data), width, height);
  expect(code?.data).toBe(link);
  const { topLeftCorner, bottomRightCorner } = code.location;
  const x = Math.round((topLeftCorner.x + bottomRightCorner.x) / 2);
  const y = Math.round((topLeftCorner.y + bottomRightCorner.y) / 2);
  const center = data.subarray((y * width + x - 10) * 4, (y * width + x + 10) * 4);
  const hasColor = center.some((_, index) => {
    if (index % 4) return false;
    const channels = center.subarray(index, index + 3);
    return Math.max(...channels) > 75 && Math.max(...channels) - Math.min(...channels) > 24;
  });
  expect(hasColor).toBe(true);
}

test('直接预览并保存当前主题的二维码，同一餐换主题和有效期后链接不变', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('./');
  await page.getByRole('button', { name: '切换页面主题' }).click();
  const picker = page.getByRole('dialog', { name: '选一种餐桌心情' });
  await picker.getByRole('button', { name: '星星人', exact: true }).click();
  await picker.getByRole('button', { name: '完成' }).click();
  await page.getByRole('button', { name: '分享点菜' }).click();
  const sheet = page.getByRole('dialog', { name: '分享点菜' });
  await expect(sheet.getByRole('button', { name: '保存', exact: true })).toBeDisabled();
  await sheet.getByRole('button', { name: '取消', exact: true }).click();
  await expect(sheet).toBeHidden();
  await page.locator('.meal-tabs').getByRole('button', { name: '午餐' }).click();
  await page.getByRole('button', { name: '分享点菜' }).click();
  await expect(sheet.getByLabel('分享主题')).toHaveCount(0);
  await expect(sheet.getByRole('img', { name: '点菜二维码' })).toBeVisible();
  await sheet.getByLabel('有效期').selectOption('30');
  await expect(sheet.getByLabel('有效期')).toHaveValue('30');
  const field = sheet.getByRole('textbox', { name: '点菜链接' });
  await expect(field).toHaveValue(/#\/share\/[0-9a-f]{32}$/);
  await expect(sheet.getByText('有效至', { exact: false })).toBeVisible();
  const link = await field.inputValue();
  await expectDownload(page, sheet, link, 'starfolk');

  await sheet.getByRole('button', { name: '取消', exact: true }).click();
  await expect(sheet).toBeHidden();
  await page.getByRole('button', { name: '切换页面主题' }).click();
  await picker.getByRole('button', { name: '黑粉', exact: true }).click();
  await picker.getByRole('button', { name: '完成' }).click();
  await page.getByRole('button', { name: '分享点菜' }).click();
  await expect(field).toHaveValue(link);
  await expect(sheet.getByLabel('有效期')).toHaveValue('30');
  await sheet.getByLabel('有效期').selectOption('120');
  await expect(sheet.getByLabel('有效期')).toHaveValue('120');
  await expect(field).toHaveValue(link);
  await expectDownload(page, sheet, link, 'black-pink');

  const ownerSession = await page.evaluate((key) => localStorage.getItem(key), SESSION_KEY);
  await sheet.getByRole('button', { name: '查看共享点菜' }).click();
  await expect(page.getByRole('button', { name: '结束点菜' })).toBeVisible();
  await page.evaluate((key) => localStorage.setItem(key, 'sea'), THEME_STORAGE_KEY);
  const guestPreview = await page.context().newPage();
  await guestPreview.addInitScript((key) => localStorage.removeItem(key), SESSION_KEY);
  await guestPreview.goto(link);
  await expect(guestPreview.getByRole('heading', { name: '一起点菜' })).toBeVisible();
  await expect(guestPreview.getByRole('navigation')).toHaveCount(0);
  await expect(guestPreview.getByRole('button', { name: '切换页面主题' })).toHaveCount(0);
  await expect(guestPreview.getByRole('button', { name: '结束点菜' })).toHaveCount(0);
  await expect(guestPreview.locator('html')).toHaveAttribute('data-theme', 'black-pink');
  expect(await guestPreview.evaluate((key) => localStorage.getItem(key), THEME_STORAGE_KEY)).toBe(
    'sea',
  );
  await guestPreview.getByRole('button', { name: '添加香煎鸡腿饭一份' }).click();
  await guestPreview.getByRole('button', { name: '保存我的点菜' }).click();
  await expect(guestPreview.getByText('我的点菜已保存')).toBeVisible();
  await guestPreview.reload();
  await expect(guestPreview.getByRole('button', { name: '减少香煎鸡腿饭一份' })).toBeVisible();
  await guestPreview.getByRole('button', { name: '添加香煎鸡腿饭一份' }).click();
  await guestPreview.getByRole('button', { name: '保存我的点菜' }).click();
  const guestRecords = guestPreview.getByRole('region', { name: '全部点菜记录' });
  await expect(guestRecords).toContainText('香煎鸡腿饭 × 2');

  const otherGuest = await page.context().newPage();
  await otherGuest.addInitScript(
    (key) => localStorage.removeItem(key),
    `twinkle-share-guest-v1:${link.split('/').at(-1)}`,
  );
  await otherGuest.goto(link);
  await expect(otherGuest.getByRole('region', { name: '全部点菜记录' })).toContainText(
    '香煎鸡腿饭 × 2',
  );
  await expect(otherGuest.getByRole('button', { name: '减少香煎鸡腿饭一份' })).toHaveCount(0);
  await otherGuest.close();

  await page.evaluate(
    ([key, token]) => localStorage.setItem(key, token),
    [SESSION_KEY, ownerSession],
  );
  await page.getByRole('button', { name: '刷新记录' }).click();
  await expect(page.getByRole('region', { name: '全部点菜记录' })).toContainText('香煎鸡腿饭 × 2');
  await page.getByRole('button', { name: '结束点菜' }).click();
  await page.getByRole('button', { name: '确认', exact: true }).click();
  await expect(page.getByText('本餐已结束点菜')).toBeVisible();
  await guestPreview.reload();
  await expect(guestPreview.getByText('本餐已结束点菜')).toBeVisible();
  await expect(guestPreview.getByRole('button', { name: '保存我的点菜' })).toHaveCount(0);
  await guestPreview.close();

  await page.evaluate(
    ([key, token]) => localStorage.setItem(key, token),
    [SESSION_KEY, ownerSession],
  );
  await page.goBack();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'black-pink');
  await page.getByRole('button', { name: '查看当前餐袋' }).click();
  const pocket = page.getByRole('dialog', { name: '午餐餐袋' });
  await expect(pocket).toContainText('香煎鸡腿饭');
  await expect(pocket.getByRole('button', { name: '保存这餐菜谱' })).toBeEnabled();
});
