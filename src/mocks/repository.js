import { decodeState, initialState, STORAGE_KEY } from '../domain/planner';

// Persistence belongs to the Mock backend. Views/stores only communicate through HTTP.
export const repository = {
  read() {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? decodeState(raw) : initialState();
  },
  mutate(callback) {
    const state = this.read();
    const result = callback(state);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      throw new Error('本地存储空间不足或不可用，请缩小菜品图片后重试');
    }
    return result;
  },
};
