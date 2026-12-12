<script setup>
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { orderSharesApi } from '../api/orderShares';
import { SHARE_DURATIONS } from '../domain/orderShares';
import { MEALS } from '../domain/planner';
import { getTheme, THEMES } from '../domain/themes';
import { useThemeStore } from '../stores';
import { renderShareCard } from '../utils/shareCard';
import { BaseButton, BaseSheet } from './ui';

const props = defineProps({ date: String, meal: String });
const emit = defineEmits(['view-pocket']);
const show = defineModel({ type: Boolean });
const router = useRouter();
const theme = useThemeStore();
const meal = ref('');
const minutes = ref(120);
const themeId = ref('');
const invitation = ref(null);
const loading = ref(false);
const busy = ref(false);
const error = ref('');
const copyStatus = ref('');
const linkField = ref();
const qrUrl = ref('');
const qrError = ref('');
const qrRetry = ref(0);
const isMock = import.meta.env.VITE_USE_MOCK !== 'false';
const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
const formatter = new Intl.DateTimeFormat('zh-CN', {
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
const link = computed(() => {
  if (!invitation.value) return '';
  const { href } = router.resolve({
    name: 'shared-order',
    params: { token: invitation.value.token },
  });
  return new URL(href, window.location.href).href;
});

watch(show, (open) => {
  if (open) meal.value = props.meal || '';
});

watch([show, () => props.date, meal], async ([open, date, selectedMeal], _, onCleanup) => {
  invitation.value = null;
  loading.value = false;
  error.value = '';
  copyStatus.value = '';
  minutes.value = 120;
  themeId.value = theme.current.id;
  if (!open || !selectedMeal) return;

  let active = true;
  onCleanup(() => (active = false));
  loading.value = true;
  try {
    const settings = await orderSharesApi.find(date, selectedMeal);
    if (!active || !settings) return;
    invitation.value = settings;
    minutes.value = settings.minutes ?? 120;
    themeId.value = settings.themeId ?? theme.current.id;
  } catch (failure) {
    if (active) error.value = failure.message;
  } finally {
    if (active) loading.value = false;
  }
});

watch([invitation, qrRetry], async ([settings], _, onCleanup) => {
  qrUrl.value = '';
  qrError.value = '';
  if (!settings) return;

  let active = true;
  let url;
  onCleanup(() => {
    active = false;
    if (url) URL.revokeObjectURL(url);
  });
  try {
    const image = await renderShareCard({
      link: link.value,
      date: settings.date,
      meal: MEALS.find(({ id }) => id === settings.meal).name,
      theme: getTheme(settings.themeId ?? theme.current.id),
    });
    if (!active) return;
    url = URL.createObjectURL(image);
    qrUrl.value = url;
  } catch {
    if (active) qrError.value = '二维码生成失败，请重试。';
  }
});

async function save() {
  if (!meal.value || loading.value || busy.value) return;
  busy.value = true;
  error.value = '';
  copyStatus.value = '';
  try {
    invitation.value = await orderSharesApi.create({
      date: props.date,
      meal: meal.value,
      minutes: minutes.value,
      themeId: themeId.value,
    });
  } catch (failure) {
    error.value = failure.message;
  } finally {
    busy.value = false;
  }
}

function download() {
  if (!qrUrl.value || !invitation.value) return;
  const anchor = document.createElement('a');
  anchor.href = qrUrl.value;
  anchor.download = `Twinkle-${invitation.value.date}-${invitation.value.meal}.png`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
}

async function copy() {
  try {
    await navigator.clipboard.writeText(link.value);
    copyStatus.value = '链接已复制';
  } catch {
    linkField.value?.focus();
    linkField.value?.select();
    copyStatus.value = '链接已选中，可以手动复制';
  }
}

function viewPocket() {
  show.value = false;
  emit('view-pocket', meal.value);
}
</script>

<template>
  <BaseSheet v-model="show" title="分享点菜" size="compact" :dismissible="!busy">
    <form id="share-order-form" class="account-form" @submit.prevent="save">
      <p v-if="isMock" class="muted">
        Mock 预览链接仅在当前浏览器可用。使用局域网共享版可以跨设备点菜。
      </p>
      <p v-else-if="isLoopback" class="muted">
        跨设备分享时，请用主机的局域网地址打开 Twinkle 再生成链接。
      </p>
      <p class="muted">{{ date }} · 每餐一个固定链接，更新设置后原链接继续使用。</p>
      <div class="share-settings">
        <label class="ingredient-field">
          <span>餐次</span>
          <select v-model="meal" required :disabled="busy">
            <option disabled value="">选择餐次</option>
            <option v-for="option in MEALS" :key="option.id" :value="option.id">
              {{ option.name }}
            </option>
          </select>
        </label>
        <label class="ingredient-field">
          <span>有效期</span>
          <select v-model="minutes" :disabled="busy || loading">
            <option
              v-for="duration in SHARE_DURATIONS"
              :key="duration.minutes"
              :value="duration.minutes"
            >
              {{ duration.label }}
            </option>
          </select>
        </label>
        <label class="ingredient-field">
          <span>分享主题</span>
          <select v-model="themeId" :disabled="busy || loading">
            <option v-for="option in THEMES" :key="option.id" :value="option.id">
              {{ option.name }}
            </option>
          </select>
        </label>
      </div>
      <p v-if="loading" class="muted" role="status">正在读取分享设置…</p>
      <template v-if="invitation">
        <label class="share-link-field">
          <span>点菜链接</span>
          <input ref="linkField" :value="link" readonly />
        </label>
        <div class="share-link-actions">
          <p class="muted">有效至 {{ formatter.format(invitation.expiresAt) }}</p>
          <BaseButton variant="secondary" :disabled="busy" @click="copy">复制链接</BaseButton>
        </div>
        <p v-if="copyStatus" class="muted" role="status">{{ copyStatus }}</p>
        <div class="share-qr">
          <template v-if="qrUrl">
            <img :src="qrUrl" alt="点菜二维码" width="880" height="1120" />
            <BaseButton variant="secondary" @click="download">下载二维码</BaseButton>
          </template>
          <template v-else-if="qrError">
            <p class="muted" role="alert">{{ qrError }}</p>
            <BaseButton variant="secondary" @click="qrRetry++">重新生成二维码</BaseButton>
          </template>
          <p v-else class="muted" role="status">正在生成二维码…</p>
        </div>
      </template>
      <p v-if="error" class="account-error" role="alert">{{ error }}</p>
    </form>
    <template #footer>
      <div class="account-actions">
        <BaseButton variant="secondary" :disabled="!meal || busy" @click="viewPocket">
          刷新并查看餐袋
        </BaseButton>
        <BaseButton
          native-type="submit"
          form="share-order-form"
          :disabled="!meal || loading"
          :loading="busy"
        >
          {{ invitation ? '更新设置' : '生成链接' }}
        </BaseButton>
      </div>
    </template>
  </BaseSheet>
</template>

<style scoped>
.share-settings {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 7rem), 1fr));
  gap: 0.625rem;
}

.share-qr {
  display: grid;
  justify-items: center;
  gap: 0.625rem;
}

.share-qr img {
  display: block;
  inline-size: min(100%, 16rem);
  block-size: auto;
  border-radius: 0.875rem;
}

.share-link-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}
</style>
