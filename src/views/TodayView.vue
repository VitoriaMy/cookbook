<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { usePlannerStore } from '../stores';
import { MEALS, todayKey, validDate, total, money, count } from '../domain/planner';
import { BaseDatePicker, BaseButton, AppIcon } from '../components/ui';
import MealCard from '../components/MealCard.vue';
import DishDetail from '../components/DishDetail.vue';
const planner = usePlannerStore();
const route = useRoute();
const router = useRouter();
const date = ref(todayKey());
const filter = ref('all');
const detail = ref(false);
const dish = ref(null);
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
    ? '今日菜谱'
    : `${Number(date.value.slice(5, 7))}月${Number(date.value.slice(8))}日菜谱`,
);
function openDish(item) {
  dish.value = item;
  detail.value = true;
}
function changeDate(value) {
  router.replace({ path: '/today', query: { date: value } });
}
</script>
<template>
  <main class="scroll-page today-page">
    <section class="page-intro">
      <span class="eyebrow">把日子，过成喜欢的味道</span>
      <div class="page-title-row">
        <h1>{{ title }}</h1>
        <BaseDatePicker :model-value="date" @update:model-value="changeDate" />
      </div>
      <p>有饭吃，有期待，每一餐都值得认真。</p>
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
    <div class="meal-cards">
      <MealCard
        v-for="meal in visibleMeals"
        :key="meal.id"
        :meal="meal"
        :date="date"
        @detail="openDish"
      />
    </div>
    <div class="day-note">
      <AppIcon theme-role="dayNote" name="leaf" :size="15" />
      <span>好好吃饭，是生活里最踏实的小事。</span>
    </div>
    <BaseButton v-if="date !== todayKey()" variant="text" block @click="changeDate(todayKey())">
      回到今日菜谱
    </BaseButton>
    <DishDetail v-model="detail" :dish="dish" />
  </main>
</template>
