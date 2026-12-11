<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useIngredientsStore } from '../stores';
import { MEALS, todayKey, validDate } from '../domain/planner';
import { BaseButton, BaseEmpty } from '../components/ui';
import PantryPanel from '../components/PantryPanel.vue';
import ShoppingPanel from '../components/ShoppingPanel.vue';

const route = useRoute();
const router = useRouter();
const ingredients = useIngredientsStore();
const page = ref();
const shopping = computed(() => route.query.section === 'shopping');
const fromRecipe = computed(() => validDate(route.query.date));
const date = computed(() => (fromRecipe.value ? route.query.date : todayKey()));
const meal = computed(() =>
  MEALS.some(({ id }) => id === route.query.meal) ? route.query.meal : 'all',
);
const pending = computed(() => ingredients.shopping.filter(({ checked }) => !checked).length);
function select(section) {
  router.replace({ path: '/ingredients', query: { ...route.query, section } });
}
watch(shopping, () => page.value?.scrollTo(0, 0));
onMounted(() => ingredients.load());
</script>

<template>
  <main ref="page" class="scroll-page ingredients-page">
    <header class="ingredient-page-header">
      <h1>{{ shopping ? '买菜清单' : '现有食材' }}</h1>
      <nav class="view-switcher ingredient-modes" aria-label="食材功能">
        <button type="button" :aria-pressed="!shopping" @click="select('pantry')">现有食材</button>
        <button type="button" :aria-pressed="shopping" @click="select('shopping')">
          买菜清单
          <span v-if="pending" class="ingredient-count">{{ pending }}</span>
        </button>
      </nav>
    </header>
    <p v-if="ingredients.loading" class="ingredient-hint" role="status">正在读取食材…</p>
    <BaseEmpty
      v-else-if="ingredients.error"
      title="食材暂时无法读取"
      :description="ingredients.error"
    >
      <BaseButton @click="ingredients.load">重试</BaseButton>
    </BaseEmpty>
    <template v-else>
      <ShoppingPanel
        v-show="shopping"
        :key="`${date}:${meal}:${fromRecipe}`"
        :date="date"
        :meal="meal"
        :from-recipe="fromRecipe"
      />
      <PantryPanel v-show="!shopping" />
    </template>
  </main>
</template>
