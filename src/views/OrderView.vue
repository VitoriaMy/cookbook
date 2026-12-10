<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useMenuStore, usePlannerStore, useThemeStore, useUiStore } from '../stores';
import { MEALS, money, total, count, validDate } from '../domain/planner';
import { publicAsset } from '../utils/assets';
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

const menu = useMenuStore();
const planner = usePlannerStore();
const theme = useThemeStore();
const ui = useUiStore();
const route = useRoute();
const router = useRouter();
const mealPicker = ref(false);
const pocket = ref(false);
const detail = ref(false);
const editor = ref(false);
const detailDish = ref(null);
const editDish = ref(null);
const pendingDish = ref(null);
const orderScroll = ref();
const menuContent = ref();
let resizeObserver;
onMounted(() => {
  resizeObserver = new ResizeObserver(([entry]) => {
    orderScroll.value?.style.setProperty('--menu-viewport-height', `${entry.contentRect.height}px`);
  });
  resizeObserver.observe(orderScroll.value);
});
onBeforeUnmount(() => resizeObserver?.disconnect());
watch(
  () => route.query,
  (query) => {
    if (validDate(query.date)) ui.date = query.date;
    if (MEALS.some((m) => m.id === query.meal)) ui.meal = query.meal;
    if (query.choose === '1') mealPicker.value = true;
  },
  { immediate: true },
);
watch(
  () => ui.category,
  async () => {
    await nextTick();
    if (orderScroll.value && menuContent.value) {
      orderScroll.value.scrollTop +=
        menuContent.value.getBoundingClientRect().top -
        orderScroll.value.getBoundingClientRect().top;
    }
  },
);
const activeMeal = computed(() => MEALS.find((meal) => meal.id === ui.meal));
const items = computed(() => (ui.meal ? planner.items(ui.date, ui.meal) : []));
const dishCount = computed(() => count(items.value));
const amount = computed(() => total(items.value));
const dirty = computed(() => ui.meal && planner.hasDraft(ui.date, ui.meal));
const filtered = computed(() => {
  const keyword = ui.search.trim().toLowerCase();
  return menu.dishes.filter(
    (dish) =>
      (ui.category === '全部' || dish.category === ui.category) &&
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
      router.push({ path: '/today', query: { date } });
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
    <div ref="orderScroll" class="order-scroll">
      <section class="order-hero">
        <div>
          <span class="eyebrow">一日三餐 · 自有滋味</span>
          <h1>今天，也要好好吃饭。</h1>
          <p>把喜欢的味道，装进口袋。</p>
        </div>
        <img
          v-if="theme.current.artwork"
          class="theme-hero-art"
          :src="publicAsset(theme.current.artwork)"
          width="268"
          height="448"
          alt=""
        />
        <svg
          v-else
          class="hero-art"
          width="116"
          height="106"
          viewBox="0 0 116 106"
          fill="none"
          aria-hidden="true"
        >
          <ellipse cx="58" cy="88" rx="45" ry="8" fill="var(--line)" opacity=".55" />
          <path
            d="M22 47h75c-3 26-15 38-38 38S26 73 22 47Z"
            fill="var(--surface)"
            stroke="var(--accent)"
            stroke-width="2"
          />
          <ellipse
            cx="59"
            cy="46"
            rx="38"
            ry="13"
            fill="var(--accent-soft)"
            stroke="var(--accent)"
            stroke-width="2"
          />
          <path d="M31 44c0-14 13-26 29-26s29 12 29 26" fill="var(--surface)" />
          <path
            d="M35 40l5-2m4-9 4 3m9-9 1 4m12 0-2 5m9 4-4 2m-19-2 4 2m-13 6 4 1m17-4-3 3"
            stroke="var(--line)"
            stroke-width="2"
            stroke-linecap="round"
          />
          <path
            d="M39 15C24 11 27 0 27 0s14 1 12 15Zm0 0 5 8"
            fill="var(--accent)"
            stroke="var(--accent)"
            stroke-width="2"
          />
          <path
            d="m80 22 24-18m-18 22 25-18"
            stroke="var(--breakfast)"
            stroke-width="3"
            stroke-linecap="round"
          />
          <path d="M39 61c11 9 29 11 42 0" stroke="var(--line)" stroke-width="2" />
          <path d="M47 85v5h24v-5" stroke="var(--accent)" stroke-width="2" />
        </svg>
      </section>
      <div class="order-controls">
        <div class="order-selection">
          <div class="order-date-row">
            <BaseDatePicker v-model="ui.date" />
            <span class="muted">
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
            variant="ghost"
            class="icon-button"
            :aria-label="ui.managing ? '结束管理菜单' : '管理菜单'"
            :aria-pressed="ui.managing"
            @click="ui.managing = !ui.managing"
          >
            <AppIcon :name="ui.managing ? 'check' : 'settings'" :size="20" />
          </BaseButton>
          <BaseButton variant="secondary" class="add-dish-button" @click="openEditor()">
            <AppIcon name="plus" :size="16" />
            添菜
          </BaseButton>
        </div>
      </div>
      <div v-if="ui.managing" class="manage-hint">点击菜品旁的编辑按钮，可修改或删除菜单菜品。</div>
      <div ref="menuContent" class="menu-content">
        <nav class="category-sidebar" aria-label="菜品大类">
          <button
            v-for="category in ['全部', ...menu.categories]"
            :key="category"
            :class="{ active: ui.category === category }"
            :aria-pressed="ui.category === category"
            @click="ui.category = category"
          >
            <AppIcon theme-role="category" v-if="category === '全部'" name="utensils" :size="17" />
            {{ category === '全部' ? '全部菜品' : category }}
            <span v-if="ui.category === category" class="category-indicator"></span>
          </button>
        </nav>
        <section class="dish-list" aria-label="菜品列表">
          <div class="list-heading">
            <h2>{{ ui.category === '全部' ? '好味菜单' : ui.category }}</h2>
            <span>{{ filtered.length }} 道菜</span>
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
                  v-if="ui.managing"
                  variant="secondary"
                  class="quantity-button"
                  :aria-label="`编辑${dish.name}`"
                  @click="openEditor(dish)"
                >
                  <AppIcon name="edit" :size="16" />
                </BaseButton>
                <QuantityControl
                  v-else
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
            :description="ui.search ? '换个菜名或配料搜搜看。' : '把你喜欢的菜加进来吧。'"
          >
            <BaseButton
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
        :disabled="planner.busy || (!dirty && !!ui.meal)"
        :loading="planner.busy"
        @click="save"
      >
        {{
          !ui.meal
            ? '选择餐次'
            : dirty
              ? '保存' + activeMeal.name
              : dishCount
                ? '已保存'
                : '保存菜谱'
        }}
      </BaseButton>
    </div>
    <MealPicker v-model="mealPicker" @select="chooseMeal" />
    <DishDetail
      v-model="detail"
      :dish="detailDish"
      editable
      addable
      :busy="planner.busy"
      @edit="openEditor"
      @add="
        detail = false;
        adjust($event, 1);
      "
    />
    <DishEditor
      v-model="editor"
      :dish="editDish"
      @saved="savedDish"
      @deleted="ui.resetMenuFilter()"
    />
    <BaseSheet
      v-model="pocket"
      :title="(activeMeal?.name || '') + '餐袋'"
      :subtitle="`${ui.date} · ${items.length} 道菜，${dishCount} 份`"
    >
      <div v-if="items.length" class="pocket-items">
        <div class="pocket-tools">
          <span>这餐想吃的，都在这里</span>
          <BaseButton variant="text" size="small" :disabled="planner.busy" @click="clear">
            <AppIcon name="trash" :size="14" />
            清空
          </BaseButton>
        </div>
        <div v-for="item in items" :key="item.id" class="pocket-item">
          <DishImage :dish="item" />
          <div>
            <strong>{{ item.name }}</strong>
            <span class="price">¥{{ money(item.price) }}</span>
          </div>
          <QuantityControl
            :name="item.name"
            :quantity="item.qty"
            :disabled="planner.busy"
            @change="adjust(item, $event)"
          />
        </div>
      </div>
      <BaseEmpty v-else title="还没有选菜" description="先去挑几道喜欢的，装满这一餐。" compact />
      <template #footer>
        <div class="pocket-sheet-footer">
          <span>
            合计
            <strong class="price">¥{{ money(amount) }}</strong>
          </span>
          <BaseButton :disabled="!dirty" :loading="planner.busy" @click="save">
            {{ dirty ? '保存这餐菜谱' : '已保存' }}
          </BaseButton>
        </div>
      </template>
    </BaseSheet>
  </main>
</template>
