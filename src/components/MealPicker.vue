<script setup>
import { MEALS } from '../domain/planner';
import { BaseSheet, AppIcon } from './ui';
const show = defineModel({ type: Boolean });
defineEmits(['select']);
</script>
<template>
  <BaseSheet
    v-model="show"
    title="这次想点哪一餐？"
    subtitle="选好餐次，把喜欢的菜装进对应的餐袋。"
  >
    <div class="meal-picker">
      <button
        v-for="meal in MEALS"
        :key="meal.id"
        @click="
          $emit('select', meal.id);
          show = false;
        "
      >
        <span :class="['meal-icon', meal.id]">
          <AppIcon :theme-role="meal.id" :name="meal.icon" :size="25" />
        </span>
        <span>
          <strong>{{ meal.name }}</strong>
          <small>{{ meal.subtitle }}</small>
        </span>
        <AppIcon name="right" :size="18" />
      </button>
    </div>
  </BaseSheet>
</template>
