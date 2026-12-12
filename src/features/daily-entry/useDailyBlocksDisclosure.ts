import { watch, type Ref } from 'vue';
import type { DailyEntryError } from './model';

export function useDailyBlocksDisclosure(error: Ref<DailyEntryError | null>) {
  watch(
    error,
    (issue) => {
      if (!issue) {
        return;
      }
      const field = document.getElementById(issue.field);
      const group = field?.closest('details');
      if (group) {
        group.open = true;
      }
      field?.focus({ preventScroll: true });
      field?.scrollIntoView?.({ block: 'center' });
    },
    { flush: 'post' },
  );
}
