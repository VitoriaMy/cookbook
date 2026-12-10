<script setup>
import AppIcon from './AppIcon.vue';
defineProps({
  title: String,
  description: String,
  icon: { type: String, default: 'soup' },
  compact: Boolean,
});
</script>
<template>
  <div :class="['base-empty', { compact }]">
    <span class="empty-icon"><AppIcon theme-role="empty" :name="icon" :size="34" /></span>
    <h3>{{ title }}</h3>
    <p v-if="description">{{ description }}</p>
    <slot />
  </div>
</template>
