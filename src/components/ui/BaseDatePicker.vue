<script setup>
import { Calendar as VanCalendar } from 'vant';
import { computed, ref } from 'vue';
import BaseButton from './BaseButton.vue';
import BaseSheet from './BaseSheet.vue';
import AppIcon from './AppIcon.vue';
import { todayKey } from '../../domain/planner';
const props = defineProps({ showWeekday: Boolean });
const model = defineModel({ type: String, required: true });
const show = ref(false);
const calendar = ref();
const date = computed(() => new Date(`${model.value}T12:00:00`));
const weekday = new Intl.DateTimeFormat('zh-CN', { weekday: 'long' });
const fullDate = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'long' });
const minDate = new Date(2020, 0, 1);
const maxDate = new Date(2100, 11, 31);
const controls = [
  { slot: 'prev-year', label: '上一年', symbol: '«' },
  { slot: 'prev-month', label: '上个月', symbol: '‹' },
  { slot: 'next-month', label: '下个月', symbol: '›' },
  { slot: 'next-year', label: '下一年', symbol: '»' },
];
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
function open() {
  calendar.value?.scrollToDate(date.value);
  show.value = true;
}
</script>
<template>
  <BaseButton
    variant="ghost"
    class="date-button"
    aria-label="选择菜单日期"
    :aria-expanded="show"
    @click="open"
  >
    <AppIcon name="calendar" :size="15" />
    {{ label }}
    <AppIcon name="down" :size="13" />
  </BaseButton>
  <BaseSheet v-model="show" title="选择菜单日期" size="compact" class="app-sheet--calendar">
    <VanCalendar
      ref="calendar"
      switch-mode="year-month"
      :poppable="false"
      :default-date="date"
      :min-date="minDate"
      :max-date="maxDate"
      :show-title="false"
      :show-mark="false"
      :show-confirm="false"
      :safe-area-inset-bottom="false"
      :first-day-of-week="1"
      color="var(--accent)"
      @confirm="choose"
    >
      <template v-for="control in controls" :key="control.slot" #[control.slot]="{ disabled }">
        <button
          class="calendar-step"
          type="button"
          :aria-label="control.label"
          :disabled="disabled"
        >
          {{ control.symbol }}
        </button>
      </template>
      <template #text="day">
        <button
          class="calendar-date"
          type="button"
          :aria-label="fullDate.format(day.date)"
          :aria-pressed="day.type === 'selected'"
          :disabled="day.type === 'disabled'"
        >
          {{ day.text }}
        </button>
      </template>
    </VanCalendar>
  </BaseSheet>
</template>
