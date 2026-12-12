<script setup>
import { computed, ref, watch } from 'vue';
import { useAccountStore, useIngredientsStore, usePlannerStore } from '../stores';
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

const props = defineProps({ date: String, meal: String, fromRecipe: Boolean });
const account = useAccountStore();
const ingredients = useIngredientsStore();
const planner = usePlannerStore();
const date = ref(props.date);
const meal = ref(props.meal);
const panel = ref(props.fromRecipe ? 'import' : 'list');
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
const unavailable = computed(
  () =>
    new Map([
      ...ingredients.shopping.map(({ name }) => [ingredientKey(name), '已在清单']),
      ...ingredients.pantry.map(({ name }) => [ingredientKey(name), '家里已有']),
    ]),
);
const recipeGroups = computed(() =>
  MEALS.filter(({ id }) => meal.value === 'all' || meal.value === id)
    .map(({ id, name }) => {
      const dishes = planner.savedItems(date.value, id).map((dish) => {
        const choices = [...uniqueIngredients(dish.ingredients)];
        const keys = choices.filter(([key]) => !unavailable.value.has(key)).map(([key]) => key);
        return { ...dish, choices, keys };
      });
      return { id, name, dishes, keys: [...new Set(dishes.flatMap((dish) => dish.keys))] };
    })
    .filter(({ dishes }) => dishes.length),
);
const scopeKeys = computed(() => [...new Set(recipeGroups.value.flatMap((group) => group.keys))]);
const selected = computed(() => new Set(scopeKeys.value.filter((key) => picked.value.has(key))));

watch([date, meal, () => account.isSignedIn], () => {
  picked.value.clear();
  feedback.value = '';
});

function allSelected(keys) {
  return keys.length > 0 && keys.every((key) => selected.value.has(key));
}

function selectionLabel(keys) {
  return allSelected(keys) ? '取消选择' : '选择';
}

function toggleSelection(keys) {
  const remove = allSelected(keys);
  for (const key of keys) {
    if (remove) picked.value.delete(key);
    else picked.value.add(key);
  }
  feedback.value = '';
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

async function importRecipe() {
  if (ingredients.busy || !selected.value.size) return;
  feedback.value = '';
  const sourceDate = date.value;
  const sourceMeal = meal.value;
  try {
    const result = await ingredients.change('import', sourceDate, sourceMeal, [...selected.value]);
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
  <div
    class="ingredient-layout shopping-layout"
    :class="{ 'ingredients-read-only': !account.isSignedIn }"
    :data-panel="panel"
  >
    <nav class="view-switcher shopping-panel-switcher" aria-label="买菜清单视图">
      <button
        type="button"
        aria-controls="shopping-details"
        :aria-pressed="panel === 'list'"
        @click="panel = 'list'"
      >
        清单明细
      </button>
      <button
        type="button"
        aria-controls="shopping-import"
        :aria-pressed="panel === 'import'"
        @click="panel = 'import'"
      >
        {{ account.isSignedIn ? '从菜谱导入' : '菜谱配料' }}
      </button>
    </nav>
    <section
      id="shopping-import"
      class="ingredient-card ingredient-list-card shopping-import"
      aria-labelledby="shopping-import-title"
    >
      <header class="ingredient-card-heading">
        <h2 id="shopping-import-title">{{ account.isSignedIn ? '从菜谱导入' : '菜谱配料' }}</h2>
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
        <div v-if="account.isSignedIn" class="shopping-import-actions">
          <BaseButton
            variant="secondary"
            :aria-pressed="allSelected(scopeKeys)"
            :disabled="ingredients.busy || !scopeKeys.length"
            @click="toggleSelection(scopeKeys)"
          >
            {{ allSelected(scopeKeys) ? '取消全选' : '选择全部' }}
          </BaseButton>
          <BaseButton :disabled="ingredients.busy || !selected.size" @click="importRecipe">
            加入待买
            <span v-if="selected.size">（{{ selected.size }}）</span>
          </BaseButton>
          <p v-if="feedback" class="ingredient-hint" role="status">{{ feedback }}</p>
        </div>
        <div class="ingredient-list-content">
          <section
            v-for="group in recipeGroups"
            :key="group.id"
            class="recipe-import-group"
            :aria-label="`${group.name}配料`"
          >
            <header class="recipe-import-heading">
              <h3>{{ group.name }}</h3>
              <BaseButton
                v-if="account.isSignedIn"
                variant="secondary"
                size="small"
                class="recipe-select-button"
                :aria-label="`${selectionLabel(group.keys)}${group.name}食材`"
                :aria-pressed="allSelected(group.keys)"
                :disabled="ingredients.busy || !group.keys.length"
                @click="toggleSelection(group.keys)"
              >
                {{ selectionLabel(group.keys) }}
              </BaseButton>
            </header>
            <article
              v-for="dish in group.dishes"
              :key="dish.id"
              class="recipe-import-dish"
              :aria-label="dish.name"
            >
              <header class="recipe-import-heading">
                <h4>
                  {{ dish.name }}
                  <span v-if="dish.qty > 1">×{{ dish.qty }}</span>
                </h4>
                <BaseButton
                  v-if="account.isSignedIn"
                  variant="secondary"
                  size="small"
                  class="recipe-select-button"
                  :aria-label="`${selectionLabel(dish.keys)}${dish.name}食材`"
                  :aria-pressed="allSelected(dish.keys)"
                  :disabled="ingredients.busy || !dish.keys.length"
                  @click="toggleSelection(dish.keys)"
                >
                  {{ selectionLabel(dish.keys) }}
                </BaseButton>
              </header>
              <div class="ingredient-choices">
                <button
                  v-for="[key, ingredient] in dish.choices"
                  :key="key"
                  type="button"
                  :aria-pressed="selected.has(key)"
                  :disabled="!account.isSignedIn || ingredients.busy || unavailable.has(key)"
                  @click="toggleSelection([key])"
                >
                  {{ ingredient }}
                  <small v-if="unavailable.has(key)">{{ unavailable.get(key) }}</small>
                </button>
              </div>
            </article>
          </section>
        </div>
      </template>
    </section>
    <div id="shopping-details" class="ingredient-tools">
      <form v-if="account.isSignedIn" class="ingredient-card shopping-manual" @submit.prevent="add">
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
      <section
        class="ingredient-card ingredient-list-card shopping-list-card"
        aria-label="买菜清单明细"
      >
        <header class="shopping-list-heading">
          <h2>
            待买
            <span>{{ pending.length }} 种</span>
          </h2>
          <BaseButton
            v-if="account.isSignedIn && pending.length"
            variant="danger"
            size="small"
            :disabled="ingredients.busy"
            @click="clearPending"
          >
            全部删除
          </BaseButton>
        </header>
        <div class="ingredient-list-content">
          <BaseEmpty v-if="!ingredients.shopping.length" compact title="买菜清单为空" />
          <section
            v-for="list in lists.filter((list) => list.items.length)"
            :key="list.label"
            class="shopping-list"
            :aria-label="`${list.label}食材`"
          >
            <h2 v-if="list.label === '已买'">
              {{ list.label }}
              <span>{{ list.items.length }} 种</span>
            </h2>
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
                    :disabled="!account.isSignedIn || ingredients.busy"
                    @click.prevent="update('check', item.name, !item.checked)"
                  />
                  <span>{{ item.name }}</span>
                </label>
                <BaseButton
                  v-if="account.isSignedIn"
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
        </div>
      </section>
    </div>
  </div>
</template>
