import { defineStore } from 'pinia';
import { menuApi } from '../api/menu';
import { CATEGORIES } from '../domain/planner';

export const useMenuStore = defineStore('menu', {
  state: () => ({ dishes: [], loading: false, saving: false, error: null }),
  getters: {
    categories: (state) => [...new Set([...CATEGORIES, ...state.dishes.map((d) => d.category)])],
  },
  actions: {
    async load() {
      this.loading = true;
      this.error = null;
      try {
        this.dishes = await menuApi.list();
      } catch (error) {
        this.error = error.message;
        throw error;
      } finally {
        this.loading = false;
      }
    },
    async save(dish, id) {
      this.saving = true;
      try {
        const result = id ? await menuApi.update(id, dish) : await menuApi.create(dish);
        if (id) this.dishes = this.dishes.map((d) => (d.id === id ? result : d));
        else this.dishes.unshift(result);
        return result;
      } finally {
        this.saving = false;
      }
    },
    async remove(id) {
      this.saving = true;
      try {
        await menuApi.remove(id);
        this.dishes = this.dishes.filter((d) => d.id !== id);
      } finally {
        this.saving = false;
      }
    },
  },
});
