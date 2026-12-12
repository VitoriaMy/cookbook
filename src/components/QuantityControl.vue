<script setup>
import { BaseButton, AppIcon } from './ui';
defineProps({
  quantity: { type: Number, default: 0 },
  name: String,
  disabled: Boolean,
  increaseDisabled: Boolean,
});
defineEmits(['change']);
</script>
<template>
  <div class="quantity-control">
    <BaseButton
      v-if="quantity"
      variant="secondary"
      class="quantity-button"
      :aria-label="`减少${name}一份`"
      :disabled="disabled"
      @click="$emit('change', -1)"
    >
      <AppIcon name="minus" :size="17" />
    </BaseButton>
    <span v-if="quantity" :aria-label="`${name}已选${quantity}份`">{{ quantity }}</span>
    <BaseButton
      class="quantity-button"
      :aria-label="`添加${name}一份`"
      :disabled="disabled || increaseDisabled || quantity >= 99"
      @click="$emit('change', 1)"
    >
      <AppIcon name="plus" :size="17" />
    </BaseButton>
  </div>
</template>
