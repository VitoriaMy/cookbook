<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { orderSharesApi } from '../api/orderShares';
import { MEALS, count, money, total } from '../domain/planner';
import { createToken } from '../domain/token';
import { useThemeStore } from '../stores';
import { BaseButton, BaseEmpty, BaseSearch } from '../components/ui';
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
const busy = ref(false);
const error = ref('');
const invalid = ref(false);
const pending = ref(null);
const receipt = ref(null);
const detail = ref(false);
const dishDetail = ref(null);
const formatter = new Intl.DateTimeFormat('zh-CN', {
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

function handleError(failure) {
  error.value = failure.message;
  invalid.value = [404, 410].includes(failure.status);
  if (invalid.value) invitation.value = null;
}

async function load() {
  const token = route.params.token;
  loading.value = true;
  error.value = '';
  try {
    const result = await orderSharesApi.get(token);
    if (token === route.params.token) {
      if (!invitation.value && result.themeId) theme.useSharedTheme(result.themeId);
      invitation.value = result;
      invalid.value = false;
      if (!result.categories.includes(category.value)) category.value = '';
    }
  } catch (failure) {
    if (token === route.params.token) handleError(failure);
  } finally {
    if (token === route.params.token) loading.value = false;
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
    receipt.value = null;
    pending.value = null;
    busy.value = false;
    detail.value = false;
    if (token) load();
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  if (theme.shared) theme.useSharedTheme(null);
});

function adjust(id, delta) {
  quantities.value[id] = Math.min(99, Math.max(0, (quantities.value[id] || 0) + delta));
}

async function submit() {
  if (loading.value || busy.value || !selected.value.length) return;
  const token = route.params.token;
  pending.value ??= {
    submissionId: createToken(),
    items: selected.value.map(({ id, qty, price }) => ({ dishId: id, qty, price })),
  };
  busy.value = true;
  error.value = '';
  try {
    const result = await orderSharesApi.submit(token, pending.value);
    if (token === route.params.token) receipt.value = result;
  } catch (failure) {
    if (token !== route.params.token) return;
    handleError(failure);
    if (failure.status >= 400 && failure.status < 500) pending.value = null;
  } finally {
    if (token === route.params.token) busy.value = false;
  }
}
</script>

<template>
  <main class="shared-order-page">
    <div class="scroll-page">
      <p v-if="loading" class="muted" role="status">正在读取点菜链接…</p>
      <BaseEmpty
        v-else-if="receipt"
        title="点菜已提交"
        :description="`${receipt.date} · ${mealName} · ¥${money(receipt.total)}`"
      />
      <BaseEmpty v-else-if="!invitation" title="无法打开点菜链接" :description="error">
        <BaseButton v-if="!invalid" @click="load">重试</BaseButton>
      </BaseEmpty>
      <template v-else>
        <header class="page-intro share-order-intro">
          <div class="page-title-row"><h1>一起点菜</h1></div>
          <p>
            {{ invitation.date }} · {{ mealName }} · 有效至
            {{ formatter.format(invitation.expiresAt) }}
          </p>
        </header>
        <BaseSearch v-model="search" />
        <nav class="ingredient-categories" aria-label="菜品大类">
          <button type="button" :aria-pressed="!category" @click="category = ''">全部菜品</button>
          <button
            v-for="name in invitation.categories"
            :key="name"
            type="button"
            :aria-pressed="category === name"
            @click="category = name"
          >
            {{ name }}
          </button>
        </nav>
        <section class="dish-list shared-dishes" aria-label="共享菜品列表">
          <article v-for="dish in dishes" :key="dish.id" class="menu-dish">
            <button
              class="dish-image-button"
              :aria-label="`查看${dish.name}的配料`"
              @click="
                dishDetail = dish;
                detail = true;
              "
            >
              <DishImage :dish="dish" />
            </button>
            <div class="menu-dish-info">
              <button
                class="dish-name"
                @click="
                  dishDetail = dish;
                  detail = true;
                "
              >
                {{ dish.name }}
              </button>
              <div class="dish-price-row">
                <strong class="price">¥{{ money(dish.price) }}</strong>
                <QuantityControl
                  :name="dish.name"
                  :quantity="quantities[dish.id]"
                  :disabled="busy || !!pending"
                  @change="adjust(dish.id, $event)"
                />
              </div>
            </div>
          </article>
          <BaseEmpty v-if="!dishes.length" compact title="没有匹配的菜品" />
        </section>
      </template>
    </div>
    <footer v-if="invitation && !receipt && !loading" class="share-order-footer">
      <p v-if="error" class="account-error" role="alert">{{ error }}</p>
      <div>
        <span>{{ count(selected) }} 份 · ¥{{ money(total(selected)) }}</span>
        <BaseButton v-if="error && !pending" variant="secondary" size="small" @click="load">
          刷新菜单
        </BaseButton>
        <BaseButton :disabled="!selected.length" :loading="busy" @click="submit">
          {{ pending && error ? '重试提交' : '提交点菜' }}
        </BaseButton>
      </div>
    </footer>
    <DishDetail v-model="detail" :dish="dishDetail" />
  </main>
</template>
