<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useAccountStore, useMenuStore, usePlannerStore } from './stores';
import { SESSION_KEY } from './api/session';
import { BaseTabbar, BaseButton, BaseEmpty, AppIcon } from './components/ui';
import ThemePicker from './components/ThemePicker.vue';
import AccountMenu from './components/AccountMenu.vue';
const account = useAccountStore();
const menu = useMenuStore();
const planner = usePlannerStore();
const route = useRoute();
const loading = ref(true);
const error = ref('');
async function load() {
  loading.value = true;
  error.value = '';
  const results = await Promise.allSettled([menu.load(), planner.load(), account.restore()]);
  error.value =
    results.slice(0, 2).find((result) => result.status === 'rejected')?.reason.message || '';
  loading.value = false;
}
function syncSession(event) {
  if (
    !route.meta.standalone &&
    event.storageArea === localStorage &&
    (event.key === SESSION_KEY || event.key === null)
  ) {
    account.restore();
  }
}
watch(
  () => !!route.matched.length && !route.meta.standalone,
  (usesWorkspace) => {
    if (usesWorkspace) load();
  },
  { immediate: true },
);
onMounted(() => window.addEventListener('storage', syncSession));
onUnmounted(() => window.removeEventListener('storage', syncSession));
</script>
<template>
  <RouterView v-if="route.meta.standalone" />
  <div v-else class="phone-shell">
    <header class="app-header">
      <a href="#/order" class="brand" aria-label="Twinkle，返回点菜">
        <AppIcon theme-role="brand" name="brand" :size="35" class="brand-logo">
          <svg class="brand-logo" viewBox="0 0 64 64" aria-hidden="true">
            <rect width="64" height="64" rx="18" fill="var(--accent)" />
            <g
              fill="none"
              stroke="var(--on-accent)"
              stroke-width="2.6"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M15 30h34c-1 13-7 20-17 20S16 43 15 30Z" />
              <path d="M24 54h16M26 23c-6-7 5-7 0-14M37 23c-6-7 5-7 0-14" />
            </g>
          </svg>
        </AppIcon>
        <span class="brand-wordmark">Twinkle</span>
      </a>
      <div class="header-actions">
        <ThemePicker />
        <AccountMenu />
      </div>
    </header>
    <div class="app-workspace">
      <main v-if="loading" class="loading-page" aria-live="polite">
        <AppIcon name="loading" :size="30" class="spin" />
        <p>正在准备你的餐桌…</p>
      </main>
      <main v-else-if="error" class="loading-page">
        <BaseEmpty title="餐桌暂时没准备好" :description="error">
          <BaseButton @click="load">重新加载</BaseButton>
        </BaseEmpty>
      </main>
      <RouterView v-else />
      <BaseTabbar />
    </div>
  </div>
</template>
