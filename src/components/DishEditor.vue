<script setup>
import { computed, reactive, ref, useId, watch } from 'vue';
import { useMenuStore } from '../stores';
import { parsePrice } from '../domain/planner';
import { RECIPE_SECTION_LIMIT, RECIPE_TEXT_LIMIT } from '../domain/dishRecipe';
import { BaseSheet, BaseField, BaseButton, AppIcon, notify, success, confirmAction } from './ui';
import DishImage from './DishImage.vue';
const props = defineProps({ dish: Object });
const show = defineModel({ type: Boolean });
const emit = defineEmits(['saved', 'deleted']);
const menu = useMenuStore();
const uploading = ref(false);
const imageInput = ref();
const recipePanel = useId();
const recipeOpen = ref(false);
const recipe = reactive({ format: 'structured', ingredients: '', method: '', text: '' });
const form = reactive({
  name: '',
  category: '',
  price: '',
  ingredients: '',
  description: '',
  image: '',
});
const busy = computed(() => menu.saving || uploading.value);
watch(show, (open) => {
  if (!open) return;
  Object.assign(form, {
    name: props.dish?.name || '',
    category: props.dish?.category || '',
    price: props.dish ? String(props.dish.price / 100) : '',
    ingredients: props.dish?.ingredients.join('、') || '',
    description: props.dish?.description || '',
    image: props.dish?.image || '',
  });
  const existing = props.dish?.recipe;
  Object.assign(recipe, {
    format: existing?.format ?? 'structured',
    ingredients: existing?.ingredients ?? '',
    method: existing?.method ?? '',
    text: existing?.text ?? '',
  });
  recipeOpen.value = !!existing;
});
async function upload(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    notify('请选择 JPG、PNG 或 WebP 图片');
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    notify('请选择不超过 10 MB 的图片');
    return;
  }
  uploading.value = true;
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 800 / Math.max(image.width, image.height));
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const context = canvas.getContext('2d');
    context.fillStyle = '#f4f1e9';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    form.image = canvas.toDataURL('image/jpeg', 0.82);
  } catch {
    notify('图片读取失败，请换一张图片');
  } finally {
    URL.revokeObjectURL(url);
    uploading.value = false;
    event.target.value = '';
  }
}
async function save() {
  if (busy.value) return;
  try {
    if (!form.name.trim() || !form.category.trim()) throw new Error('请填写菜品名称和分类');
    const ingredients = form.ingredients
      .split(/[、,，;；\n]/)
      .map((i) => i.trim())
      .filter(Boolean);
    if (!ingredients.length) throw new Error('请填写这道菜的具体配料');
    const { format, ingredients: materials, method, text } = recipe;
    const dishRecipe =
      format === 'text' ? { format, text } : { format, ingredients: materials, method };
    const dish = await menu.save(
      { ...form, ingredients, price: parsePrice(form.price), recipe: dishRecipe },
      props.dish?.id,
    );
    show.value = false;
    emit('saved', dish);
    success(props.dish ? '菜品已更新' : '新菜品已加入菜单');
  } catch (error) {
    notify(error.message);
  }
}
async function remove() {
  if (!(await confirmAction('从菜单移除这道菜？', '已保存的菜谱和餐袋中的菜品会保留。'))) return;
  try {
    await menu.remove(props.dish.id);
    show.value = false;
    emit('deleted');
    success('已从菜单移除');
  } catch (error) {
    notify(error.message);
  }
}
</script>
<template>
  <BaseSheet
    v-model="show"
    :title="dish ? '编辑菜品' : '添加我的拿手菜'"
    :subtitle="dish ? '把食材和价格记录清楚。' : '喜欢的味道，随时加入自己的菜单。'"
    :dismissible="!busy"
    size="wide"
  >
    <form id="dish-form" class="dish-form" @submit.prevent="save">
      <div class="image-upload">
        <button
          type="button"
          class="upload-preview"
          aria-label="上传菜品图片"
          :disabled="busy"
          @click="imageInput.click()"
        >
          <DishImage v-if="form.image" :dish="form" />
          <span v-else>
            <AppIcon name="image" :size="25" />
            <small>添加图片</small>
          </span>
        </button>
        <div>
          <strong>一张照片，更有食欲</strong>
          <p>支持 JPG / PNG / WebP</p>
          <BaseButton
            v-if="form.image"
            variant="text"
            size="small"
            :disabled="busy"
            @click="form.image = ''"
          >
            移除图片
          </BaseButton>
          <span v-if="uploading" class="muted">正在处理图片…</span>
        </div>
        <input
          ref="imageInput"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          @change="upload"
        />
      </div>
      <div class="dish-form-fields">
        <BaseField
          v-model="form.name"
          label="菜品名称"
          placeholder="例如：番茄炒蛋"
          required
          maxlength="40"
          :disabled="busy"
        />
        <BaseField
          v-model="form.category"
          label="菜品分类"
          placeholder="选择下方分类，或填写新分类"
          required
          maxlength="16"
          :disabled="busy"
        />
        <div class="category-options">
          <button
            v-for="category in menu.categories"
            :key="category"
            type="button"
            :class="{ selected: form.category === category }"
            :disabled="busy"
            @click="form.category = category"
          >
            {{ category }}
          </button>
        </div>
        <BaseField
          v-model="form.price"
          label="单价（元 / 份）"
          placeholder="0.00"
          inputmode="decimal"
          required
          :disabled="busy"
        />
        <BaseField
          v-model="form.ingredients"
          label="具体配料"
          placeholder="例如：番茄、鸡蛋、小葱、食用油、盐"
          type="textarea"
          rows="3"
          maxlength="1500"
          required
          hint="用顿号、逗号或换行分隔配料。"
          :disabled="busy"
        />
        <BaseField
          v-model="form.description"
          label="菜品介绍（选填）"
          placeholder="写一点这道菜的风味…"
          type="textarea"
          rows="2"
          maxlength="160"
          :disabled="busy"
        />
        <section class="dish-recipe-editor" aria-label="单道菜谱">
          <BaseButton
            variant="secondary"
            block
            :aria-expanded="recipeOpen"
            :aria-controls="recipePanel"
            @click="recipeOpen = !recipeOpen"
          >
            菜谱（选填）
          </BaseButton>
          <div v-show="recipeOpen" :id="recipePanel" class="dish-recipe-fields">
            <div class="category-options" role="group" aria-label="菜谱录入方式">
              <button
                type="button"
                :class="{ selected: recipe.format === 'structured' }"
                :aria-pressed="recipe.format === 'structured'"
                :disabled="busy"
                @click="recipe.format = 'structured'"
              >
                分别填写
              </button>
              <button
                type="button"
                :class="{ selected: recipe.format === 'text' }"
                :aria-pressed="recipe.format === 'text'"
                :disabled="busy"
                @click="recipe.format = 'text'"
              >
                粘贴全文
              </button>
            </div>
            <template v-if="recipe.format === 'structured'">
              <BaseField
                v-model="recipe.ingredients"
                label="菜谱用料"
                placeholder="例如：番茄 2 个，鸡蛋 3 个"
                type="textarea"
                rows="3"
                :maxlength="RECIPE_SECTION_LIMIT"
                :disabled="busy"
              />
              <BaseField
                v-model="recipe.method"
                label="菜谱做法"
                placeholder="按顺序记录制作步骤"
                type="textarea"
                rows="4"
                :maxlength="RECIPE_SECTION_LIMIT"
                :disabled="busy"
              />
            </template>
            <BaseField
              v-else
              v-model="recipe.text"
              label="菜谱全文"
              placeholder="在这里粘贴完整菜谱"
              type="textarea"
              rows="6"
              :maxlength="RECIPE_TEXT_LIMIT"
              :disabled="busy"
            />
          </div>
        </section>
      </div>
    </form>
    <template #footer>
      <div class="editor-actions">
        <BaseButton
          v-if="dish"
          variant="danger"
          :disabled="busy"
          aria-label="删除菜品"
          @click="remove"
        >
          <AppIcon name="trash" :size="20" />
        </BaseButton>
        <BaseButton block native-type="submit" form="dish-form" :loading="busy">
          {{ dish ? '保存修改' : '加入菜单' }}
        </BaseButton>
      </div>
    </template>
  </BaseSheet>
</template>

<style scoped>
.dish-recipe-fields {
  display: grid;
  gap: 0.875rem;
  min-inline-size: 0;
  margin-block-start: 0.75rem;
}
</style>
