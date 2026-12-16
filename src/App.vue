<script setup lang="ts">
import { computed, defineAsyncComponent, ref } from 'vue';
import { deviceDiary, alreadyStarted, rememberDeviceChoice } from './services/deviceDiary';
import { RouterView, useRoute, useRouter } from 'vue-router';
import StartupScreen from '@/features/app-shell/ui/StartupScreen.vue';

const emit = defineEmits<{ ready: [] }>();
const route = useRoute();
const router = useRouter();
const welcome = ref(deviceDiary && (!alreadyStarted() || new URLSearchParams(location.search).has('choose')));
const DeviceWelcome = defineAsyncComponent(() => import('./features/auth/ui/DeviceWelcome.vue'));
async function openDevice() {
  if (route.query.choose !== undefined) {
    await router.replace({ path: route.path, query: { ...route.query, choose: undefined }, hash: route.hash });
  }
  rememberDeviceChoice();
  welcome.value = false;
}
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
    <DeviceWelcome v-else-if="welcome" @vue:mounted="emit('ready')" @start="openDevice" />
    <ProductShell v-else>
      <component :is="Component" />
    </ProductShell>
  </RouterView>
</template>
