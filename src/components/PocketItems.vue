<script setup>
import { money } from '../domain/planner';
import { AppIcon, BaseButton, BaseEmpty } from './ui';
import DishImage from './DishImage.vue';
import QuantityControl from './QuantityControl.vue';

defineProps({ items: { type: Array, required: true }, busy: Boolean, editable: Boolean });
defineEmits(['adjust', 'clear']);
</script>

<template>
  <div v-if="items.length" class="pocket-items">
    <div class="pocket-tools">
      <span>{{ items.length }} 道菜</span>
      <BaseButton
        v-if="editable"
        variant="text"
        size="small"
        :disabled="busy"
        @click="$emit('clear')"
      >
        <AppIcon name="trash" :size="14" />
        清空
      </BaseButton>
    </div>
    <div v-for="item in items" :key="item.id" class="pocket-item">
      <DishImage :dish="item" />
      <div>
        <strong>{{ item.name }}</strong>
        <span class="price">¥{{ money(item.price) }}</span>
        <small v-if="!editable" class="muted">{{ item.qty }} 份</small>
      </div>
      <QuantityControl
        v-if="editable"
        :name="item.name"
        :quantity="item.qty"
        :disabled="busy"
        @change="$emit('adjust', item, $event)"
      />
    </div>
  </div>
  <BaseEmpty v-else title="还没有选菜" compact />
</template>
