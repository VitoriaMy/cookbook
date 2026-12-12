import { sessionToken } from './session';

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || `${import.meta.env.BASE_URL}api`).replace(
  /\/$/,
  '',
);
export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}
export async function request(path, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const token = sessionToken();
    const response = await fetch(`${BASE_URL}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
      signal: controller.signal,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    const json = await response.json();
    if (!response.ok) throw new ApiError(json.message || '请求失败，请重试', response.status);
    return json.data;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      error.name === 'AbortError' ? '请求超时，请稍后重试' : '暂时连接不上，请检查网络后重试',
      0,
    );
  } finally {
    clearTimeout(timeout);
  }
}
