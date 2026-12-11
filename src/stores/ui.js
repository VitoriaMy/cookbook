import { defineStore } from 'pinia';
import { todayKey } from '../domain/planner';

export const useUiStore = defineStore('ui', {
  state: () => ({
    date: todayKey(),
    meal: null,
    category: null,
    search: '',
    managing: false,
    month: todayKey().slice(0, 7),
    monthDate: todayKey(),
  }),
  actions: {
    selectMeal(meal, date = this.date) {
      this.date = date;
      this.meal = meal;
    },
    resetMenuFilter() {
      this.category = null;
      this.search = '';
    },
  },
});
