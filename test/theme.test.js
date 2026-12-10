import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useThemeStore } from '../src/stores/theme';
import { THEME_STORAGE_KEY } from '../src/domain/themes';

beforeEach(() => setActivePinia(createPinia()));
afterEach(() => {
  vi.restoreAllMocks();
  document.documentElement.removeAttribute('style');
  delete document.documentElement.dataset.theme;
});

describe('主题偏好', () => {
  it('恢复已保存主题，并同步全局配色和浏览器色彩模式', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'night');
    const store = useThemeStore();
    store.apply();
    expect(store.selected).toBe('night');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('night');
    expect(document.documentElement.style.getPropertyValue('--surface')).toBe('#222e27');
  });

  it('非法偏好回退默认主题，切回浅色时不会残留深色状态', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'unknown');
    const store = useThemeStore();
    expect(store.selected).toBe('forest');
    store.select('night');
    store.select('sea');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('sea');
    expect(document.documentElement.style.colorScheme).toBe('light');
    expect(document.documentElement.style.getPropertyValue('--danger')).toBe('#a04437');
  });

  it('存储读取失败时仍能启动', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const store = useThemeStore();
    store.apply();
    expect(store.selected).toBe('forest');
  });

  it('存储写入失败时仍切换当前页面，并向调用方报告未保存', () => {
    const store = useThemeStore();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    expect(store.select('apricot')).toBe(false);
    expect(store.selected).toBe('apricot');
    expect(document.documentElement.dataset.theme).toBe('apricot');
  });
});
