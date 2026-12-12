<script setup>
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { orderSharesApi } from '../api/orderShares';
import { SHARE_DURATIONS } from '../domain/orderShares';
import { MEALS } from '../domain/planner';
import { BaseButton, BaseSheet } from './ui';

const props = defineProps({ date: String, meal: String });
const emit = defineEmits(['view-pocket']);
const show = defineModel({ type: Boolean });
const router = useRouter();
const meal = ref('');
const minutes = ref(120);
const invitation = ref(null);
const busy = ref(false);
const error = ref('');
const copyStatus = ref('');
const linkField = ref();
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
  if (!open) return;
  meal.value = props.meal || '';
  invitation.value = null;
  error.value = '';
  copyStatus.value = '';
});

async function create() {
  if (!meal.value || busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    invitation.value = await orderSharesApi.create({
      date: props.date,
      meal: meal.value,
      minutes: minutes.value,
    });
  } catch (failure) {
    error.value = failure.message;
  } finally {
    busy.value = false;
  }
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
    <form id="share-order-form" class="account-form" @submit.prevent="create">
      <p v-if="isMock" class="muted">
        Mock 预览链接仅在当前浏览器可用。使用局域网共享版可以跨设备点菜。
      </p>
      <p v-else-if="isLoopback" class="muted">
        跨设备分享时，请用主机的局域网地址打开 Twinkle 再生成链接。
      </p>
      <p class="muted">{{ date }} · 访客提交的菜品会进入对应餐袋。</p>
      <template v-if="!invitation">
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
          <select v-model="minutes" :disabled="busy">
            <option
              v-for="duration in SHARE_DURATIONS"
              :key="duration.minutes"
              :value="duration.minutes"
            >
              {{ duration.label }}
            </option>
          </select>
        </label>
      </template>
      <template v-else>
        <label class="share-link-field">
          <span>点菜链接</span>
          <input ref="linkField" :value="link" readonly />
        </label>
        <p class="muted">有效至 {{ formatter.format(invitation.expiresAt) }}</p>
        <p v-if="copyStatus" class="muted" role="status">{{ copyStatus }}</p>
      </template>
      <p v-if="error" class="account-error" role="alert">{{ error }}</p>
    </form>
    <template #footer>
      <div v-if="invitation" class="account-actions">
        <BaseButton variant="secondary" @click="viewPocket">刷新并查看餐袋</BaseButton>
        <BaseButton @click="copy">复制链接</BaseButton>
      </div>
      <div v-else class="account-actions">
        <BaseButton variant="secondary" :disabled="!meal || busy" @click="viewPocket">
          刷新并查看餐袋
        </BaseButton>
        <BaseButton native-type="submit" form="share-order-form" :disabled="!meal" :loading="busy">
          生成链接
        </BaseButton>
      </div>
    </template>
  </BaseSheet>
</template>
