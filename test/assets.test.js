import { afterEach, describe, expect, it, vi } from 'vitest';
import { publicAsset, imageSource } from '../src/utils/assets';

afterEach(() => vi.unstubAllEnvs());

describe('部署路径兼容', () => {
  it('本地开发仍然使用站点根目录', () => {
    vi.stubEnv('BASE_URL', '/');
    expect(publicAsset('assets/logo.svg')).toBe('/assets/logo.svg');
  });

  it('Pages 子目录下正确显示 logo 和历史菜谱中的图片', () => {
    vi.stubEnv('BASE_URL', '/cookbook/');
    expect(publicAsset('assets/logo.svg')).toBe('/cookbook/assets/logo.svg');
    expect(imageSource('/assets/dishes/chicken-rice.jpg')).toBe(
      '/cookbook/assets/dishes/chicken-rice.jpg',
    );
  });

  it('用户上传的图片和外部图片不添加站点前缀', () => {
    vi.stubEnv('BASE_URL', '/cookbook/');
    const uploaded = 'data:image/jpeg;base64,AAAA';
    expect(imageSource(uploaded)).toBe(uploaded);
    expect(imageSource('https://example.com/dish.jpg')).toBe('https://example.com/dish.jpg');
    expect(imageSource('')).toBe('');
  });
});
