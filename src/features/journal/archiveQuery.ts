import { computed, inject } from 'vue';
import { routerKey, routeLocationKey } from 'vue-router';
import { validDate } from '@/model/normalization';
import { todayKey } from '@/services/dates';

function dateQueryValue(name: string): string | undefined {
  const value = new URLSearchParams(window.location.search).get(name);
  return validDate(value) || undefined;
}

export function newJournalDate() {
  return (new URLSearchParams(window.location.search).get('create') === '1' && dateQueryValue('date')) || todayKey();
}

export function useArchiveEntryId() {
  const route = inject(routeLocationKey, null);
  return computed(() => (route ? route.query.entry : new URLSearchParams(window.location.search).get('entry')) ?? null);
}

export function useAfterEntryRemoval() {
  const router = inject(routerKey, null);
  const route = inject(routeLocationKey, null);
  return (id: number) => {
    if (!router || String(route?.query.entry) !== String(id)) {
      return;
    }
    if (/^\/(more|today|week|month)(?:[?#]|$)/.test(window.history.state?.back ?? '')) {
      router.back();
    } else {
      void router.replace('/more');
    }
  };
}

export function archiveRangeFromQuery() {
  return {
    initialDateFrom: dateQueryValue('from'),
    initialDateTo: dateQueryValue('to'),
  };
}
