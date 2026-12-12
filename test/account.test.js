import { beforeEach, expect, test } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { accountApi } from '../src/api/account';
import { ingredientsApi } from '../src/api/ingredients';
import { menuApi } from '../src/api/menu';
import { plannerApi } from '../src/api/planner';
import { saveSession, sessionToken } from '../src/api/session';
import { DEMO_ACCOUNT, DEFAULT_PROFILE } from '../src/domain/account';
import { useAccountStore } from '../src/stores/account';

beforeEach(() => setActivePinia(createPinia()));

test('访客可读菜单、菜谱和食材，但直接调用修改接口也会被拒绝', async () => {
  await expect(menuApi.snapshot()).resolves.toHaveProperty('dishes');
  await expect(plannerApi.list()).resolves.toHaveProperty('plans');
  await expect(ingredientsApi.list()).resolves.toHaveProperty('shopping');
  await expect(menuApi.changeCategory({ type: 'add', name: '下午茶' })).rejects.toMatchObject({
    status: 401,
  });
  await expect(plannerApi.adjust('2026-12-10', 'lunch', 'd1', 1)).rejects.toMatchObject({
    status: 401,
  });
  await expect(ingredientsApi.add('番茄')).rejects.toMatchObject({ status: 401 });
  await expect(accountApi.update(DEFAULT_PROFILE)).rejects.toMatchObject({ status: 401 });
});

test('登录后可以修改资料，刷新还原，退出使旧会话失效并保留资料', async () => {
  const account = useAccountStore();
  await expect(account.logIn({ ...DEMO_ACCOUNT, password: 'incorrect' })).rejects.toThrow(
    '账号或密码不正确',
  );
  expect(account.isSignedIn).toBe(false);
  await account.logIn(DEMO_ACCOUNT);
  expect(account.profile).toEqual(DEFAULT_PROFILE);
  await expect(account.update({ nickname: 'Twinkle', avatar: 'invalid' })).rejects.toThrow(
    '备选头像',
  );
  await expect(account.update({ nickname: '   ', avatar: 'starfolk' })).rejects.toThrow('昵称');
  await account.update({ nickname: '  星星厨师  ', avatar: 'starfolk' });
  await ingredientsApi.add('番茄');
  const token = sessionToken();

  setActivePinia(createPinia());
  const reloaded = useAccountStore();
  await reloaded.restore();
  expect(reloaded.profile).toEqual({ nickname: '星星厨师', avatar: 'starfolk' });
  await reloaded.logOut();
  expect(reloaded.isSignedIn).toBe(false);
  expect(sessionToken()).toBe('');
  saveSession(token);
  await expect(ingredientsApi.remove('番茄')).rejects.toMatchObject({ status: 401 });
  await reloaded.restore();
  expect(sessionToken()).toBe('');
  expect((await ingredientsApi.list()).shopping).toEqual([{ name: '番茄', checked: false }]);

  await reloaded.logIn(DEMO_ACCOUNT);
  expect(reloaded.profile).toEqual({ nickname: '星星厨师', avatar: 'starfolk' });
});
