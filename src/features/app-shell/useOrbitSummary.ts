import { onBeforeUnmount, onMounted, ref, watch, watchEffect, type Ref } from 'vue';
import { orbitSummary } from './orbitSummary';

function openerOrigin() {
  if (location.pathname !== '/today') {
    return;
  }
  const port = /^#orbit-connect-(4310|4332)$/.exec(location.hash)?.[1];
  if (port) {
    return 'http://127.0.0.1:' + port;
  }
}

export function useOrbitSummary(store: Parameters<typeof orbitSummary>[0], ready: Readonly<Ref<boolean>>) {
  const request = ref<{ origin: string; daily: boolean; weekly: boolean }>();
  const connected = ref(false);
  let port: MessagePort | undefined;
  let stopUpdates: (() => void) | undefined;
  let midnight: number | undefined;
  const refreshAt = ref(0);

  function disconnect() {
    window.clearTimeout(midnight);
    stopUpdates?.();
    stopUpdates = undefined;
    port?.postMessage(null);
    port?.close();
    port = undefined;
    connected.value = false;
    request.value = undefined;
  }
  function refresh() {
    if (connected.value) {
      refreshAt.value++;
    }
  }
  function allow() {
    if (!port || !ready.value || !request.value || connected.value) {
      return;
    }
    connected.value = true;
    const { daily, weekly } = request.value;
    stopUpdates = watchEffect(() => {
      if (!port || !ready.value) {
        return;
      }
      void refreshAt.value;
      const now = new Date();
      port.postMessage(orbitSummary(store, { daily, weekly }, now));
      const tomorrow = new Date(now);
      tomorrow.setHours(24, 0, 0, 0);
      window.clearTimeout(midnight);
      midnight = window.setTimeout(refresh, tomorrow.getTime() - now.getTime());
    });
  }
  function receive(event: MessageEvent) {
    const data = event.data;
    if (
      !ready.value ||
      data?.type !== 'orbit.trajectory.summary.connect' ||
      data.version !== 1 ||
      typeof data.daily !== 'boolean' ||
      (!data.daily && !data.weekly) ||
      typeof data.weekly !== 'boolean' ||
      event.ports.length !== 1
    ) {
      return;
    }
    const channel = event.ports[0]!;
    if (event.source === window && event.origin === location.origin && !data.weekly) {
      // The optional extension may request the existing day summary only, on demand.
      channel.postMessage(orbitSummary(store, { daily: true, weekly: false }, new Date()));
      channel.close();
      return;
    }
    if (port || !window.opener || event.source !== window.opener || event.origin !== openerOrigin()) {
      return;
    }
    port = channel;
    request.value = { origin: event.origin, daily: data.daily, weekly: data.weekly };
    channel.onmessage = ({ data }) => {
      if (port !== channel) {
        return;
      }
      if (data === 'disconnect') {
        disconnect();
      }
      if (data === 'refresh') {
        refresh();
      }
    };
  }
  function announce() {
    if (!ready.value) {
      disconnect();
      window.dispatchEvent(new Event('trajectory:summary-locked'));
      return;
    }
    window.dispatchEvent(new Event('trajectory:summary-ready'));
    const origin = openerOrigin();
    if (window.opener && origin) {
      window.opener.postMessage({ type: 'orbit.trajectory.summary.ready', version: 1, weeklyOnly: true }, origin);
    }
  }
  onMounted(() => {
    window.addEventListener('message', receive);
    window.addEventListener('pagehide', disconnect);
    window.addEventListener('focus', refresh);
    announce();
  });
  watch(ready, announce, { flush: 'sync' });
  onBeforeUnmount(() => {
    window.removeEventListener('message', receive);
    window.removeEventListener('pagehide', disconnect);
    window.removeEventListener('focus', refresh);
    disconnect();
  });
  return { request, connected, allow, disconnect };
}
