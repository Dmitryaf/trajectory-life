import { onBeforeUnmount, onMounted, watch, type Ref } from 'vue';
import { todayKey } from '@/services/dates';
import { weeklyProjection } from './orbitSummary';
import type { useAppStore } from '@/stores/app';

type Reviews = Pick<ReturnType<typeof useAppStore>, 'reviewByWeek' | 'weeklyReviews'>;

// No connection by default. Only respond on the extension's private port after its explicit opt-in.
export function useOrbitWeeklyDecision(store: Reviews, ready: Readonly<Ref<boolean>>) {
  let port: MessagePort | undefined;
  let stopUpdates: (() => void) | undefined;

  function disconnect() {
    stopUpdates?.();
    stopUpdates = undefined;
    port?.postMessage(null);
    port?.close();
    port = undefined;
  }

  function publish() {
    if (!port) {
      return;
    }
    if (!ready.value) {
      port.postMessage(null);
      return;
    }
    port.postMessage(weeklyProjection(store, todayKey()));
  }

  function connect(event: MessageEvent) {
    if (event.source !== window || event.origin !== location.origin || event.data?.type !== 'orbit.trajectory.weekly.connect') {
      return;
    }
    if (event.data.enabled !== true || event.ports.length !== 1) {
      return;
    }
    disconnect();
    const subscriber = event.ports[0]!;
    port = subscriber;
    subscriber.onmessage = ({ data }) => {
      if (subscriber !== port) {
        return;
      }
      if (data === 'disconnect') {
        disconnect();
      }
      if (data === 'refresh') {
        publish();
      }
    };
    stopUpdates = watch(() => store.weeklyReviews, publish, { deep: 1 });
    publish();
  }

  onMounted(() => {
    window.addEventListener('message', connect);
    window.dispatchEvent(new Event('trajectory:weekly-ready'));
  });
  watch(ready, publish, { flush: 'sync' });
  onBeforeUnmount(() => {
    window.removeEventListener('message', connect);
    disconnect();
  });
}
