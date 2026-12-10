import { defineStore } from 'pinia';
import { plannerApi } from '../api/planner';
import { mealItems, dayItems, monthSummary, hasDraft } from '../domain/planner';

export const usePlannerStore = defineStore('planner', {
  state: () => ({ plans: {}, drafts: {}, loading: false, busy: false, error: null }),
  getters: {
    items: (state) => (date, meal) => mealItems(state, date, meal),
    savedItems: (state) => (date, meal) => state.plans[date]?.[meal]?.items || [],
    dayItems: (state) => (date) => dayItems(state, date),
    monthSummary: (state) => (month) => monthSummary(state, month),
    hasDraft: (state) => (date, meal) => hasDraft(state, date, meal),
  },
  actions: {
    adopt(data) {
      this.plans = data.plans;
      this.drafts = data.drafts;
    },
    async load() {
      this.loading = true;
      this.error = null;
      try {
        this.adopt(await plannerApi.list());
      } catch (error) {
        this.error = error.message;
        throw error;
      } finally {
        this.loading = false;
      }
    },
    async mutate(action, ...args) {
      if (this.busy) return false;
      this.busy = true;
      try {
        this.adopt(await plannerApi[action](...args));
        return true;
      } finally {
        this.busy = false;
      }
    },
    adjust(date, meal, dishId, delta) {
      return this.mutate('adjust', date, meal, dishId, delta);
    },
    clear(date, meal) {
      return this.mutate('clear', date, meal);
    },
    save(date, meal) {
      return this.mutate('save', date, meal);
    },
    removeItem(date, meal, dishId) {
      return this.mutate('removeItem', date, meal, dishId);
    },
  },
});
