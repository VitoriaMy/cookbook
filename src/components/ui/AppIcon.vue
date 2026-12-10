<script setup>
import { computed } from 'vue';
import {
  Sunrise,
  Sun,
  Moon,
  Soup,
  UtensilsCrossed,
  ShoppingBag,
  CalendarDays,
  CalendarCheck,
  Plus,
  Minus,
  X,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Pencil,
  Trash2,
  Leaf,
  ChefHat,
  Check,
  ImagePlus,
  LoaderCircle,
  BookOpen,
  Wheat,
  Coffee,
  SlidersHorizontal,
  Palette,
} from '@lucide/vue';
import { useThemeStore } from '../../stores/theme';
import { publicAsset } from '../../utils/assets';

defineOptions({ inheritAttrs: false });
const props = defineProps({
  name: { type: String, default: 'soup' },
  size: { type: [Number, String], default: 20 },
  themeRole: String,
});
const theme = useThemeStore();
const artwork = computed(() => props.themeRole && theme.current.icons?.[props.themeRole]);
const icons = {
  sunrise: Sunrise,
  sun: Sun,
  moon: Moon,
  soup: Soup,
  utensils: UtensilsCrossed,
  bag: ShoppingBag,
  calendar: CalendarDays,
  today: CalendarCheck,
  plus: Plus,
  minus: Minus,
  close: X,
  search: Search,
  left: ChevronLeft,
  right: ChevronRight,
  down: ChevronDown,
  edit: Pencil,
  trash: Trash2,
  leaf: Leaf,
  chef: ChefHat,
  check: Check,
  image: ImagePlus,
  loading: LoaderCircle,
  book: BookOpen,
  wheat: Wheat,
  coffee: Coffee,
  settings: SlidersHorizontal,
  palette: Palette,
};
</script>
<template>
  <img
    v-if="artwork"
    v-bind="$attrs"
    class="theme-icon-art"
    :src="publicAsset(`assets/themes/${artwork}`)"
    :width="size"
    :height="size"
    alt=""
  />
  <slot v-else>
    <component
      :is="icons[name] || Soup"
      v-bind="$attrs"
      :size="size"
      :stroke-width="1.7"
      aria-hidden="true"
    />
  </slot>
</template>
