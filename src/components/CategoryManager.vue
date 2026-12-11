<script setup>
import { computed, ref, watch } from 'vue';
import { UNCATEGORIZED } from '../domain/planner';
import { useMenuStore, useUiStore } from '../stores';
import { AppIcon, BaseButton, BaseField, BaseSheet, confirmAction, notify } from './ui';

const show = defineModel({ type: Boolean, default: false });
const menu = useMenuStore();
const ui = useUiStore();
const newName = ref('');
const editing = ref(null);
const renameTo = ref('');
const counts = computed(() => {
  const result = new Map();
  for (const { category } of menu.dishes) result.set(category, (result.get(category) || 0) + 1);
  return result;
});

watch(show, (open) => {
  if (open) return;
  newName.value = '';
  editing.value = null;
});

async function apply(operation) {
  if (menu.saving) return false;
  try {
    await menu.changeCategory(operation);
    return true;
  } catch (error) {
    notify(error.message);
    return false;
  }
}

async function add() {
  const name = newName.value.trim();
  if (name && (await apply({ type: 'add', name }))) newName.value = '';
}

function startRename(name) {
  editing.value = name;
  renameTo.value = name;
}

async function rename() {
  const name = editing.value;
  const target = renameTo.value.trim();
  if (!target || !(await apply({ type: 'rename', name, target }))) return;
  if (ui.category === name) ui.category = target;
  editing.value = null;
}

async function remove(name) {
  const count = counts.value.get(name) || 0;
  const target =
    name === UNCATEGORIZED ? menu.categories.find((category) => category !== name) : UNCATEGORIZED;
  if (count && !target) {
    notify('请先添加一个分类来接收这些菜品');
    return;
  }
  const message = count ? `${count} 道菜会移到「${target}」。` : '删除后会从菜单分类中移除。';
  if (!(await confirmAction(`删除「${name}」分类？`, message))) return;
  if ((await apply({ type: 'remove', name, target })) && ui.category === name) ui.category = null;
}
</script>

<template>
  <BaseSheet v-model="show" title="管理菜品分类" :dismissible="!menu.saving">
    <form class="category-form" @submit.prevent="add">
      <BaseField
        v-model="newName"
        label="新增分类名称"
        placeholder="例如：家常小炒"
        maxlength="16"
        :disabled="menu.saving"
      />
      <BaseButton native-type="submit" :disabled="menu.saving || !newName.trim()">添加</BaseButton>
    </form>
    <ul class="managed-categories" aria-label="分类顺序">
      <li v-for="(name, index) in menu.categories" :key="name" :aria-label="name">
        <form v-if="editing === name" class="category-form" @submit.prevent="rename">
          <BaseField
            v-model="renameTo"
            label="新的分类名称"
            maxlength="16"
            :disabled="menu.saving"
          />
          <BaseButton native-type="submit" :disabled="menu.saving || !renameTo.trim()">
            保存
          </BaseButton>
          <BaseButton variant="ghost" :disabled="menu.saving" @click="editing = null">
            取消
          </BaseButton>
        </form>
        <div v-else class="managed-category-row">
          <div class="managed-category-name">
            <strong>{{ name }}</strong>
            <small>{{ counts.get(name) || 0 }} 道菜</small>
          </div>
          <div class="managed-category-actions">
            <BaseButton
              class="icon-button"
              variant="ghost"
              :aria-label="`上移${name}`"
              :disabled="menu.saving || index === 0"
              @click="apply({ type: 'move', name, offset: -1 })"
            >
              <AppIcon name="up" :size="18" />
            </BaseButton>
            <BaseButton
              class="icon-button"
              variant="ghost"
              :aria-label="`下移${name}`"
              :disabled="menu.saving || index === menu.categories.length - 1"
              @click="apply({ type: 'move', name, offset: 1 })"
            >
              <AppIcon name="down" :size="18" />
            </BaseButton>
            <BaseButton
              class="icon-button"
              variant="ghost"
              :aria-label="`重命名${name}`"
              :disabled="menu.saving"
              @click="startRename(name)"
            >
              <AppIcon name="edit" :size="17" />
            </BaseButton>
            <BaseButton
              class="icon-button"
              variant="danger"
              :aria-label="`删除分类${name}`"
              :disabled="menu.saving"
              @click="remove(name)"
            >
              <AppIcon name="trash" :size="17" />
            </BaseButton>
          </div>
        </div>
      </li>
    </ul>
  </BaseSheet>
</template>
