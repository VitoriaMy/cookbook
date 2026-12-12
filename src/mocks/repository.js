import { categories, decodeState, initialState, STORAGE_KEY } from '../domain/planner';
import { emptyIngredients } from '../domain/ingredients';
import { closeDueOrderShares } from '../domain/orderShares';

function persist(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    throw new Error('本地存储空间不足或不可用，请缩小菜品图片后重试');
  }
}

// Persistence belongs to the Mock backend. Views/stores only communicate through HTTP.
export const repository = {
  read() {
    const raw = localStorage.getItem(STORAGE_KEY);
    const state = raw ? decodeState(raw) : initialState();
    state.categories = categories(state);
    state.ingredients ??= emptyIngredients();
    if (closeDueOrderShares(state)) persist(state);
    return state;
  },
  mutate(callback) {
    const state = this.read();
    const result = callback(state);
    state.categories = categories(state);
    persist(state);
    return result;
  },
};
