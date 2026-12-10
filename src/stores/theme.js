import { defineStore } from 'pinia';
import { DEFAULT_THEME, THEME_STORAGE_KEY, getTheme } from '../domain/themes';

function savedTheme() {
  try {
    return getTheme(localStorage.getItem(THEME_STORAGE_KEY)).id;
  } catch {
    return DEFAULT_THEME;
  }
}

export const useThemeStore = defineStore('theme', {
  state: () => ({ selected: savedTheme() }),
  getters: {
    current: (state) => getTheme(state.selected),
  },
  actions: {
    apply() {
      const root = document.documentElement;
      root.dataset.theme = this.current.id;
      root.style.colorScheme = this.current.scheme;
      for (const [token, value] of Object.entries(this.current.colors)) {
        root.style.setProperty(`--${token}`, value);
      }
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', this.current.colors.paper);
    },
    select(id) {
      this.selected = getTheme(id).id;
      this.apply();
      try {
        localStorage.setItem(THEME_STORAGE_KEY, this.selected);
        return true;
      } catch {
        return false;
      }
    },
  },
});
