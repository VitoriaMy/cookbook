import { createRouter, createWebHashHistory } from 'vue-router';
export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', redirect: '/order' },
    {
      path: '/order',
      component: () => import('./views/OrderView.vue'),
      meta: { title: '点菜' },
    },
    {
      path: '/today',
      component: () => import('./views/TodayView.vue'),
      meta: { title: '今日菜谱' },
    },
    {
      path: '/month',
      component: () => import('./views/MonthView.vue'),
      meta: { title: '本月菜谱' },
    },
    {
      path: '/ingredients',
      component: () => import('./views/IngredientsView.vue'),
      meta: { title: '食材' },
    },
    { path: '/:pathMatch(.*)*', redirect: '/order' },
  ],
  scrollBehavior: () => ({ top: 0 }),
});
router.afterEach((to) => {
  document.title = `${to.meta.title || '我的餐桌'} · Twinkle café`;
});
