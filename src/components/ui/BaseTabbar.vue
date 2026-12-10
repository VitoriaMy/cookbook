<script setup>
import { Tabbar as VanTabbar, TabbarItem as VanTabbarItem } from 'vant';
import AppIcon from './AppIcon.vue';
const items = [
  { path: '/order', label: '点菜', icon: 'utensils' },
  { path: '/today', label: '今日菜谱', icon: 'book' },
  { path: '/month', label: '本月菜谱', icon: 'calendar' },
];
</script>
<template>
  <VanTabbar route :fixed="false" safe-area-inset-bottom class="app-tabbar" aria-label="主导航">
    <VanTabbarItem v-for="item in items" :key="item.path" :to="item.path" replace>
      <template #icon><AppIcon themed :name="item.icon" :size="22" /></template>
      {{ item.label }}
    </VanTabbarItem>
  </VanTabbar>
</template>
