<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAccountStore, useMenuStore, usePlannerStore, useUiStore } from '../stores';
import { MEALS, money, total, count, validDate } from '../domain/planner';
import {
  AppIcon,
  BaseButton,
  BaseDatePicker,
  BaseSearch,
  BaseSheet,
  BaseEmpty,
  notify,
  success,
  confirmAction,
} from '../components/ui';
import DishImage from '../components/DishImage.vue';
import QuantityControl from '../components/QuantityControl.vue';
import MealPicker from '../components/MealPicker.vue';
import DishDetail from '../components/DishDetail.vue';
import DishEditor from '../components/DishEditor.vue';
import CategoryManager from '../components/CategoryManager.vue';
import PocketItems from '../components/PocketItems.vue';
import ShareOrderSheet from '../components/ShareOrderSheet.vue';

const account = useAccountStore();
const menu = useMenuStore();
const planner = usePlannerStore();
const ui = useUiStore();
const route = useRoute();
const router = useRouter();
const mealPicker = ref(false);
const pocket = ref(false);
const detail = ref(false);
const editor = ref(false);
const categoryManager = ref(false);
const sharing = ref(false);
const detailDish = ref(null);
const editDish = ref(null);
const pendingDish = ref(null);
const menuContent = ref();
watch(
  () => route.query,
  (query) => {
    if (validDate(query.date)) ui.date = query.date;
    if (MEALS.some((m) => m.id === query.meal)) ui.meal = query.meal;
    if (query.choose === '1' && account.isSignedIn) mealPicker.value = true;
  },
  { immediate: true },
);
watch(
  () => ui.category,
  () => menuContent.value?.scrollIntoView({ block: 'start', inline: 'nearest' }),
  { flush: 'post' },
);
const activeMeal = computed(() => MEALS.find((meal) => meal.id === ui.meal));
const items = computed(() => (ui.meal ? planner.items(ui.date, ui.meal) : []));
const dishCount = computed(() => count(items.value));
const amount = computed(() => total(items.value));
const dirty = computed(() => ui.meal && planner.hasDraft(ui.date, ui.meal));
const saveLabel = computed(() => {
  if (!activeMeal.value) return '选择餐次';
  if (dirty.value) return `保存${activeMeal.value.name}`;
  return dishCount.value ? '已保存' : '保存菜谱';
});
const filtered = computed(() => {
  const keyword = ui.search.trim().toLowerCase();
  return menu.dishes.filter(
    (dish) =>
      (ui.category === null || dish.category === ui.category) &&
      (!keyword ||
        [dish.name, ...dish.ingredients].some((text) => text.toLowerCase().includes(keyword))),
  );
});
const quantity = (id) => items.value.find((item) => item.id === id)?.qty || 0;
async function adjust(dish, delta) {
  if (!ui.meal) {
    pendingDish.value = dish;
    mealPicker.value = true;
    return;
  }
  try {
    await planner.adjust(ui.date, ui.meal, dish.id, delta);
  } catch (error) {
    notify(error.message);
  }
}
async function chooseMeal(meal) {
  ui.selectMeal(meal);
  if (pendingDish.value) {
    const dish = pendingDish.value;
    pendingDish.value = null;
    await adjust(dish, 1);
  }
}
watch(mealPicker, (show) => {
  if (!show) pendingDish.value = null;
});
watch(
  () => account.isSignedIn,
  (signedIn) => {
    if (signedIn) return;
    ui.managing = false;
    editor.value = false;
    categoryManager.value = false;
    sharing.value = false;
    pendingDish.value = null;
  },
);
function openDetail(dish) {
  detailDish.value = dish;
  detail.value = true;
}
function openEditor(dish = null) {
  editDish.value = dish;
  detail.value = false;
  editor.value = true;
}
function showPocket() {
  if (!ui.meal) mealPicker.value = true;
  else pocket.value = true;
}
async function viewSharedPocket(meal) {
  ui.selectMeal(meal);
  try {
    await planner.load();
    pocket.value = true;
  } catch (error) {
    notify(error.message);
  }
}
async function save() {
  if (!ui.meal) {
    mealPicker.value = true;
    return;
  }
  try {
    const name = activeMeal.value.name;
    const date = ui.date;
    if (await planner.save(date, ui.meal)) {
      pocket.value = false;
      success(`${name}菜谱已保存`);
      router.push({ name: 'recipe-today', query: { date } });
    }
  } catch (error) {
    notify(error.message);
  }
}
async function clear() {
  if (!(await confirmAction('清空这一餐的餐袋？', '保存后才会更新这餐的菜谱，其他餐次不受影响。')))
    return;
  try {
    await planner.clear(ui.date, ui.meal);
  } catch (error) {
    notify(error.message);
  }
}
function savedDish() {
  ui.resetMenuFilter();
}
</script>

