<script setup>
import { computed, ref, watch } from 'vue';
import { useIngredientsStore, usePlannerStore } from '../stores';
import { MEALS } from '../domain/planner';
import { ingredientKey, uniqueIngredients } from '../domain/ingredients';
import {
  AppIcon,
  BaseButton,
  BaseDatePicker,
  BaseEmpty,
  BaseField,
  confirmAction,
  notify,
} from './ui';

const props = defineProps({ date: String, meal: String });
const ingredients = useIngredientsStore();
const planner = usePlannerStore();
const date = ref(props.date);
const meal = ref(props.meal);
const name = ref('');
const feedback = ref('');
const picked = ref(new Set());
const scopes = [{ id: 'all', name: '全天' }, ...MEALS];
const pending = computed(() => ingredients.shopping.filter((item) => !item.checked));
const checked = computed(() => ingredients.shopping.filter((item) => item.checked));
const lists = computed(() => [
  { label: '待买', items: pending.value },
  { label: '已买', items: checked.value },
]);
const recipeGroups = computed(() =>
  MEALS.filter(({ id }) => meal.value === 'all' || meal.value === id)
    .map(({ id, name }) => ({
      id,
      name,
      dishes: planner.savedItems(date.value, id).map((dish) => ({
        ...dish,
        choices: [...uniqueIngredients(dish.ingredients)],
      })),
    }))
    .filter(({ dishes }) => dishes.length),
);
const unavailable = computed(
  () =>
    new Map([
      ...ingredients.shopping.map(({ name }) => [ingredientKey(name), '已在清单']),
      ...ingredients.pantry.map(({ name }) => [ingredientKey(name), '家里已有']),
    ]),
);
const selected = computed(
  () => new Set([...picked.value].filter((key) => !unavailable.value.has(key))),
);

watch([date, meal], () => {
  picked.value.clear();
  feedback.value = '';
});

function togglePick(key) {
  if (picked.value.has(key)) picked.value.delete(key);
  else picked.value.add(key);
}

async function update(action, ...args) {
  try {
    await ingredients.change(action, ...args);
    return true;
  } catch (error) {
    notify(error.message);
    return false;
  }
}

async function add() {
  if (!name.value.trim() || ingredients.busy) return;
  if (await update('add', name.value)) name.value = '';
}

async function clearPending() {
  if (await confirmAction('删除全部待买食材？', `将删除 ${pending.value.length} 种待买食材。`)) {
    await update('clearPending');
  }
}

async function importRecipe(names) {
  feedback.value = '';
  const sourceDate = date.value;
  const sourceMeal = meal.value;
  try {
    const result = await ingredients.change('import', sourceDate, sourceMeal, names);
    if (!result || sourceDate !== date.value || sourceMeal !== meal.value) return;
    picked.value.clear();
    if (!result.dishes) {
      feedback.value = '所选日期和餐次暂无已保存的菜谱。';
      return;
    }
    feedback.value =
      [
        `已添加 ${result.added} 种食材`,
        result.owned && `跳过已有 ${result.owned} 种`,
        result.listed && `跳过清单重复 ${result.listed} 种`,
      ]
        .filter(Boolean)
        .join('，') + '。';
  } catch (error) {
    notify(error.message);
  }
}
</script>

<template>
  <div class="ingredient-layout shopping-layout">
    <div class="ingredient-tools">
      <section class="ingredient-card shopping-import" aria-labelledby="shopping-import-title">
        <header class="ingredient-card-heading">
          <h2 id="shopping-import-title">从菜谱导入</h2>
          <BaseDatePicker v-model="date" show-weekday />
        </header>
        <nav class="view-switcher shopping-scopes" aria-label="导入餐次">
          <button
            v-for="scope in scopes"
            :key="scope.id"
            type="button"
            :aria-pressed="meal === scope.id"
            @click="meal = scope.id"
          >
            {{ scope.name }}
          </button>
        </nav>
        <p v-if="!recipeGroups.length" class="ingredient-hint">所选日期和餐次暂无已保存的菜谱。</p>
        <template v-else>
          <p class="ingredient-hint">点选想买的配料，也可以一键导入全部缺少的配料。</p>
          <div class="shopping-import-actions">
            <BaseButton
              :disabled="ingredients.busy || !selected.size"
              @click="importRecipe([...selected])"
            >
              添加所选
              <span v-if="selected.size">（{{ selected.size }}）</span>
            </BaseButton>
            <BaseButton variant="secondary" :disabled="ingredients.busy" @click="importRecipe()">
              一键导入
            </BaseButton>
            <p v-if="feedback" class="ingredient-hint" role="status">{{ feedback }}</p>
          </div>
          <section v-for="group in recipeGroups" :key="group.id" class="recipe-import-group">
            <h3>{{ group.name }}</h3>
            <article
              v-for="dish in group.dishes"
              :key="dish.id"
              class="recipe-import-dish"
              :aria-label="dish.name"
            >
              <h4>
                {{ dish.name }}
                <span v-if="dish.qty > 1">×{{ dish.qty }}</span>
              </h4>
              <div class="ingredient-choices">
                <button
                  v-for="[key, ingredient] in dish.choices"
                  :key="key"
                  type="button"
                  :aria-pressed="selected.has(key)"
                  :disabled="ingredients.busy || unavailable.has(key)"
                  @click="togglePick(key)"
                >
                  <AppIcon v-if="selected.has(key)" name="check" :size="14" />
                  {{ ingredient }}
                  <small v-if="unavailable.has(key)">{{ unavailable.get(key) }}</small>
                </button>
              </div>
            </article>
          </section>
        </template>
      </section>
      <form class="ingredient-card shopping-manual" @submit.prevent="add">
        <BaseField
          v-model="name"
          label="手动添加待买食材"
          placeholder="输入食材名称"
          maxlength="80"
        />
        <BaseButton
          native-type="submit"
          variant="secondary"
          :disabled="!name.trim() || ingredients.busy"
        >
          添加
        </BaseButton>
      </form>
    </div>
    <section class="ingredient-card" aria-label="买菜清单明细">
      <BaseEmpty v-if="!ingredients.shopping.length" compact title="买菜清单为空" />
      <section
        v-for="list in lists.filter((list) => list.items.length)"
        :key="list.label"
        class="shopping-list"
        :aria-label="`${list.label}食材`"
      >
        <header class="shopping-list-heading">
          <h2>
            {{ list.label }}
            <span>{{ list.items.length }} 种</span>
          </h2>
          <BaseButton
            v-if="list.label === '待买'"
            variant="danger"
            size="small"
            :disabled="ingredients.busy"
            @click="clearPending"
          >
            全部删除
          </BaseButton>
        </header>
        <ul>
          <li
            v-for="item in list.items"
            :key="ingredientKey(item.name)"
            :class="{ bought: item.checked }"
          >
            <label>
              <input
                type="checkbox"
                :checked="item.checked"
                :disabled="ingredients.busy"
                @click.prevent="update('check', item.name, !item.checked)"
              />
              <span>{{ item.name }}</span>
            </label>
            <BaseButton
              class="icon-button"
              variant="ghost"
              :aria-label="`移除${item.name}`"
              :disabled="ingredients.busy"
              @click="update('remove', item.name)"
            >
              <AppIcon name="close" :size="17" />
            </BaseButton>
          </li>
        </ul>
      </section>
    </section>
  </div>
</template>
