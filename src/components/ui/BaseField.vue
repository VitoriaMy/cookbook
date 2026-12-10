<script setup>
import { Field as VanField } from 'vant';
import { useId } from 'vue';
defineOptions({ inheritAttrs: false });
defineProps({ label: String, required: Boolean, hint: String });
const model = defineModel({ default: '' });
const id = useId();
</script>
<template>
  <div class="base-field">
    <label :for="id">
      {{ label }}
      <span v-if="required" class="required">*</span>
    </label>
    <VanField :id="id" v-model="model" v-bind="$attrs" :aria-required="required" />
    <small v-if="hint">{{ hint }}</small>
  </div>
</template>
