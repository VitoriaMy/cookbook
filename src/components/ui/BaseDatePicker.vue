<script setup>
import { Calendar as VanCalendar } from 'vant';
import { computed, ref } from 'vue';
import BaseButton from './BaseButton.vue';
import AppIcon from './AppIcon.vue';
import { todayKey } from '../../domain/planner';
const props = defineProps({ showWeekday: Boolean });
const model = defineModel({ type: String, required: true });
const show = ref(false);
const date = computed(() => new Date(`${model.value}T12:00:00`));
const weekday = new Intl.DateTimeFormat('zh-CN', { weekday: 'long' });
const label = computed(() => {
  const monthDay = `${date.value.getMonth() + 1}月${date.value.getDate()}日`;
  const weekdayText = props.showWeekday ? ` · ${weekday.format(date.value)}` : '';
  const todayText = model.value === todayKey() ? ' · 今天' : '';
  return `${monthDay}${weekdayText}${todayText}`;
});
function choose(value) {
  model.value = `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
  show.value = false;
}
</script>
<template>
  <BaseButton variant="ghost" class="date-button" aria-label="选择菜谱日期" @click="show = true">
    <AppIcon name="calendar" :size="15" />
    {{ label }}
    <AppIcon name="down" :size="13" />
  </BaseButton>
  <VanCalendar
    v-model:show="show"
    title="选择菜谱日期"
    :default-date="date"
    :min-date="new Date(2020, 0, 1)"
    :max-date="new Date(2100, 11, 31)"
    :show-confirm="false"
    :first-day-of-week="1"
    color="var(--accent)"
    teleport="body"
    @confirm="choose"
  />
</template>
