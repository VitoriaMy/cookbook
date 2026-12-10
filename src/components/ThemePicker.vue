<script setup>
import { ref } from 'vue';
import { useThemeStore } from '../stores';
import { THEMES, getTheme } from '../domain/themes';
import { AppIcon, BaseButton, BaseSheet, notify } from './ui';

const theme = useThemeStore();
const open = ref(false);
function select(id) {
  if (!theme.select(id)) notify('主题已切换，但浏览器无法保存偏好，下次打开需重新选择。');
}
function swatches(id) {
  const { colors } = getTheme(id);
  return {
    '--preview-paper': colors.paper,
    '--preview-surface': colors.surface,
    '--preview-accent': colors.accent,
    '--preview-soft': colors['accent-soft'],
    '--preview-line': colors.line,
  };
}
</script>
<template>
  <BaseButton
    variant="secondary"
    class="theme-trigger"
    aria-label="切换页面主题"
    :aria-expanded="open"
    @click="open = true"
  >
    <AppIcon name="palette" :size="18" />
    <span>主题</span>
  </BaseButton>
  <BaseSheet v-model="open" title="选一种餐桌心情" subtitle="点击即可切换，自动记住你的选择。">
    <div class="theme-options" aria-label="内置页面主题">
      <button
        v-for="item in THEMES"
        :key="item.id"
        class="theme-option"
        :class="{ selected: theme.selected === item.id }"
        :aria-label="item.name"
        :aria-pressed="theme.selected === item.id"
        @click="select(item.id)"
      >
        <span class="theme-preview" :style="swatches(item.id)" aria-hidden="true">
          <span class="theme-preview-header"></span>
          <span class="theme-preview-card">
            <i></i>
            <i></i>
            <i></i>
          </span>
          <span class="theme-preview-bar"></span>
        </span>
        <span class="theme-option-heading">
          <strong>{{ item.name }}</strong>
          <AppIcon v-if="theme.selected === item.id" name="check" :size="18" />
        </span>
        <small>{{ item.description }}</small>
      </button>
    </div>
    <p class="theme-status" role="status">当前主题：{{ theme.current.name }}</p>
    <template #footer><BaseButton block @click="open = false">完成</BaseButton></template>
  </BaseSheet>
</template>
