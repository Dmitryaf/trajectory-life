<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue';
import { RouterView, useRoute } from 'vue-router';
import StartupScreen from '@/features/app-shell/ui/StartupScreen.vue';

const emit = defineEmits<{ ready: [] }>();
const route = useRoute();
const ProductShell = defineAsyncComponent({
  loader: async () => {
    const shell = await import('@/features/app-shell/ui/ProductShell.vue');
    emit('ready');
    return shell;
  },
  loadingComponent: StartupScreen,
  errorComponent: StartupScreen,
  delay: 0,
});
const isPublicPage = computed(() => route.meta.publicLanding === true || route.meta.publicPage === true);
</script>

<template>
  <RouterView v-slot="{ Component }">
    <component :is="Component" v-if="isPublicPage" @vue:mounted="emit('ready')" />
    <ProductShell v-else>
      <component :is="Component" />
    </ProductShell>
  </RouterView>
</template>
