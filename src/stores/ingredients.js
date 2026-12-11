import { defineStore } from 'pinia';
import { ingredientsApi } from '../api/ingredients';

export const useIngredientsStore = defineStore('ingredients', {
  state: () => ({ pantry: [], shopping: [], loading: true, busy: false, error: '' }),
  actions: {
    adopt({ pantry, shopping }) {
      this.pantry = pantry;
      this.shopping = shopping;
    },
    async load() {
      this.loading = true;
      this.error = '';
      try {
        this.adopt(await ingredientsApi.list());
      } catch (error) {
        this.error = error.message;
      } finally {
        this.loading = false;
      }
    },
    async change(action, ...args) {
      if (this.busy) return;
      this.busy = true;
      try {
        const data = await ingredientsApi[action](...args);
        this.adopt(data);
        return data.importResult;
      } finally {
        this.busy = false;
      }
    },
  },
});
