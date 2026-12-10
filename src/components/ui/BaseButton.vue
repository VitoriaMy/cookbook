<script setup>
import { Button as VanButton } from 'vant';
defineOptions({ inheritAttrs: false });
defineProps({
  variant: { type: String, default: 'primary' },
  size: { type: String, default: 'normal' },
  loading: Boolean,
  disabled: Boolean,
  block: Boolean,
});
</script>
<template>
  <VanButton
    v-bind="$attrs"
    :type="variant === 'danger' ? 'danger' : variant === 'primary' ? 'primary' : 'default'"
    :size="size"
    :loading="loading"
    :disabled="disabled"
    :block="block"
    :class="['base-button', `button-${variant}`]"
  >
    <slot />
  </VanButton>
</template>
