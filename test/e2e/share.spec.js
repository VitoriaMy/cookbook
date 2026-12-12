import { readFile } from 'node:fs/promises';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import { SESSION_KEY } from '../../src/api/session.js';
import { getTheme, THEME_STORAGE_KEY } from '../../src/domain/themes.js';
import { test, expect } from './fixtures.js';

function localMinute(offset) {
  const date = new Date(Date.now() + offset);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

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

test('在餐袋分享和截止点餐，访客只能编辑自己的点菜', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('./');
  await page.getByRole('button', { name: '切换页面主题' }).click();
  const picker = page.getByRole('dialog', { name: '选一种餐桌心情' });
  await picker.getByRole('button', { name: '星星人', exact: true }).click();
  await picker.getByRole('button', { name: '完成' }).click();
  const sheet = page.getByRole('dialog', { name: '分享点菜' });
  await page.locator('.meal-tabs').getByRole('button', { name: '午餐' }).click();
  await page.getByRole('button', { name: '添加香煎鸡腿饭一份' }).click();
  await page.getByRole('button', { name: '查看当前餐袋' }).click();
  const pocket = page.getByRole('dialog', { name: '午餐餐袋' });
  await expect(pocket.getByRole('button', { name: '截止点餐' })).toHaveCount(0);
  await pocket.getByRole('button', { name: '分享点菜' }).click();
  await expect(sheet.getByLabel('分享主题')).toHaveCount(0);
  await expect(sheet.getByLabel('餐次', { exact: true })).toHaveCount(0);
  await expect(sheet.getByRole('img', { name: '点菜二维码' })).toBeVisible();
  const cutoff = sheet.getByLabel('点餐截止时间');
  const update = sheet.getByRole('button', { name: '更新截止时间' });
  const firstDeadline = localMinute(60 * 60_000);
  await cutoff.fill(firstDeadline);
  await update.click();
  await expect(update).toBeDisabled();
  const field = sheet.getByRole('textbox', { name: '点菜链接' });
  await expect(field).toHaveValue(/#\/share\/[0-9a-f]{32}$/);
  await expect(sheet.getByText('点餐截止于', { exact: false })).toBeVisible();
  const link = await field.inputValue();
  await expectDownload(page, sheet, link, 'starfolk');

  await sheet.getByRole('button', { name: '取消', exact: true }).click();
  await expect(sheet).toBeHidden();
  await expect(pocket.getByRole('button', { name: '截止点餐' })).toBeVisible();
  await expect(pocket.getByRole('button', { name: '截止后保存' })).toBeDisabled();
  await pocket.getByRole('button', { name: '关闭弹窗' }).click();
  await page.getByRole('button', { name: '切换页面主题' }).click();
  await picker.getByRole('button', { name: '黑粉', exact: true }).click();
  await picker.getByRole('button', { name: '完成' }).click();
  await page.getByRole('button', { name: '查看当前餐袋' }).click();
  await pocket.getByRole('button', { name: '分享点菜' }).click();
  await expect(field).toHaveValue(link);
  await expect(cutoff).toHaveValue(firstDeadline);
  await cutoff.fill(localMinute(3 * 60 * 60_000));
  await update.click();
  await expect(update).toBeDisabled();
  await expect(field).toHaveValue(link);
  await expectDownload(page, sheet, link, 'black-pink');

  const ownerSession = await page.evaluate((key) => localStorage.getItem(key), SESSION_KEY);
  await sheet.getByRole('button', { name: '取消', exact: true }).click();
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
  const guestRecords = guestPreview.getByRole('region', { name: '共享餐袋' });
  await expect(guestRecords).toContainText('香煎鸡腿饭 × 3');
  await guestRecords.getByText('按点菜人查看').click();
  await expect(guestRecords.getByText('访客 1')).toBeVisible();

  const otherGuest = await page.context().newPage();
  await otherGuest.addInitScript(
    (key) => localStorage.removeItem(key),
    `twinkle-share-guest-v1:${link.split('/').at(-1)}`,
  );
  await otherGuest.goto(link);
  await expect(otherGuest.getByRole('region', { name: '共享餐袋' })).toContainText(
    '香煎鸡腿饭 × 3',
  );
  await expect(otherGuest.getByRole('button', { name: '减少香煎鸡腿饭一份' })).toHaveCount(0);
  await otherGuest.close();

  await guestPreview.evaluate(
    ([key, token]) => localStorage.setItem(key, token),
    [SESSION_KEY, ownerSession],
  );
  await pocket.getByRole('button', { name: '刷新餐袋' }).click();
  const visitors = pocket.getByRole('region', { name: '访客点菜' });
  await expect(visitors).toContainText('香煎鸡腿饭');
  await expect(visitors).toContainText('2 份');
  await expect(visitors.getByRole('button', { name: '减少香煎鸡腿饭一份' })).toHaveCount(0);
  await expect(pocket.locator('.pocket-sheet-footer .price')).toHaveText('¥84');
  await pocket.getByRole('button', { name: '截止点餐' }).click();
  await page.getByRole('button', { name: '确认', exact: true }).click();
  await expect(pocket.getByText('点餐已截止')).toBeVisible();
  await expect(pocket.getByRole('button', { name: '保存这餐菜谱' })).toBeEnabled();
  await expect(pocket.locator('.pocket-sheet-footer .price')).toHaveText('¥84');
  await guestPreview.reload();
  await expect(guestPreview.getByText('本餐已结束点菜')).toBeVisible();
  await expect(guestRecords).toContainText('香煎鸡腿饭 × 3');
  await expect(guestPreview.getByRole('button', { name: '保存我的点菜' })).toHaveCount(0);
  await guestPreview.close();
});

test('点餐页在截止后自动变为只读，刷新仍可打开原链接', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-12T12:00:00+08:00') });
  await page.goto('./');
  await expect(page.getByRole('button', { name: '添菜' })).toBeVisible();
  const token = await page.evaluate(async (sessionKey) => {
    const response = await fetch(new URL('api/shared-orders', window.location.href), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${localStorage.getItem(sessionKey)}`,
      },
      body: JSON.stringify({
        date: '2026-12-12',
        meal: 'lunch',
        deadlineAt: Date.now() + 20_000,
      }),
    });
    return (await response.json()).data.token;
  }, SESSION_KEY);
  const link = `./#/share/${token}`;
  await page.goto(link);
  await page.getByRole('button', { name: '添加香煎鸡腿饭一份' }).click();
  await page.getByRole('button', { name: '保存我的点菜' }).click();
  await expect(page.getByText('我的点菜已保存')).toBeVisible();

  await page.clock.fastForward(25_000);
  await expect(page.getByText('本餐已结束点菜')).toBeVisible();
  await expect(page.getByRole('button', { name: '保存我的点菜' })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('region', { name: '共享餐袋' })).toContainText('香煎鸡腿饭 × 1');
});
