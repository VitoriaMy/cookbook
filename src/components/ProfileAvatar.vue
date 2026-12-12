<script setup>
import { computed } from 'vue';
import { AVATARS } from '../domain/account';
import { publicAsset } from '../utils/assets';
import { AppIcon } from './ui';

const props = defineProps({ avatar: String });
const option = computed(() => AVATARS.find(({ id }) => id === props.avatar));
</script>

<template>
  <span class="profile-avatar" :class="{ 'profile-avatar-guest': !option }" aria-hidden="true">
    <img v-if="option?.image" :src="publicAsset(option.image)" alt="" />
    <AppIcon v-else :name="option?.icon || 'user'" :size="22" />
  </span>
</template>
