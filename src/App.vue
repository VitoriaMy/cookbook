<script setup>
import { onMounted, ref } from 'vue';
import { useMenuStore, usePlannerStore } from './stores';
import { BaseTabbar, BaseButton, BaseEmpty, AppIcon } from './components/ui';
import { publicAsset } from './utils/assets';
import { useViewport } from './composables/useViewport';
useViewport();
const menu = useMenuStore();
const planner = usePlannerStore();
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
      <a href="#/order" class="brand" aria-label="三餐有味，返回点菜">
        <img :src="publicAsset('assets/logo.svg')" alt="" />
        <span>
          三餐有味
          <small>DAILY TABLE</small>
        </span>
      </a>
      <span class="header-note">
        <AppIcon name="leaf" :size="15" />
        我的日常餐桌
      </span>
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
