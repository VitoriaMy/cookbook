import { test, expect } from './fixtures.js';

test('分享点菜弹窗生成有效期链接，预览提交后可刷新餐袋', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('./');
  await page.getByRole('button', { name: '分享点菜' }).click();
  const sheet = page.getByRole('dialog', { name: '分享点菜' });
  await expect(sheet.getByRole('button', { name: '生成链接' })).toBeDisabled();
  await sheet.getByLabel('餐次').selectOption('lunch');
  await sheet.getByLabel('有效期').selectOption('30');
  await sheet.getByRole('button', { name: '生成链接' }).click();
  const field = sheet.getByRole('textbox', { name: '点菜链接' });
  await expect(field).toHaveValue(/#\/share\/[0-9a-f]{32}$/);
  await expect(sheet.getByText('有效至', { exact: false })).toBeVisible();
  const link = await field.inputValue();

  const guestPreview = await page.context().newPage();
  await guestPreview.goto(link);
  await expect(guestPreview.getByRole('heading', { name: '一起点菜' })).toBeVisible();
  await guestPreview.getByRole('button', { name: '添加香煎鸡腿饭一份' }).click();
  await guestPreview.getByRole('button', { name: '提交点菜' }).click();
  await expect(guestPreview.getByRole('heading', { name: '点菜已提交' })).toBeVisible();
  await guestPreview.close();

  await sheet.getByRole('button', { name: '刷新并查看餐袋' }).click();
  const pocket = page.getByRole('dialog', { name: '午餐餐袋' });
  await expect(pocket).toContainText('香煎鸡腿饭');
  await expect(pocket.getByRole('button', { name: '保存这餐菜谱' })).toBeEnabled();
});
