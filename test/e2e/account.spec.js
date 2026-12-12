import { test, expect } from '@playwright/test';
import { DEMO_ACCOUNT } from '../../src/domain/account.js';
import { initialState, STORAGE_KEY, todayKey } from '../../src/domain/planner.js';

async function expectAvatarSize(avatars, diameter) {
  const sizes = await avatars.evaluateAll((elements) => {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    return elements.map((element) => {
      const box = element.getBoundingClientRect();
      const artwork = element.firstElementChild.getBoundingClientRect();
      return [box.width / rem, box.height / rem, artwork.width / rem, artwork.height / rem];
    });
  });
  expect(sizes.length).toBeGreaterThan(0);
  for (const [width, height, artworkWidth, artworkHeight] of sizes) {
    expect(width).toBeCloseTo(diameter, 2);
    expect(height).toBeCloseTo(diameter, 2);
    expect(Math.max(artworkWidth, artworkHeight)).toBeCloseTo(diameter - 0.5, 2);
  }
}

test('访客浏览，登录修改头像和昵称，刷新与退出后权限正确', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const state = initialState();
  state.plans[todayKey()] = { breakfast: { items: [{ ...state.dishes[0], qty: 1 }] } };
  state.ingredients = { pantry: [], shopping: [{ name: '牛奶', checked: false }] };
  await page.addInitScript(
    ({ key, state }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(state));
    },
    { key: STORAGE_KEY, state },
  );
  await page.goto('./');
  const guest = page.getByRole('button', { name: '未登录，点击登录' });
  await expect(guest.locator('.profile-avatar-guest')).toBeVisible();
  await expectAvatarSize(guest.locator('.profile-avatar'), 2);
  await expect(page.getByRole('button', { name: '添菜', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '添加香煎鸡腿饭一份' })).toHaveCount(0);
  await page.getByRole('button', { name: '查看香煎鸡腿饭的配料' }).click();
  const detail = page.getByRole('dialog', { name: '香煎鸡腿饭' });
  await expect(detail.getByRole('heading', { name: '具体配料' })).toBeVisible();
  await expect(detail.getByRole('button', { name: '加入餐袋' })).toHaveCount(0);
  await detail.getByRole('button', { name: '看好啦' }).click();

  const nav = page.getByRole('navigation', { name: '主导航' });
  await nav.getByRole('link', { name: '菜单', exact: true }).click();
  await expect(page.locator('.meal-card.breakfast')).toContainText('香煎鸡腿饭');
  await expect(page.getByRole('button', { name: '从早餐移除香煎鸡腿饭' })).toHaveCount(0);
  await nav.getByRole('link', { name: '食材', exact: true }).click();
  await expect(page.getByRole('button', { name: '番茄', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: /^买菜清单/ }).click();
  const milk = page.getByRole('checkbox', { name: '牛奶' });
  await expect(milk).toBeDisabled();
  await expect(page.getByRole('button', { name: '全部删除' })).toHaveCount(0);

  await guest.click();
  const login = page.getByRole('dialog', { name: '登录', exact: true });
  await login.getByLabel('账号').fill(DEMO_ACCOUNT.username);
  await login.getByLabel('密码').fill('incorrect');
  await login.getByRole('button', { name: '登录', exact: true }).click();
  await expect(login.getByRole('alert')).toHaveText('账号或密码不正确');
  await login.getByLabel('密码').fill(DEMO_ACCOUNT.password);
  await login.getByRole('button', { name: '登录', exact: true }).click();
  await expect(login).toBeHidden();
  await expect(milk).toBeEnabled();
  await milk.click();
  await expect(milk).toBeChecked();

  await page.getByRole('button', { name: /编辑个人资料/ }).click();
  const profile = page.getByRole('dialog', { name: '个人资料' });
  await profile.getByLabel('昵称').fill('星星厨师');
  await profile.getByRole('button', { name: '星星人', exact: true }).click();
  await expectAvatarSize(profile.locator('.profile-avatar'), 2.25);
  await page.setViewportSize({ width: 568, height: 320 });
  await expect(profile.getByRole('button', { name: '保存资料' })).toBeInViewport({ ratio: 1 });
  await expectAvatarSize(profile.locator('.profile-avatar'), 2.25);
  await page.screenshot({ path: 'test-results/account-profile-landscape.png' });
  await profile.getByRole('button', { name: '保存资料' }).click();
  const editor = page.getByRole('button', { name: '编辑个人资料 · 星星厨师' });
  await expect(editor.locator('img')).toHaveAttribute('src', /brand-boba\.webp$/);
  await expectAvatarSize(editor.locator('.profile-avatar'), 2);

  await page.setViewportSize({ width: 320, height: 568 });
  await page.reload();
  await expect(editor).toBeVisible();
  await expectAvatarSize(editor.locator('.profile-avatar'), 2);
  await editor.click();
  await expect(profile.getByLabel('昵称')).toHaveValue('星星厨师');
  await expect(profile.getByRole('button', { name: '星星人', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await profile.getByRole('button', { name: '退出登录' }).click();
  await expect(guest).toBeVisible();
  await expect(milk).toBeChecked();
  await expect(milk).toBeDisabled();
  await nav.getByRole('link', { name: '点菜', exact: true }).click();
  await expect(page.getByRole('button', { name: '添菜', exact: true })).toHaveCount(0);
});
