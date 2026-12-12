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
  state: () => ({ selected: savedTheme(), shared: null }),
  getters: {
    current: (state) => getTheme(state.shared ?? state.selected),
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
    useSharedTheme(id) {
      this.shared = id ? getTheme(id).id : null;
      this.apply();
    },
    select(id) {
      if (this.shared) {
        this.useSharedTheme(id);
        return true;
      }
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
