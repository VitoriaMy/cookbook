<script setup>
import { computed, ref, watch } from 'vue';
import {
  Sunrise,
  Sun,
  Moon,
  Soup,
  UtensilsCrossed,
  ShoppingBag,
  ShoppingBasket,
  CalendarDays,
  CalendarCheck,
  Plus,
  Minus,
  X,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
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
  UserRound,
  Share2,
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
const artworkFailed = ref(false);
watch(artwork, () => {
  artworkFailed.value = false;
});
const icons = {
  sunrise: Sunrise,
  sun: Sun,
  moon: Moon,
  soup: Soup,
  utensils: UtensilsCrossed,
  bag: ShoppingBag,
  basket: ShoppingBasket,
  calendar: CalendarDays,
  today: CalendarCheck,
  plus: Plus,
  minus: Minus,
  close: X,
  search: Search,
  left: ChevronLeft,
  right: ChevronRight,
  down: ChevronDown,
  up: ChevronUp,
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
  user: UserRound,
  share: Share2,
};
</script>
<template>
  <span
    v-if="artwork && !artworkFailed"
    v-bind="$attrs"
    class="app-icon theme-icon-art"
    :data-icon-size="size"
    :data-icon-role="themeRole"
    aria-hidden="true"
  >
    <img :src="publicAsset(artwork)" alt="" @error="artworkFailed = true" />
  </span>
  <slot v-else>
    <component
      :is="icons[name] || Soup"
      v-bind="$attrs"
      class="app-icon"
      :data-icon-size="size"
      :stroke-width="1.7"
      aria-hidden="true"
    />
  </slot>
</template>
