<script setup>
import { computed, ref, useId } from 'vue';
import { useAccountStore, useIngredientsStore } from '../stores';
import { INGREDIENT_GROUPS, ingredientKey, matchesIngredient } from '../domain/ingredients';
import { AppIcon, BaseButton, BaseEmpty, BaseField, BaseSearch, notify } from './ui';

const account = useAccountStore();
const ingredients = useIngredientsStore();
const categoryField = useId();
const category = ref(INGREDIENT_GROUPS[0].name);
const search = ref('');
const customName = ref('');
const ownedOnly = ref(false);
const owned = computed(() => new Set(ingredients.pantry.map((item) => ingredientKey(item.name))));
const visibleGroups = computed(() => {
  const groups =
    ownedOnly.value || search.value.trim()
      ? INGREDIENT_GROUPS
      : INGREDIENT_GROUPS.filter((group) => group.name === category.value);
  return groups
    .map((group) => {
      const choices = new Map(group.items.map((name) => [ingredientKey(name), name]));
      for (const item of ingredients.pantry.filter((item) => item.category === group.name)) {
        choices.set(ingredientKey(item.name), item.name);
      }
      const items = [...choices.values()].filter(
        (name) =>
          (!ownedOnly.value || owned.value.has(ingredientKey(name))) &&
          matchesIngredient(name, search.value),
      );
      return { name: group.name, items };
    })
    .filter((group) => group.items.length);
});

function chooseCategory(value) {
  category.value = value;
  search.value = '';
}

async function setItem(name, group, present) {
  try {
    await ingredients.change('setPantry', name, group, present);
    return true;
  } catch (error) {
    notify(error.message);
    return false;
  }
}

async function addCustom() {
  const name = customName.value.trim();
  if (!name || ingredients.busy) return;
  if (await setItem(name, category.value, true)) {
    customName.value = '';
    ownedOnly.value = true;
    search.value = '';
  }
}
</script>

<template>
  <div
    class="ingredient-layout pantry-layout"
    :class="{ 'ingredients-read-only': !account.isSignedIn }"
  >
    <section class="ingredient-card ingredient-list-card" aria-label="选择现有食材">
      <header class="ingredient-card-heading">
        <h2>
          家中已有
          <span>{{ ingredients.pantry.length }} 种</span>
        </h2>
        <BaseButton
          variant="secondary"
          size="small"
          :aria-pressed="ownedOnly"
          @click="ownedOnly = !ownedOnly"
        >
          {{ ownedOnly ? '查看全部' : '只看已有' }}
        </BaseButton>
      </header>
      <BaseSearch v-model="search" placeholder="搜索食材" label="搜索食材" />
      <nav v-if="!ownedOnly" class="ingredient-categories" aria-label="食材分类">
        <button
          v-for="group in INGREDIENT_GROUPS"
          :key="group.name"
          type="button"
          :aria-pressed="category === group.name && !search.trim()"
          @click="chooseCategory(group.name)"
        >
          {{ group.name }}
        </button>
      </nav>
      <div class="ingredient-list-content">
        <section
          v-for="group in visibleGroups"
          :key="group.name"
          class="ingredient-group"
          :aria-label="group.name"
        >
          <h3>{{ group.name }}</h3>
          <div class="ingredient-choices">
            <button
              v-for="name in group.items"
              :key="ingredientKey(name)"
              type="button"
              :aria-pressed="owned.has(ingredientKey(name))"
              :disabled="!account.isSignedIn || ingredients.busy"
              @click="setItem(name, group.name, !owned.has(ingredientKey(name)))"
            >
              <AppIcon
                v-if="account.isSignedIn && !owned.has(ingredientKey(name))"
                name="plus"
                :size="14"
              />
              {{ name }}
            </button>
          </div>
        </section>
        <BaseEmpty
          v-if="!visibleGroups.length"
          compact
          :title="search.trim() ? '没有匹配的食材' : '还没有选择现有食材'"
        />
      </div>
    </section>
    <form
      v-if="account.isSignedIn"
      class="ingredient-card ingredient-custom"
      @submit.prevent="addCustom"
    >
      <h2>添加自定义食材</h2>
      <BaseField v-model="customName" label="食材名称" placeholder="例如：紫苏" maxlength="80" />
      <div class="ingredient-field">
        <label :for="categoryField">分类</label>
        <select :id="categoryField" v-model="category">
          <option v-for="group in INGREDIENT_GROUPS" :key="group.name">{{ group.name }}</option>
        </select>
      </div>
      <BaseButton native-type="submit" block :disabled="!customName.trim() || ingredients.busy">
        添加到现有食材
      </BaseButton>
    </form>
  </div>
</template>
