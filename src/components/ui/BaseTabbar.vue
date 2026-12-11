<script setup>
import { Tabbar as VanTabbar, TabbarItem as VanTabbarItem } from 'vant';
import AppIcon from './AppIcon.vue';
const items = [
  { path: '/order', label: '点菜', icon: 'utensils', themeRole: 'orderNav' },
  { path: '/recipes', label: '菜谱', icon: 'book', themeRole: 'recipeNav' },
  { path: '/ingredients', label: '食材', icon: 'basket', themeRole: 'ingredientsNav' },
];
</script>
<template>
  <VanTabbar route :fixed="false" safe-area-inset-bottom class="app-tabbar" aria-label="主导航">
    <VanTabbarItem v-for="item in items" :key="item.path" :to="item.path" replace>
      <template #icon="{ active }">
        <AppIcon :theme-role="active ? 'activeNav' : item.themeRole" :name="item.icon" :size="22" />
      </template>
      {{ item.label }}
    </VanTabbarItem>
  </VanTabbar>
</template>
