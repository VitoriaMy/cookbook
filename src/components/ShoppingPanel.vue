<script setup>
import { computed, ref } from 'vue';
import { useIngredientsStore } from '../stores';
import { MEALS } from '../domain/planner';
import { ingredientKey } from '../domain/ingredients';
import { AppIcon, BaseButton, BaseDatePicker, BaseEmpty, BaseField, notify } from './ui';

const props = defineProps({ date: String, meal: String });
const ingredients = useIngredientsStore();
const date = ref(props.date);
const meal = ref(props.meal);
const name = ref('');
const feedback = ref('');
const scopes = [{ id: 'all', name: '全天' }, ...MEALS];
const pending = computed(() => ingredients.shopping.filter((item) => !item.checked));
const checked = computed(() => ingredients.shopping.filter((item) => item.checked));
const lists = computed(() => [
  { label: '待买', items: pending.value },
  { label: '已买', items: checked.value },
]);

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

async function importRecipe() {
  feedback.value = '';
  try {
    const result = await ingredients.change('import', date.value, meal.value);
    if (!result) return;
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
          <BaseDatePicker v-model="date" show-weekday @update:model-value="feedback = ''" />
        </header>
        <nav class="view-switcher shopping-scopes" aria-label="导入餐次">
          <button
            v-for="scope in scopes"
            :key="scope.id"
            type="button"
            :aria-pressed="meal === scope.id"
            @click="
              meal = scope.id;
              feedback = '';
            "
          >
            {{ scope.name }}
          </button>
        </nav>
        <p class="ingredient-hint">从已保存的菜谱提取配料，跳过家里已有和清单中重复的食材。</p>
        <BaseButton block :disabled="ingredients.busy" @click="importRecipe">一键导入</BaseButton>
        <p v-if="feedback" class="ingredient-hint" role="status">{{ feedback }}</p>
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
        <h2>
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
