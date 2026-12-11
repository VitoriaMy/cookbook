<script setup>
import { Search as VanSearch } from 'vant';
const model = defineModel({ default: '' });
defineProps({
  placeholder: { type: String, default: '搜菜名、配料' },
  label: { type: String, default: '搜索菜名或配料' },
});
</script>
<template>
  <VanSearch
    v-model="model"
    :placeholder="placeholder"
    :aria-label="label"
    shape="round"
    class="base-search"
  />
</template>
