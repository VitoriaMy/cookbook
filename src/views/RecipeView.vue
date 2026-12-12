<template>
  <div class="recipe-page">
    <nav class="view-switcher recipe-modes" aria-label="菜单视图">
      <RouterLink :to="{ name: 'recipe-today' }">今日菜单</RouterLink>
      <RouterLink :to="{ name: 'recipe-month' }">本月菜单</RouterLink>
    </nav>
    <RouterView />
  </div>
</template>
