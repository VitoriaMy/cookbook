<script setup>
import { computed } from 'vue';
import { BaseSheet, BaseButton, AppIcon } from './ui';
import DishImage from './DishImage.vue';
import { money } from '../domain/planner';
import { displayDishRecipe } from '../domain/dishRecipe';
const props = defineProps({ dish: Object, editable: Boolean, addable: Boolean, busy: Boolean });
defineEmits(['edit', 'add']);
const show = defineModel({ type: Boolean });
const recipeSections = computed(() => displayDishRecipe(props.dish?.recipe));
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
      <section v-if="recipeSections.length" class="dish-recipe" aria-label="菜品菜谱">
        <h3>菜谱</h3>
        <div class="dish-recipe-sections">
          <template v-for="({ title, text }, index) in recipeSections" :key="index">
            <section v-if="title" class="dish-recipe-card" :aria-label="title">
              <h4>{{ title }}</h4>
              <p>{{ text }}</p>
            </section>
            <p v-else class="dish-recipe-text">{{ text }}</p>
          </template>
        </div>
      </section>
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

<style scoped>
.dish-recipe {
  grid-column: 1 / -1;
  display: grid;
  min-inline-size: 0;
  gap: 0.75rem;
  margin-block-start: 0.75rem;
}

.dish-recipe h3 {
  margin: 0;
  font-size: 1.125rem;
}

.dish-recipe-sections {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
  align-items: start;
  gap: 0.75rem;
}

.dish-recipe-card,
.dish-recipe-text {
  min-inline-size: 0;
  overflow: hidden;
  border: 0.0625rem solid var(--line);
  border-radius: 0.75rem;
  background: var(--surface);
}

.dish-recipe-text {
  grid-column: 1 / -1;
}

.dish-recipe-card h4 {
  margin: 0;
  padding: 0.625rem 0.875rem;
  border-inline-start: 0.25rem solid var(--accent);
  border-block-end: 0.0625rem solid var(--line);
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 1.0625rem;
  font-weight: 700;
}

.dish-recipe p {
  margin: 0;
  padding: 0.875rem;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: 1.65;
}
</style>
