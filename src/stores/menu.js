import { defineStore } from 'pinia';
import { menuApi } from '../api/menu';

export const useMenuStore = defineStore('menu', {
  state: () => ({ dishes: [], categories: [], loading: false, saving: false, error: null }),
  actions: {
    adopt({ dishes, categories }) {
      this.$patch({ dishes, categories });
    },
    async load() {
      this.loading = true;
      this.error = null;
      try {
        this.adopt(await menuApi.snapshot());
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
        if (!this.categories.includes(result.category)) this.categories.push(result.category);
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
    async changeCategory(operation) {
      this.saving = true;
      try {
        this.adopt(await menuApi.changeCategory(operation));
      } finally {
        this.saving = false;
      }
    },
  },
});
