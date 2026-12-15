<script setup lang="ts">
import { startupFailure } from '../startup';

defineProps<{ label?: string; message?: string; failure?: string; error?: Error }>();
</script>

<template>
  <section class="startup-screen" data-cabin-atmosphere :role="failure || error ? 'alert' : undefined" aria-labelledby="startup-title">
    <strong>{{ label || 'Траектория' }}</strong>
    <h1 id="startup-title">{{ failure || 'Открываем дневник' }}</h1>
    <p v-if="error">{{ startupFailure }}</p>
    <p v-else :role="failure ? undefined : 'status'">{{ message || 'Загружаем приложение…' }}</p>
    <a v-if="error || !message" href="">Обновить страницу</a>
    <slot v-if="failure" name="action" />
  </section>
</template>
