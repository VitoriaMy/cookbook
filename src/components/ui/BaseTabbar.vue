<script setup>
import AppIcon from './AppIcon.vue';
const items = [
  { path: '/order', label: '点菜', icon: 'utensils', themeRole: 'orderNav' },
  { path: '/recipes', label: '菜谱', icon: 'book', themeRole: 'recipeNav' },
  { path: '/ingredients', label: '食材', icon: 'basket', themeRole: 'ingredientsNav' },
];
</script>
<template>
  <nav class="app-tabbar" aria-label="主导航">
    <div class="app-nav-items">
      <RouterLink
        v-for="item in items"
        :key="item.path"
        v-slot="{ href, navigate, isActive }"
        :to="item.path"
        replace
        custom
      >
        <a
          class="app-nav-link"
          :href="href"
          :aria-current="isActive ? 'page' : undefined"
          @click="navigate"
        >
          <span class="app-nav-content">
            <span class="app-nav-icon">
              <AppIcon
                :theme-role="isActive ? 'activeNav' : item.themeRole"
                :name="item.icon"
                :size="22"
              />
            </span>
            <span class="app-nav-label">{{ item.label }}</span>
          </span>
        </a>
      </RouterLink>
    </div>
  </nav>
</template>
