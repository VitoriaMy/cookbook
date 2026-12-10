<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useMenuStore, usePlannerStore } from './stores';
import { BaseTabbar, BaseButton, BaseEmpty, AppIcon } from './components/ui';
import { useViewport } from './composables/useViewport';
import ThemePicker from './components/ThemePicker.vue';
useViewport();
const menu = useMenuStore();
const planner = usePlannerStore();
const route = useRoute();
const showHeaderNotes = computed(() => !route.meta.compactHeader);
const loading = ref(true);
const error = ref('');
async function load() {
  loading.value = true;
  error.value = '';
  const results = await Promise.allSettled([menu.load(), planner.load()]);
  error.value = results.find((result) => result.status === 'rejected')?.reason.message || '';
  loading.value = false;
}
onMounted(load);
</script>
<template>
  <div class="phone-shell">
    <header class="app-header">
      <a href="#/order" class="brand" aria-label="Twinkle café，返回点菜">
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
        <span class="brand-copy">
          <span class="brand-wordmark">
            Twinkle
            <em>café</em>
          </span>
          <small v-if="showHeaderNotes">三餐与菜谱</small>
        </span>
      </a>
      <div class="header-actions">
        <span v-if="showHeaderNotes" class="header-note">
          <AppIcon theme-role="headerNote" name="leaf" :size="15" />
          我的日常餐桌
        </span>
        <ThemePicker />
      </div>
    </header>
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
</template>
