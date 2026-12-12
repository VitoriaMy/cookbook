<script setup>
import { BaseSheet, BaseButton, AppIcon } from './ui';
import DishImage from './DishImage.vue';
import { money } from '../domain/planner';
defineProps({ dish: Object, editable: Boolean, addable: Boolean, busy: Boolean });
defineEmits(['edit', 'add']);
const show = defineModel({ type: Boolean });
</script>
<template>
  <BaseSheet v-model="show" :title="dish?.name || '菜品详情'" size="wide">
    <div v-if="dish" class="dish-detail">
      <DishImage :dish="dish" class="detail-image" />
      <div>
        <div class="detail-meta">
          <span class="category-tag">{{ dish.category }}</span>
          <strong class="price">
            <small>¥</small>
            {{ money(dish.price) }}
            <span class="unit">/ 份</span>
          </strong>
        </div>
        <p class="dish-description">{{ dish.description || '用简单的食材，做一份喜欢的味道。' }}</p>
        <h3 class="ingredients-title">
          <AppIcon theme-role="ingredients" name="leaf" :size="19" />
          具体配料
        </h3>
        <div class="ingredient-tags">
          <span v-for="(ingredient, index) in dish.ingredients" :key="index">{{ ingredient }}</span>
        </div>
      </div>
    </div>
    <template #footer>
      <div class="detail-actions">
        <BaseButton v-if="editable" variant="secondary" @click="$emit('edit', dish)">
          <AppIcon name="edit" :size="17" />
          编辑菜品
        </BaseButton>
        <BaseButton v-if="addable" block :loading="busy" @click="$emit('add', dish)">
          <AppIcon name="bag" :size="18" />
          加入餐袋
        </BaseButton>
        <BaseButton v-if="!editable && !addable" block variant="secondary" @click="show = false">
          看好啦
        </BaseButton>
      </div>
    </template>
  </BaseSheet>
</template>
