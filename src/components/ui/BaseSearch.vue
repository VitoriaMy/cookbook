<script setup>
import { Search as VanSearch } from 'vant';
const model = defineModel({ default: '' });
</script>
<template>
  <VanSearch
    v-model="model"
    placeholder="搜菜名、配料"
    aria-label="搜索菜名或配料"
    shape="round"
    class="base-search"
  />
</template>
