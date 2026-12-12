<script setup>
import { Popup as VanPopup } from 'vant';
import { nextTick, ref, watch } from 'vue';
import BaseButton from './BaseButton.vue';
import AppIcon from './AppIcon.vue';
const props = defineProps({
  title: String,
  subtitle: String,
  size: { type: String, default: 'regular' },
  dismissible: { type: Boolean, default: true },
});
const show = defineModel({ type: Boolean, default: false });
const section = ref();
let trigger;
watch(show, async (open) => {
  if (open) {
    trigger = document.activeElement;
    await nextTick();
    if (show.value) section.value?.focus({ preventScroll: true });
  } else if (trigger?.isConnected) trigger.focus({ preventScroll: true });
});
function keydown(event) {
  if (event.key === 'Escape' && props.dismissible) show.value = false;
  if (event.key !== 'Tab') return;
  const elements = [
    ...section.value.querySelectorAll(
      'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex="0"]',
    ),
  ].filter((el) => el.offsetParent !== null);
  const first = elements[0];
  const last = elements.at(-1);
  if (!first) {
    event.preventDefault();
    return;
  }
  if (
    event.shiftKey &&
    (document.activeElement === first || document.activeElement === section.value)
  ) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}
</script>
<template>
  <VanPopup
    v-model:show="show"
    position="bottom"
    transition="twinkle-sheet"
    teleport="body"
    safe-area-inset-bottom
    tabindex="-1"
    aria-modal="true"
    :aria-label="title"
    :close-on-click-overlay="dismissible"
    :data-size="size"
    class="app-sheet"
  >
    <section ref="section" tabindex="-1" @keydown="keydown">
      <div class="sheet-handle"></div>
      <header class="sheet-header">
        <div>
          <h2>{{ title }}</h2>
          <p v-if="subtitle">{{ subtitle }}</p>
        </div>
        <BaseButton
          variant="ghost"
          class="icon-button"
          aria-label="关闭弹窗"
          :disabled="!dismissible"
          @click="show = false"
        >
          <AppIcon name="close" />
        </BaseButton>
      </header>
      <div class="sheet-body"><slot /></div>
      <footer v-if="$slots.footer" class="sheet-footer"><slot name="footer" /></footer>
    </section>
  </VanPopup>
</template>
