<script setup lang="ts">
import { preference, selectAppearance, themeSaved } from '@/shared/theme/appearance';
const choices = [
  { id: 'system', label: 'Как в системе' },
  { id: 'light', label: 'Светлая' },
  { id: 'dark', label: 'Тёмная' },
] as const;
</script>
<template>
  <fieldset>
    <legend>Оформление</legend>
    <div class="choices">
      <label v-for="choice in choices" :key="choice.id">
        <input
          type="radio"
          name="appearance"
          :value="choice.id"
          :checked="preference === choice.id"
          @change="selectAppearance(choice.id)"
        />
        <span class="preview" :class="choice.id" aria-hidden="true">
          <span class="page-sample"></span>
          <span v-if="choice.id === 'system'" class="page-sample dark"></span>
        </span>
        {{ choice.label }}
      </label>
    </div>
    <p v-if="!themeSaved" role="status">Не удалось сохранить тему на устройстве. После закрытия она может измениться.</p>
    <p v-else>Тема действует на этом устройстве. Пейзаж меняется в течение дня.</p>
  </fieldset>
</template>
<style scoped>
fieldset {
  min-width: 0;
  border: 0;
  margin: 0 0 var(--space-group);
  padding: 0;
}
legend {
  font: 600 1.25rem var(--desk-type);
  padding: 0;
  color: var(--desk-ink);
}
.choices {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(5px, 1vw, 12px);
  margin-block: 12px 8px;
}
label {
  display: grid;
  grid-template-rows: auto 1fr;
  position: relative;
  align-items: center;
  text-align: center;
  cursor: pointer;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--desk-ink);
}
input {
  position: absolute;
  width: 18px;
  height: 18px;
  top: 6px;
  left: 6px;
  z-index: 1;
  margin: 0;
  accent-color: var(--desk-leaf);
}
.preview {
  position: relative;
  height: clamp(70px, 10vw, 106px);
  margin-bottom: 7px;
  border-radius: 9px;
  overflow: hidden;
  box-shadow: 0 2px 6px var(--desk-shadow);
  --sample-sky: var(--sample-day);
  --sample-forest: var(--sample-lake);
  --sample-paper: var(--sample-cream);
  --sample-line: var(--sample-green);
}
.dark {
  --sample-sky: var(--sample-night);
  --sample-forest: var(--sample-pines);
  --sample-paper: var(--sample-slate);
  --sample-line: var(--sample-mint);
}
.page-sample {
  position: absolute;
  inset: 0;
  background: linear-gradient(165deg, var(--sample-sky) 30%, var(--sample-forest) 31%);
}
.page-sample::before {
  content: '';
  position: absolute;
  inset: 14% 13% 0;
  background:
    linear-gradient(90deg, var(--sample-paper) 40%, transparent 76%) top/100% 42% no-repeat,
    url('/favicon.svg') right 5% top/auto 53% no-repeat,
    repeating-linear-gradient(var(--sample-paper) 0 8px, var(--sample-line) 8px 9px);
  border-radius: 4px 4px 0 0;
  box-shadow: -2px 2px var(--desk-binding);
}
.page-sample::after {
  content: '';
  position: absolute;
  left: 21%;
  top: 38%;
  width: 25%;
  height: 5%;
  background: var(--sample-line);
  box-shadow: 0 1.2em var(--sample-line);
}
.system .dark {
  clip-path: inset(0 0 0 50%);
}
input:checked + .preview,
label:hover .preview {
  outline: 2px solid var(--desk-leaf);
  outline-offset: 1px;
}
input:focus-visible + .preview {
  outline: 3px solid var(--desk-accent);
  outline-offset: 2px;
}
p {
  font-size: 0.875rem;
  color: var(--muted);
  margin: 0;
}
</style>
