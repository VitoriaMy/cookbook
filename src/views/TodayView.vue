<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAccountStore, useMenuStore, usePlannerStore } from '../stores';
import { MEALS, todayKey, validDate, total, money, count } from '../domain/planner';
import { BaseDatePicker, BaseButton } from '../components/ui';
import MealCard from '../components/MealCard.vue';
import DishDetail from '../components/DishDetail.vue';
const account = useAccountStore();
const menu = useMenuStore();
const planner = usePlannerStore();
const route = useRoute();
const router = useRouter();
const date = ref(todayKey());
const filter = ref('all');
const detail = ref(false);
const dish = ref(null);
const dishWithRecipe = computed(() => {
  const item = dish.value;
  if (!item) return null;
  const current = menu.dishes.find(({ id }) => id === item.id);
  return current ? { ...item, recipe: current.recipe } : item;
});
watch(
  () => route.query.date,
  (value) => {
    date.value = validDate(value) ? value : todayKey();
  },
  { immediate: true },
);
const items = computed(() => planner.dayItems(date.value));
const completedMeals = computed(
  () => MEALS.filter((m) => planner.savedItems(date.value, m.id).length).length,
);
const visibleMeals = computed(() =>
  MEALS.filter((m) => filter.value === 'all' || m.id === filter.value),
);
const title = computed(() =>
  date.value === todayKey()
    ? '今日菜单'
    : `${Number(date.value.slice(5, 7))}月${Number(date.value.slice(8))}日菜单`,
);
function openDish(item) {
  dish.value = item;
  detail.value = true;
}
function changeDate(value) {
  router.replace({ name: 'recipe-today', query: { date: value } });
}
function openShopping() {
  router.push({
    path: '/ingredients',
    query: { section: 'shopping', date: date.value, meal: filter.value },
  });
}
</script>
<template>
  <main class="scroll-page today-page">
    <section class="page-intro">
      <div class="page-title-row">
        <h1>{{ title }}</h1>
        <BaseDatePicker :model-value="date" @update:model-value="changeDate" />
      </div>
    </section>
    <section class="day-summary">
      <div>
        <span>{{ date === todayKey() ? '今日安排' : '当日安排' }}</span>
        <strong>
          {{ completedMeals }}
          <small>/ 3 餐</small>
        </strong>
      </div>
      <div>
        <span>菜品份数</span>
        <strong>
          {{ count(items) }}
          <small>份</small>
        </strong>
      </div>
      <div>
        <span>全天合计</span>
        <strong>
          <small>¥</small>
          {{ money(total(items)) }}
        </strong>
      </div>
    </section>
    <div class="day-actions">
      <nav class="day-filters" aria-label="筛选展示餐次">
        <button
          :class="{ active: filter === 'all' }"
          :aria-pressed="filter === 'all'"
          @click="filter = 'all'"
        >
          一日三餐
        </button>
        <button
          v-for="meal in MEALS"
          :key="meal.id"
          :class="{ active: filter === meal.id }"
          :aria-pressed="filter === meal.id"
          @click="filter = meal.id"
        >
          {{ meal.name }}
        </button>
      </nav>
      <div
        v-if="
          account.isSignedIn &&
          visibleMeals.some((meal) => planner.savedItems(date, meal.id).length)
        "
        class="shopping-shortcut"
      >
        <BaseButton variant="secondary" size="small" @click="openShopping">
          用这份菜单生成买菜清单
        </BaseButton>
      </div>
    </div>
    <div class="meal-cards">
      <MealCard
        v-for="meal in visibleMeals"
        :key="meal.id"
        :meal="meal"
        :date="date"
        @detail="openDish"
      />
    </div>
    <BaseButton
      v-if="date !== todayKey()"
      class="return-today"
      variant="text"
      block
      @click="changeDate(todayKey())"
    >
      回到今日菜单
    </BaseButton>
    <DishDetail v-model="detail" :dish="dishWithRecipe" />
  </main>
</template>
