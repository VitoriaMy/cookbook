<script setup>
import { computed, onBeforeUnmount, ref, watch, watchEffect } from 'vue';
import { useRoute } from 'vue-router';
import { orderSharesApi } from '../api/orderShares';
import { MEALS, count, money, total } from '../domain/planner';
import { createToken } from '../domain/token';
import { useThemeStore } from '../stores';
import { BaseButton, BaseEmpty, BaseSearch, confirmAction } from '../components/ui';
import DishDetail from '../components/DishDetail.vue';
import DishImage from '../components/DishImage.vue';
import QuantityControl from '../components/QuantityControl.vue';

const route = useRoute();
const theme = useThemeStore();
const invitation = ref(null);
const quantities = ref({});
const category = ref('');
const search = ref('');
const loading = ref(false);
const fetching = ref(false);
const busy = ref(false);
const error = ref('');
const status = ref('');
const detail = ref(false);
const dishDetail = ref(null);
let guestId;
const deadlineFormat = new Intl.DateTimeFormat('zh-CN', {
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

const mealName = computed(() => MEALS.find(({ id }) => id === invitation.value?.meal)?.name);
const menu = computed(() => invitation.value?.dishes ?? []);
const dishes = computed(() => {
  const keyword = search.value.trim().toLowerCase();
  return menu.value.filter(
    (dish) =>
      (!category.value || dish.category === category.value) &&
      `${dish.name} ${dish.ingredients.join(' ')}`.toLowerCase().includes(keyword),
  );
});
const selected = computed(() =>
  menu.value
    .filter(({ id }) => quantities.value[id])
    .map((dish) => ({ ...dish, qty: quantities.value[dish.id] })),
);
const dirty = computed(() => {
  const own = invitation.value?.mine?.items ?? [];
  return (
    own.length !== selected.value.length || own.some(({ id, qty }) => qty !== quantities.value[id])
  );
});
const bagItems = computed(() => invitation.value?.bag ?? []);

function guestCredential(token) {
  const key = `twinkle-share-guest-v1:${token}`;
  const fallback = createToken();
  try {
    const saved = localStorage.getItem(key);
    if (/^[0-9a-f]{32}$/.test(saved)) return saved;
    localStorage.setItem(key, fallback);
  } catch {
    // Keep the identity for this open page when browser storage is unavailable.
  }
  return fallback;
}

function adopt(result, keepEdits = false) {
  const previous = invitation.value?.mine;
  invitation.value = result;
  if ((theme.shared ?? null) !== (result.themeId ?? null)) theme.useSharedTheme(result.themeId);
  if (result.completedAt) {
    detail.value = false;
    error.value = '';
  }
  if (!result.categories.includes(category.value)) category.value = '';
  if (!keepEdits || !result.mine || previous?.revision !== result.mine.revision) {
    quantities.value = Object.fromEntries(
      (result.mine?.items ?? []).map(({ id, qty }) => [id, qty]),
    );
  }
}

function fail(failure) {
  error.value = failure.message;
  if (failure.status === 404) invitation.value = null;
}

async function load(keepEdits = false, background = false) {
  const token = route.params.token;
  if (!token || busy.value || fetching.value) return;
  const credential = guestId;
  fetching.value = true;
  if (!background) {
    loading.value = true;
    error.value = '';
    status.value = '';
  }
  try {
    const result = await orderSharesApi.get(token, credential);
    if (guestId === credential) adopt(result, keepEdits);
  } catch (failure) {
    if (guestId === credential && !background) fail(failure);
  } finally {
    if (guestId === credential) {
      fetching.value = false;
      loading.value = false;
    }
  }
}

watch(
  () => route.params.token,
  (token) => {
    if (theme.shared) theme.useSharedTheme(null);
    invitation.value = null;
    quantities.value = {};
    category.value = '';
    search.value = '';
    busy.value = false;
    fetching.value = false;
    loading.value = false;
    detail.value = false;
    guestId = token && guestCredential(token);
    if (token) load();
  },
  { immediate: true },
);

watchEffect((onCleanup) => {
  const share = invitation.value;
  if (!share || share.completedAt || fetching.value || busy.value) return;
  // The server clock determines when the public page should switch to read-only.
  const delay = Math.min(15_000, Math.max(500, share.deadlineAt - share.serverNow));
  const timer = setTimeout(() => load(true, true), delay);
  onCleanup(() => clearTimeout(timer));
});

onBeforeUnmount(() => {
  guestId = undefined;
  if (theme.shared) theme.useSharedTheme(null);
});

function adjust(id, delta) {
  quantities.value[id] = Math.min(99, Math.max(0, (quantities.value[id] || 0) + delta));
  status.value = '';
}

async function changeOrder(operation, message) {
  const credential = guestId;
  let refresh = false;
  busy.value = true;
  error.value = '';
  status.value = '';
  try {
    const result = await operation(route.params.token, credential);
    if (guestId !== credential) return;
    adopt(result);
    status.value = message;
  } catch (failure) {
    if (guestId === credential) {
      fail(failure);
      refresh = failure.status === 409;
    }
  } finally {
    if (guestId === credential) {
      busy.value = false;
      if (refresh) load(true, true);
    }
  }
}

function submit() {
  if (!dirty.value || !invitation.value?.mine || fetching.value || busy.value) return;
  const revision = invitation.value.mine.revision;
  const items = selected.value.map(({ id, qty, price }) => ({ dishId: id, qty, price }));
  return changeOrder(
    (token, credential) => orderSharesApi.submit(token, { revision, items }, credential),
    '我的点菜已保存',
  );
}

async function complete() {
  if (
    !invitation.value?.owner ||
    invitation.value.completedAt ||
    busy.value ||
    fetching.value ||
    dirty.value
  )
    return;
  const approved = await confirmAction(
    '结束这餐点菜？',
    '点菜记录会汇总到对应餐袋，之后所有人均可查看。',
  );
  if (!approved || !invitation.value?.owner || invitation.value.completedAt || busy.value) return;
  if (fetching.value) return;
  return changeOrder((token) => orderSharesApi.complete(token), '已汇总到餐袋');
}

function openDish(dish) {
  dishDetail.value = dish;
  detail.value = true;
}
</script>

<template>
  <main class="shared-order-page">
    <div class="scroll-page shared-order-content">
      <p v-if="loading && !invitation" class="muted" role="status">正在读取点菜…</p>
      <BaseEmpty v-else-if="!invitation" title="无法打开点菜链接" :description="error">
        <BaseButton @click="load()">重试</BaseButton>
      </BaseEmpty>
      <template v-else>
        <header class="share-order-intro">
          <div>
            <h1>一起点菜</h1>
            <p>{{ invitation.date }} · {{ mealName }}</p>
            <p>点餐截止于 {{ deadlineFormat.format(invitation.deadlineAt) }}</p>
          </div>
          <strong v-if="invitation.completedAt" class="shared-order-state">本餐已结束点菜</strong>
          <BaseButton
            v-else-if="invitation.owner"
            variant="secondary"
            :disabled="busy || fetching || dirty"
            @click="complete"
          >
            结束点菜
          </BaseButton>
        </header>
        <p v-if="status" class="shared-order-message" role="status">{{ status }}</p>
        <p v-if="error" class="account-error shared-order-message" role="alert">{{ error }}</p>
        <div class="shared-order-columns" :class="{ 'is-complete': invitation.completedAt }">
          <section class="shared-records" aria-labelledby="shared-record-title">
            <header class="shared-record-heading">
              <div>
                <h2 id="shared-record-title">共享餐袋</h2>
                <p class="muted">{{ count(bagItems) }} 份 · ¥{{ money(total(bagItems)) }}</p>
              </div>
              <BaseButton
                variant="secondary"
                size="small"
                :loading="loading"
                :disabled="busy || fetching"
                @click="load(true)"
              >
                刷新记录
              </BaseButton>
            </header>
            <p v-if="!bagItems.length" class="muted">餐袋还是空的</p>
            <template v-else>
              <div class="shared-record shared-record-list">
                <ul>
                  <li v-for="item in bagItems" :key="item.id">
                    <span>{{ item.name }} × {{ item.qty }}</span>
                    <span>¥{{ money(item.price * item.qty) }}</span>
                  </li>
                </ul>
              </div>
              <details class="shared-by-person">
                <summary>按点菜人查看</summary>
                <div class="shared-record-list">
                  <div
                    v-for="record in invitation.orders"
                    :key="record.label"
                    class="shared-record"
                  >
                    <strong>{{ record.label }}</strong>
                    <ul>
                      <li v-for="item in record.items" :key="item.id">
                        <span>{{ item.name }} × {{ item.qty }}</span>
                        <span>¥{{ money(item.price * item.qty) }}</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </details>
            </template>
          </section>
          <section v-if="!invitation.completedAt" class="shared-menu" aria-label="点菜菜单">
            <h2>我的点菜</h2>
            <BaseSearch v-model="search" />
            <div class="ingredient-categories" role="group" aria-label="筛选菜品大类">
              <button type="button" :aria-pressed="!category" @click="category = ''">
                全部菜品
              </button>
              <button
                v-for="name in invitation.categories"
                :key="name"
                type="button"
                :aria-pressed="category === name"
                @click="category = name"
              >
                {{ name }}
              </button>
            </div>
            <div class="dish-list shared-dishes">
              <article v-for="dish in dishes" :key="dish.id" class="menu-dish">
                <button
                  class="dish-image-button"
                  :aria-label="`查看${dish.name}的配料`"
                  @click="openDish(dish)"
                >
                  <DishImage :dish="dish" />
                </button>
                <div class="menu-dish-info">
                  <button class="dish-name" @click="openDish(dish)">{{ dish.name }}</button>
                  <div class="dish-price-row">
                    <strong class="price">¥{{ money(dish.price) }}</strong>
                    <QuantityControl
                      :name="dish.name"
                      :quantity="quantities[dish.id]"
                      :disabled="busy || loading"
                      :increase-disabled="dish.unavailable"
                      @change="adjust(dish.id, $event)"
                    />
                  </div>
                </div>
              </article>
              <BaseEmpty v-if="!dishes.length" compact title="没有匹配的菜品" />
            </div>
          </section>
        </div>
      </template>
    </div>
    <footer v-if="invitation && !invitation.completedAt" class="share-order-footer">
      <div>
        <span>我的选择 · {{ count(selected) }} 份 · ¥{{ money(total(selected)) }}</span>
        <BaseButton :disabled="!dirty || fetching" :loading="busy" @click="submit">
          保存我的点菜
        </BaseButton>
      </div>
    </footer>
    <DishDetail v-model="detail" :dish="dishDetail" />
  </main>
</template>
