<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { orderSharesApi } from '../api/orderShares';
import { MEALS } from '../domain/planner';
import { getTheme } from '../domain/themes';
import { useThemeStore } from '../stores';
import { renderShareCard } from '../utils/shareCard';
import { BaseButton, BaseSheet } from './ui';

const props = defineProps({ date: String, meal: String });
const show = defineModel({ type: Boolean });
const router = useRouter();
const theme = useThemeStore();
const meal = ref('');
const invitation = ref(null);
const deadlineInput = ref('');
const busy = ref(false);
const error = ref('');
const copyStatus = ref('');
const linkField = ref();
const qrUrl = ref('');
const qrError = ref('');
const qrRetry = ref(0);
let requestVersion = 0;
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
const savedDeadline = computed(() => {
  if (!invitation.value) return '';
  const date = new Date(invitation.value.deadlineAt);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
});

watch(show, (open) => {
  if (open) meal.value = props.meal || '';
});

watch([show, () => props.date, meal, () => theme.current.id], () => {
  invitation.value = null;
  deadlineInput.value = '';
  syncShare();
});

watch(savedDeadline, (value) => (deadlineInput.value = value));

onBeforeUnmount(() => {
  requestVersion++;
});

async function syncShare(deadlineAt) {
  const version = ++requestVersion;
  error.value = '';
  copyStatus.value = '';
  busy.value = show.value && !!meal.value;
  if (!busy.value) return;

  try {
    const settings = await orderSharesApi.create({
      date: props.date,
      meal: meal.value,
      deadlineAt,
      themeId: theme.current.id,
    });
    if (version === requestVersion) invitation.value = settings;
  } catch (failure) {
    if (version === requestVersion) error.value = failure.message;
  } finally {
    if (version === requestVersion) busy.value = false;
  }
}

function saveDeadline() {
  const cutoff = new Date(deadlineInput.value).getTime();
  if (Number.isFinite(cutoff)) syncShare(cutoff);
}

watch([link, () => invitation.value?.themeId, qrRetry], async ([url, themeId], _, onCleanup) => {
  qrUrl.value = '';
  qrError.value = '';
  if (!url) return;

  let active = true;
  let imageUrl;
  onCleanup(() => {
    active = false;
    if (imageUrl) URL.revokeObjectURL(imageUrl);
  });
  const { date, meal } = invitation.value;
  try {
    const image = await renderShareCard({
      link: url,
      date,
      meal: MEALS.find(({ id }) => id === meal).name,
      theme: getTheme(themeId),
    });
    if (!active) return;
    imageUrl = URL.createObjectURL(image);
    qrUrl.value = imageUrl;
  } catch {
    if (active) qrError.value = '二维码生成失败，请重试。';
  }
});

function download() {
  if (!qrUrl.value || !invitation.value || busy.value) return;
  const anchor = document.createElement('a');
  anchor.href = qrUrl.value;
  anchor.download = `Twinkle-${invitation.value.date}-${invitation.value.meal}.png`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
}

function openOrders() {
  const token = invitation.value?.token;
  if (!token) return;
  show.value = false;
  router.push({ name: 'shared-order', params: { token } });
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
</script>

<template>
  <BaseSheet v-model="show" title="分享点菜" size="compact">
    <div class="account-form">
      <div v-if="meal" class="share-qr">
        <img v-if="qrUrl" :src="qrUrl" alt="点菜二维码" width="880" height="960" />
        <template v-else-if="qrError">
          <p class="muted" role="alert">{{ qrError }}</p>
          <BaseButton variant="secondary" @click="qrRetry++">重新生成二维码</BaseButton>
        </template>
        <p v-else-if="busy || invitation" class="muted" role="status">正在准备二维码…</p>
      </div>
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
      </div>
      <template v-if="invitation">
        <form v-if="!invitation.completedAt" class="share-deadline" @submit.prevent="saveDeadline">
          <label class="share-link-field">
            <span>点餐截止时间</span>
            <input v-model="deadlineInput" type="datetime-local" required :disabled="busy" />
          </label>
          <BaseButton
            native-type="submit"
            variant="secondary"
            :disabled="busy || !deadlineInput || deadlineInput === savedDeadline"
          >
            更新截止时间
          </BaseButton>
        </form>
        <p v-else class="muted">本餐已结束点菜</p>
        <label class="share-link-field">
          <span>点菜链接</span>
          <input ref="linkField" :value="link" readonly />
        </label>
        <div class="share-link-actions">
          <p class="muted">点餐截止于 {{ formatter.format(invitation.deadlineAt) }}</p>
          <BaseButton variant="secondary" :disabled="busy" @click="copy">复制链接</BaseButton>
        </div>
        <BaseButton variant="secondary" :disabled="busy" @click="openOrders">
          查看共享点菜
        </BaseButton>
        <p v-if="copyStatus" class="muted" role="status">{{ copyStatus }}</p>
      </template>
      <p v-if="error" class="account-error" role="alert">{{ error }}</p>
      <BaseButton v-if="error && !invitation" variant="secondary" @click="syncShare()">
        重试
      </BaseButton>
      <p v-if="isMock" class="muted">
        Mock 预览链接仅在当前浏览器可用。使用局域网共享版可以跨设备点菜。
      </p>
      <p v-else-if="isLoopback" class="muted">
        跨设备分享时，请用主机的局域网地址打开 Twinkle 再生成链接。
      </p>
    </div>
    <template #footer>
      <div class="account-actions">
        <BaseButton variant="secondary" @click="show = false">取消</BaseButton>
        <BaseButton :disabled="!qrUrl || busy" @click="download">保存</BaseButton>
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
  inline-size: min(100%, 16rem, 46dvh);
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

.share-deadline {
  display: grid;
  gap: 0.5rem;
  min-inline-size: 0;
}

.share-deadline input {
  inline-size: 100%;
}
</style>