<template>
  <main class="order-page">
    <div class="order-scroll">
      <div class="order-controls">
        <div class="order-selection">
          <div class="order-date-row">
            <BaseDatePicker v-model="ui.date" show-weekday />
            <span v-if="account.isSignedIn" class="muted">
              {{ activeMeal ? '正在为' + activeMeal.name + '选菜' : '先选一餐，再开始点菜' }}
            </span>
          </div>
          <div class="meal-tabs" aria-label="选择点菜餐次">
            <button
              v-for="meal in MEALS"
              :key="meal.id"
              :class="{ active: ui.meal === meal.id }"
              :aria-pressed="ui.meal === meal.id"
              @click="chooseMeal(meal.id)"
            >
              <AppIcon :theme-role="meal.id" :name="meal.icon" :size="19" />
              {{ meal.name }}
              <span v-if="planner.items(ui.date, meal.id).length" class="meal-count">
                {{ count(planner.items(ui.date, meal.id)) }}
              </span>
            </button>
          </div>
        </div>
        <div class="menu-toolbar">
          <BaseSearch v-model="ui.search" />
          <BaseButton
            v-if="account.isSignedIn"
            variant="ghost"
            class="icon-button"
            :aria-label="ui.managing ? '结束管理菜单' : '管理菜单'"
            :aria-pressed="ui.managing"
            @click="ui.managing = !ui.managing"
          >
            <AppIcon :name="ui.managing ? 'check' : 'settings'" :size="20" />
          </BaseButton>
          <BaseButton
            v-if="account.isSignedIn"
            variant="secondary"
            class="add-dish-button"
            @click="openEditor()"
          >
            <AppIcon name="plus" :size="16" />
            添菜
          </BaseButton>
        </div>
      </div>
      <div v-if="account.isSignedIn && ui.managing" class="manage-hint">
        <span>点击菜品旁的编辑按钮修改菜品。</span>
        <BaseButton variant="secondary" size="small" @click="categoryManager = true">
          管理分类
        </BaseButton>
      </div>
      <div ref="menuContent" class="menu-content">
        <nav class="category-sidebar" aria-label="菜品大类">
          <button
            v-for="category in [null, ...menu.categories]"
            :key="category === null ? 0 : category"
            :class="{ active: ui.category === category }"
            :aria-pressed="ui.category === category"
            @click="ui.category = category"
          >
            <AppIcon theme-role="category" v-if="category === null" name="utensils" :size="17" />
            {{ category ?? '全部菜品' }}
            <span v-if="ui.category === category" class="category-indicator"></span>
          </button>
        </nav>
        <section class="dish-list" aria-label="菜品列表">
          <div class="list-heading">
            <h1>{{ ui.category ?? '好味菜单' }}</h1>
            <div class="list-heading-tools">
              <span>{{ filtered.length }} 道菜</span>
              <BaseButton
                v-if="account.isSignedIn"
                variant="secondary"
                size="small"
                @click="sharing = true"
              >
                <AppIcon name="share" :size="15" />
                分享点菜
              </BaseButton>
            </div>
          </div>
          <article v-for="dish in filtered" :key="dish.id" class="menu-dish">
            <button
              class="dish-image-button"
              :aria-label="`查看${dish.name}的配料`"
              @click="openDetail(dish)"
            >
              <DishImage :dish="dish" />
            </button>
            <div class="menu-dish-info">
              <button class="dish-name" @click="openDetail(dish)">{{ dish.name }}</button>
              <span class="dish-ingredients-preview">
                {{ dish.ingredients.slice(0, 3).join(' · ') }}
              </span>
              <span v-if="dish.tag" class="dish-tag">{{ dish.tag }}</span>
              <div class="dish-price-row">
                <strong class="price">
                  <small>¥</small>
                  {{ money(dish.price) }}
                </strong>
                <BaseButton
                  v-if="account.isSignedIn && ui.managing"
                  variant="secondary"
                  class="quantity-button"
                  :aria-label="`编辑${dish.name}`"
                  @click="openEditor(dish)"
                >
                  <AppIcon name="edit" :size="16" />
                </BaseButton>
                <QuantityControl
                  v-else-if="account.isSignedIn"
                  :quantity="quantity(dish.id)"
                  :name="dish.name"
                  :disabled="planner.busy"
                  @change="adjust(dish, $event)"
                />
              </div>
            </div>
          </article>
          <BaseEmpty
            v-if="!filtered.length"
            compact
            title="这里还没有菜品"
            :description="ui.search ? '换个菜名或配料搜搜看。' : undefined"
          >
            <BaseButton
              v-if="ui.search || account.isSignedIn"
              variant="secondary"
              size="small"
              @click="ui.search ? ui.resetMenuFilter() : openEditor()"
            >
              {{ ui.search ? '查看全部菜品' : '添加菜品' }}
            </BaseButton>
          </BaseEmpty>
          <p v-if="filtered.length" class="list-end">用心选一餐，平常也有滋味</p>
        </section>
      </div>
    </div>
    <aside class="order-pocket" aria-label="当前餐袋">
      <header class="order-pocket-heading">
        <span class="bag-icon">
          <AppIcon theme-role="bag" name="bag" :size="24" />
        </span>
        <div>
          <h2>{{ activeMeal ? `${activeMeal.name}餐袋` : '餐袋' }}</h2>
          <p v-if="activeMeal" class="muted">{{ ui.date }} · {{ dishCount }} 份</p>
        </div>
      </header>
      <div class="order-pocket-body">
        <PocketItems
          v-if="activeMeal"
          :items="items"
          :busy="planner.busy"
          :editable="account.isSignedIn"
          @adjust="adjust"
          @clear="clear"
        />
        <BaseEmpty v-else title="先选择一个餐次" compact />
      </div>
      <footer class="order-pocket-footer">
        <div v-if="activeMeal" class="order-pocket-total">
          <span>餐袋合计</span>
          <strong class="price">¥{{ money(amount) }}</strong>
        </div>
        <BaseButton
          v-if="account.isSignedIn"
          block
          :disabled="planner.busy || (!dirty && !!ui.meal)"
          :loading="planner.busy"
          @click="save"
        >
          {{ saveLabel }}
        </BaseButton>
        <BaseButton v-else block @click="account.openLogin()">登录后点菜</BaseButton>
      </footer>
    </aside>
    <div class="pocket-bar">
      <button class="pocket-summary" aria-label="查看当前餐袋" @click="showPocket">
        <span class="bag-icon">
          <AppIcon theme-role="bag" name="bag" :size="24" />
          <b v-if="dishCount">{{ dishCount }}</b>
        </span>
        <span>
          <strong v-if="dishCount" class="price">
            <small>¥</small>
            {{ money(amount) }}
          </strong>
          <strong v-else>{{ activeMeal ? '餐袋还是空的' : '先选一个餐次' }}</strong>
          <small>
            {{
              dishCount
                ? `${activeMeal.name} · ${items.length}道菜 ${dishCount}份${dirty ? ' · 待保存' : ' · 已保存'}`
                : '挑几道喜欢的菜吧'
            }}
          </small>
        </span>
      </button>
      <BaseButton
        v-if="account.isSignedIn"
        :disabled="planner.busy || (!dirty && !!ui.meal)"
        :loading="planner.busy"
        @click="save"
      >
        {{ saveLabel }}
      </BaseButton>
      <BaseButton v-else @click="account.openLogin()">登录后点菜</BaseButton>
    </div>
    <MealPicker v-model="mealPicker" @select="chooseMeal" />
    <DishDetail
      v-model="detail"
      :dish="detailDish"
      :editable="account.isSignedIn"
      :addable="account.isSignedIn"
      :busy="planner.busy"
      @edit="openEditor"
      @add="
        detail = false;
        adjust($event, 1);
      "
    />
    <DishEditor
      v-if="account.isSignedIn"
      v-model="editor"
      :dish="editDish"
      @saved="savedDish"
      @deleted="ui.resetMenuFilter()"
    />
    <CategoryManager v-if="account.isSignedIn" v-model="categoryManager" />
    <ShareOrderSheet
      v-if="account.isSignedIn"
      v-model="sharing"
      :date="ui.date"
      :meal="ui.meal"
      @view-pocket="viewSharedPocket"
    />
    <BaseSheet
      v-model="pocket"
      :title="(activeMeal?.name || '') + '餐袋'"
      :subtitle="`${ui.date} · ${items.length} 道菜，${dishCount} 份`"
    >
      <PocketItems
        :items="items"
        :busy="planner.busy"
        :editable="account.isSignedIn"
        @adjust="adjust"
        @clear="clear"
      />
      <template #footer>
        <div class="pocket-sheet-footer">
          <span>
            合计
            <strong class="price">¥{{ money(amount) }}</strong>
          </span>
          <BaseButton
            v-if="account.isSignedIn"
            :disabled="!dirty"
            :loading="planner.busy"
            @click="save"
          >
            {{ dirty ? '保存这餐菜谱' : '已保存' }}
          </BaseButton>
        </div>
      </template>
    </BaseSheet>
  </main>
</template>
