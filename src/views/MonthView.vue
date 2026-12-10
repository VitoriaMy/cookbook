<script setup>
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { usePlannerStore, useUiStore } from '../stores';
import { MEALS, calendarDays, todayKey, money, total } from '../domain/planner';
import { AppIcon, BaseButton, BaseEmpty } from '../components/ui';
const planner = usePlannerStore();
const ui = useUiStore();
const router = useRouter();
const summary = computed(() => planner.monthSummary(ui.month));
const days = computed(() => calendarDays(ui.month));
const monthLabel = computed(() => `${ui.month.slice(0, 4)}年 ${Number(ui.month.slice(5))}月`);
const selectedLabel = computed(
  () =>
    `${Number(ui.monthDate.slice(5, 7))}月${Number(ui.monthDate.slice(8))}日${ui.monthDate === todayKey() ? ' · 今天' : ''}`,
);
const hasMeals = computed(() => planner.dayItems(ui.monthDate).length > 0);
function moveMonth(offset) {
  const [year, month] = ui.month.split('-').map(Number);
  const date = new Date(year, month - 1 + offset, 1, 12);
  if (date.getFullYear() < 2020 || date.getFullYear() > 2100) return;
  ui.month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  ui.monthDate = ui.month === todayKey().slice(0, 7) ? todayKey() : `${ui.month}-01`;
}
function currentMonth() {
  ui.month = todayKey().slice(0, 7);
  ui.monthDate = todayKey();
}
function viewDay() {
  router.push({ path: '/today', query: { date: ui.monthDate } });
}
function order(meal) {
  router.push({
    path: '/order',
    query: { date: ui.monthDate, ...(meal ? { meal } : { choose: '1' }) },
  });
}
</script>
<template>
  <main class="scroll-page month-page">
    <section class="page-intro">
      <span class="eyebrow">餐桌上的日历</span>
      <div class="page-title-row">
        <h1>本月菜谱</h1>
        <span class="intro-icon">
          <AppIcon theme-role="monthHeading" name="calendar" :size="27" />
        </span>
      </div>
      <p>把每天的小满足，连成一整月的好时光。</p>
    </section>
    <section class="day-summary month-summary">
      <div>
        <span>已安排</span>
        <strong>
          {{ summary.days }}
          <small>天</small>
        </strong>
      </div>
      <div>
        <span>餐次记录</span>
        <strong>
          {{ summary.meals }}
          <small>餐</small>
        </strong>
      </div>
      <div>
        <span>本月合计</span>
        <strong>
          <small>¥</small>
          {{ money(summary.total) }}
        </strong>
      </div>
    </section>
    <div class="month-content">
      <section class="calendar-card" aria-label="月度菜谱日历">
        <header class="calendar-heading">
          <BaseButton
            variant="ghost"
            class="icon-button"
            aria-label="上个月"
            @click="moveMonth(-1)"
          >
            <AppIcon name="left" />
          </BaseButton>
          <h2>{{ monthLabel }}</h2>
          <BaseButton variant="ghost" class="icon-button" aria-label="下个月" @click="moveMonth(1)">
            <AppIcon name="right" />
          </BaseButton>
          <BaseButton variant="secondary" size="small" @click="currentMonth">本月</BaseButton>
        </header>
        <div class="weekdays">
          <span v-for="day in ['一', '二', '三', '四', '五', '六', '日']" :key="day">
            {{ day }}
          </span>
        </div>
        <div class="calendar-grid">
          <template v-for="(date, index) in days" :key="date || index">
            <button
              v-if="date"
              :class="[
                'calendar-day',
                {
                  selected: date === ui.monthDate,
                  today: date === todayKey(),
                  recorded: planner.dayItems(date).length,
                },
              ]"
              :aria-label="`${date}，${planner.dayItems(date).length ? '已安排菜谱，合计' + money(total(planner.dayItems(date))) + '元' : '未安排菜谱'}`"
              :aria-pressed="date === ui.monthDate"
              @click="ui.monthDate = date"
            >
              <strong>{{ Number(date.slice(8)) }}</strong>
              <span v-if="planner.dayItems(date).length" class="day-amount">
                ¥{{ money(total(planner.dayItems(date))) }}
              </span>
              <span v-else class="day-empty-mark">{{ date === todayKey() ? '今天' : '·' }}</span>
              <span v-if="planner.dayItems(date).length" class="meal-dots">
                <i
                  v-for="meal in MEALS"
                  :key="meal.id"
                  :class="[meal.id, { filled: planner.savedItems(date, meal.id).length }]"
                />
              </span>
            </button>
            <span v-else class="calendar-blank"></span>
          </template>
        </div>
        <footer class="calendar-legend">
          <span>
            <i class="breakfast" />
            早餐
          </span>
          <span>
            <i class="lunch" />
            午餐
          </span>
          <span>
            <i class="dinner" />
            晚餐
          </span>
          <small>点击日期查看菜谱</small>
        </footer>
      </section>
      <section class="selected-day">
        <header>
          <h2>{{ selectedLabel }}</h2>
          <BaseButton v-if="hasMeals" variant="text" size="small" @click="viewDay">
            查看全天
            <AppIcon name="right" :size="15" />
          </BaseButton>
          <span v-else class="muted">给这一天安排点好吃的</span>
        </header>
        <div v-if="hasMeals" class="month-meal-list">
          <button
            v-for="meal in MEALS"
            :key="meal.id"
            class="month-meal"
            @click="planner.savedItems(ui.monthDate, meal.id).length ? viewDay() : order(meal.id)"
          >
            <span :class="['meal-icon', meal.id]">
              <AppIcon :theme-role="meal.id" :name="meal.icon" :size="20" />
            </span>
            <span class="month-meal-text">
              <span class="month-meal-heading">
                <strong>{{ meal.name }}</strong>
                <span v-if="planner.savedItems(ui.monthDate, meal.id).length" class="price">
                  ¥{{ money(total(planner.savedItems(ui.monthDate, meal.id))) }}
                </span>
                <AppIcon v-else name="plus" :size="18" />
              </span>
              <small>
                {{
                  planner
                    .savedItems(ui.monthDate, meal.id)
                    .map((item) => item.name + (item.qty > 1 ? ` ×${item.qty}` : ''))
                    .join('、') || '还没安排，去点菜'
                }}
              </small>
            </span>
          </button>
        </div>
        <BaseEmpty
          v-else
          compact
          title="这一天的餐桌，等你来安排"
          description="选好三餐，这里就会留下美味记录。"
        >
          <BaseButton variant="secondary" @click="order()">
            <AppIcon name="plus" :size="16" />
            为这一天点菜
          </BaseButton>
        </BaseEmpty>
      </section>
    </div>
    <p class="month-note">只统计已保存的菜谱，餐袋中的待选菜品不计入。</p>
  </main>
</template>
