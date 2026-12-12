<script setup>
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useAccountStore, usePlannerStore } from '../stores';
import { money, total, count } from '../domain/planner';
import { AppIcon, BaseButton, notify, confirmAction } from './ui';
import DishImage from './DishImage.vue';
const props = defineProps({ meal: Object, date: String });
defineEmits(['detail']);
const account = useAccountStore();
const planner = usePlannerStore();
const router = useRouter();
const items = computed(() => planner.savedItems(props.date, props.meal.id));
function edit() {
  router.push({ path: '/order', query: { date: props.date, meal: props.meal.id } });
}
async function remove(item) {
  if (
    !(await confirmAction(
      `从${props.meal.name}移除${item.name}？`,
      '只会更新这餐的菜谱，菜单里仍会保留这道菜。',
    ))
  )
    return;
  try {
    await planner.removeItem(props.date, props.meal.id, item.id);
  } catch (error) {
    notify(error.message);
  }
}
</script>
<template>
  <section :class="['meal-card', meal.id]">
    <header class="meal-card-heading">
      <span :class="['meal-icon', meal.id]">
        <AppIcon :theme-role="meal.id" :name="meal.icon" :size="22" />
      </span>
      <div>
        <h2>
          {{ meal.name }}
          <span>{{ meal.time }}</span>
        </h2>
        <small v-if="items.length">{{ items.length }} 道菜 · {{ count(items) }} 份</small>
      </div>
      <BaseButton v-if="account.isSignedIn" variant="secondary" size="small" @click="edit">
        {{ items.length ? '调整' : '去点菜' }}
      </BaseButton>
    </header>
    <div class="meal-card-body">
      <div v-if="!items.length" class="empty-meal">
        <AppIcon theme-role="empty" name="soup" :size="30" />
        <p>暂无菜品</p>
      </div>
      <div v-for="item in items" :key="item.id" class="meal-dish">
        <button
          class="meal-dish-image"
          :aria-label="`查看${item.name}的配料`"
          @click="$emit('detail', item)"
        >
          <DishImage :dish="item" />
        </button>
        <button class="meal-dish-label" @click="$emit('detail', item)">
          <strong>{{ item.name }}</strong>
          <small>
            {{ item.category }}
            <span>× {{ item.qty }}</span>
          </small>
        </button>
        <span class="price">¥{{ money(item.price * item.qty) }}</span>
        <BaseButton
          v-if="account.isSignedIn"
          variant="ghost"
          class="remove-dish"
          :aria-label="`从${meal.name}移除${item.name}`"
          :disabled="planner.busy"
          @click="remove(item)"
        >
          <AppIcon name="close" :size="16" />
        </BaseButton>
      </div>
      <button v-if="items.length && account.isSignedIn" class="add-to-meal" @click="edit">
        <AppIcon name="plus" :size="17" />
        自己加一道
      </button>
      <footer class="meal-total">
        <span>{{ meal.name }}合计</span>
        <strong class="price">
          <small>¥</small>
          {{ money(total(items)) }}
        </strong>
      </footer>
    </div>
  </section>
</template>
