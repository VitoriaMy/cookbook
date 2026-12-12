<script setup>
import { AppIcon, BaseButton } from './ui';

defineProps({ share: Object, loading: Boolean, ending: Boolean, disabled: Boolean });
defineEmits(['share', 'refresh', 'cutoff']);

const formatter = new Intl.DateTimeFormat('zh-CN', {
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
</script>

<template>
  <div class="pocket-sharing" aria-label="餐袋分享">
    <p v-if="share" class="muted">
      {{ share.completedAt ? '点餐已截止' : `点餐截止于 ${formatter.format(share.deadlineAt)}` }}
    </p>
    <div class="pocket-sharing-actions">
      <BaseButton
        variant="secondary"
        size="small"
        :disabled="disabled || ending"
        @click="$emit('share')"
      >
        <AppIcon name="share" :size="15" />
        分享点菜
      </BaseButton>
      <template v-if="share && !share.completedAt">
        <BaseButton
          variant="secondary"
          size="small"
          :disabled="loading || ending"
          @click="$emit('refresh')"
        >
          刷新餐袋
        </BaseButton>
        <BaseButton
          variant="secondary"
          size="small"
          :loading="ending"
          :disabled="disabled"
          @click="$emit('cutoff')"
        >
          截止点餐
        </BaseButton>
      </template>
    </div>
  </div>
</template>

<style scoped>
.pocket-sharing {
  display: grid;
  gap: 0.375rem;
  margin-block-end: 0.625rem;
}

.pocket-sharing p {
  margin: 0;
  font-size: 0.8125rem;
}

.pocket-sharing-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}
</style>
