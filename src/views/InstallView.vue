<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { pwaPlatform } from '@/features/pwa/installation';
import PwaInstallGuide from '@/features/pwa/ui/PwaInstallGuide.vue';
import PageShell from '@/shared/ui/layout/PageShell.vue';
</script>

<template>
  <PageShell inner class="page--install">
    <RouterLink to="/today">Вернуться к дневнику</RouterLink>
    <section v-if="pwaPlatform !== 'other'" id="install-settings">
      <h1>Установка на телефон</h1>
      <PwaInstallGuide open />
    </section>
    <h1 v-else>Откройте «Траекторию» на iPhone, iPad или Android, чтобы увидеть инструкцию.</h1>
  </PageShell>
</template>

<style scoped>
.page--install {
  max-width: 760px;
  margin-inline: auto;
}
.page--install > a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  max-width: 53%;
  color: var(--desk-leaf);
}
.page--install h1 {
  margin: 14px 0;
  font-size: 1.5rem;
}
</style>
