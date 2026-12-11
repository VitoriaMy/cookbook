<template>
  <div class="recipe-page">
    <nav class="view-switcher recipe-modes" aria-label="菜谱视图">
      <RouterLink :to="{ name: 'recipe-today' }">今日菜谱</RouterLink>
      <RouterLink :to="{ name: 'recipe-month' }">本月菜谱</RouterLink>
    </nav>
    <RouterView />
  </div>
</template>
