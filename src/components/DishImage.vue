<script setup>
import { ref, watch } from 'vue';
import { AppIcon } from './ui';
import { imageSource } from '../utils/assets';
const props = defineProps({ dish: { type: Object, required: true } });
const failed = ref(false);
watch(
  () => props.dish.image,
  () => {
    failed.value = false;
  },
);
</script>
<template>
  <div class="dish-image">
    <img
      v-if="dish.image && !failed"
      :src="imageSource(dish.image)"
      :alt="dish.name"
      loading="lazy"
      @error="failed = true"
    />
    <div v-else class="dish-placeholder">
      <AppIcon theme-role="dishPlaceholder" name="soup" :size="36" />
      <span>家常好味</span>
    </div>
  </div>
</template>
