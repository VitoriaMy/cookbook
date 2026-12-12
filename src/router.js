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
      path: '/share/:token',
      name: 'shared-order',
      component: () => import('./views/SharedOrderView.vue'),
      meta: { title: '一起点菜', standalone: true },
    },
    {
      path: '/recipes',
      component: () => import('./views/RecipeView.vue'),
      children: [
        { path: '', redirect: { name: 'recipe-today' } },
        {
          path: 'today',
          name: 'recipe-today',
          component: () => import('./views/TodayView.vue'),
          meta: { title: '今日菜谱' },
        },
        {
          path: 'month',
          name: 'recipe-month',
          component: () => import('./views/MonthView.vue'),
          meta: { title: '本月菜谱' },
        },
      ],
    },
    { path: '/today', redirect: { name: 'recipe-today' } },
    { path: '/month', redirect: { name: 'recipe-month' } },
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
  document.title = `${to.meta.title || '我的餐桌'} · Twinkle`;
});
