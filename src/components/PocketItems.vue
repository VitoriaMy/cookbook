<script setup>
import { computed } from 'vue';
import { money } from '../domain/planner';
import { AppIcon, BaseButton, BaseEmpty } from './ui';
import DishImage from './DishImage.vue';
import QuantityControl from './QuantityControl.vue';

const props = defineProps({
  items: { type: Array, required: true },
  guestItems: { type: Array, default: () => [] },
  busy: Boolean,
  editable: Boolean,
  shared: Boolean,
});
defineEmits(['adjust', 'clear', 'detail']);

const groups = computed(() => {
  const mine = {
    label: props.shared ? '我的点菜' : '',
    items: props.items,
    editable: props.editable,
  };
  if (!props.shared) return [mine];
  return [mine, { label: '访客点菜', items: props.guestItems, editable: false }];
});
</script>

<template>
  <section
    v-for="group in groups"
    :key="group.label"
    class="pocket-items"
    :aria-label="group.label || undefined"
  >
    <div v-if="group.label || group.items.length" class="pocket-tools">
      <div>
        <strong v-if="group.label">{{ group.label }} ·</strong>
        <span>{{ group.items.length }} 道菜</span>
      </div>
      <BaseButton
        v-if="group.editable && group.items.length"
        variant="text"
        size="small"
        :disabled="busy"
        @click="$emit('clear')"
      >
        <AppIcon name="trash" :size="14" />
        {{ shared ? '清空我的点菜' : '清空' }}
      </BaseButton>
    </div>
    <div v-for="item in group.items" :key="item.id" class="pocket-item">
      <button
        v-if="item.ingredients"
        type="button"
        class="pocket-item-preview"
        :aria-label="`查看${item.name}的菜品详情`"
        @click="$emit('detail', item)"
      >
        <DishImage :dish="item" />
      </button>
      <DishImage v-else :dish="item" />
      <div>
        <strong>{{ item.name }}</strong>
        <span class="price">¥{{ money(item.price) }}</span>
        <small v-if="!group.editable" class="muted">{{ item.qty }} 份</small>
      </div>
      <QuantityControl
        v-if="group.editable"
        :name="item.name"
        :quantity="item.qty"
        :disabled="busy"
        @change="$emit('adjust', item, $event)"
      />
    </div>
    <BaseEmpty
      v-if="!group.items.length"
      :title="group.label === '访客点菜' ? '暂无访客提交' : '还没有选菜'"
      compact
    />
  </section>
</template>
