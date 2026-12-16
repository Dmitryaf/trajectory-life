<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

const props = withDefaults(
  defineProps<{
    modelValue: string;
    rows?: number;
    maxLength?: number;
    placeholder?: string;
    readOnly?: boolean;
  }>(),
  {
    rows: 3,
    maxLength: 2000,
    placeholder: '',
    readOnly: false,
  },
);

const emit = defineEmits<{ 'update:modelValue': [value: string] }>();
const field = ref<HTMLTextAreaElement>();
const maxHeight = 320;

function resize() {
  const element = field.value;
  if (!element || !element.clientWidth) {
    return;
  }
  element.style.height = 'auto';
  const height = Math.min(element.scrollHeight, maxHeight);
  element.style.height = `${height}px`;
  element.style.overflowY = element.scrollHeight > maxHeight ? 'auto' : 'hidden';
}

function update(event: Event) {
  emit('update:modelValue', (event.target as HTMLTextAreaElement).value);
  resize();
}

watch(
  () => props.modelValue,
  () => nextTick(resize),
);
let observer: ResizeObserver | undefined;
let frame: number | undefined;
onMounted(() => {
  resize();
  if (!field.value || typeof ResizeObserver === 'undefined') {
    return;
  }
  // A collapsed section may have no width when its draft is restored.
  let width = field.value.clientWidth;
  observer = new ResizeObserver(() => {
    const nextWidth = field.value?.clientWidth;
    if (nextWidth !== undefined && nextWidth !== width) {
      width = nextWidth;
      if (frame !== undefined) {
        cancelAnimationFrame(frame);
        frame = undefined;
      }
      if (width) {
        frame = requestAnimationFrame(() => {
          frame = undefined;
          resize();
        });
      }
    }
  });
  observer.observe(field.value);
});
onBeforeUnmount(() => {
  observer?.disconnect();
  if (frame !== undefined) {
    cancelAnimationFrame(frame);
  }
});
</script>

<template>
  <textarea
    ref="field"
    class="auto-grow-textarea"
    :value="modelValue"
    :rows="rows"
    :maxlength="maxLength"
    :placeholder="placeholder"
    :readonly="readOnly"
    @input="update"
  ></textarea>
</template>

<style scoped>
.auto-grow-textarea {
  overflow-y: hidden;
  resize: none;
}
</style>
