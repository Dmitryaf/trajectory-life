import { computed, onMounted, ref, watch, type ComputedRef, type Ref } from 'vue';
import { formatMonthInterval, startOfWeek, endOfWeek, endOfMonth } from '@/services/dates';
import { useAuthStore } from '@/stores/auth';
import type { monthPage } from './monthPages';

type Month = ReturnType<typeof monthPage>;
type Entry = Month['records'][number];
const size = 3;
type Bookmark = { owner: string; position: number; month: string; part: string; key: string; offset: number };
let bookmark: Bookmark | undefined;

export function useMonthReading(start: ComputedRef<string>, page: ComputedRef<Month>, sheet: Ref<HTMLElement | undefined>) {
  const owner = useAuthStore().session?.user.id ?? 'local';
  const position = window.history.state?.position;
  const candidate: Bookmark | undefined = bookmark?.position === position ? bookmark : window.history.state?.diaryPage;
  const saved =
    candidate &&
    candidate.position === position &&
    candidate?.owner === owner &&
    candidate.month === start.value &&
    typeof candidate.key === 'string' &&
    Number.isSafeInteger(candidate.offset) &&
    candidate.offset >= 0 &&
    typeof candidate.part === 'string'
      ? candidate
      : undefined;
  const part = ref(saved?.part ?? '');
  const offset = ref(saved?.offset ?? 0);
  const long = computed(() => page.value.records.length > 5);
  const sections = computed(() => {
    if (!long.value) {
      return [];
    }
    const groups = new Map<string, Entry[]>();
    for (const entry of page.value.records) {
      const key = entry.key.startsWith('month:') ? 'overview' : startOfWeek(entry.date);
      const rows = groups.get(key) ?? [];
      rows.push(entry);
      groups.set(key, rows);
    }
    const result = [];
    if (groups.has('overview') || page.value.courses.length) {
      result.push({
        key: 'overview',
        label: 'За месяц',
        rows: groups.get('overview') ?? [],
        preview: groups.get('overview')?.[0]?.text ?? 'Мои ориентиры',
      });
      groups.delete('overview');
    }
    for (const [key, rows] of groups) {
      const until = endOfWeek(key);
      const last = until.slice(0, 7) === start.value.slice(0, 7) ? until : endOfMonth(start.value);
      const first = key < start.value ? start.value : key;
      const label = formatMonthInterval(first, last);
      result.push({ key, label, rows, preview: (rows.find((e) => e.key.startsWith('week:')) ?? rows[0]).text });
    }
    return result;
  });
  const current = computed(() => sections.value.find((s) => s.key === part.value) ?? sections.value[0]);
  const rows = computed(() => current.value?.rows ?? page.value.records);
  const first = computed(() => (long.value ? Math.min(offset.value, Math.max(0, Math.floor((rows.value.length - 1) / size) * size)) : 0));
  const shown = computed(() => (long.value ? rows.value.slice(first.value, first.value + size) : rows.value));
  function select(key: string) {
    part.value = key;
    offset.value = 0;
  }
  function remember(key: string) {
    if (typeof position === 'number') {
      bookmark = { owner, position, month: start.value, part: current.value?.key ?? '', key, offset: first.value };
      try {
        window.history.replaceState({ ...window.history.state, diaryPage: bookmark }, '');
      } catch {
        /* Fall back to the in-memory bookmark. */
      }
    }
  }
  watch(start, () => select(''));
  onMounted(() => {
    if (!saved) {
      return;
    }
    const section = sections.value.find((s) => s.rows.some((e) => e.key === saved.key));
    if (section) {
      part.value = section.key;
      offset.value = Math.floor(section.rows.findIndex((e) => e.key === saved.key) / size) * size;
    }
    requestAnimationFrame(() => {
      const links = Array.from(
        sheet.value?.closest('.year-book')?.querySelectorAll<HTMLAnchorElement>('.year-links a[data-key], .month-paper a[data-key]') ?? [],
      );
      const link = links.find((e) => e.dataset.key === saved.key) ?? sheet.value?.querySelector<HTMLAnchorElement>('a[data-key]');
      link?.focus({ preventScroll: true });
      link?.scrollIntoView({ block: 'center', behavior: 'instant' });
    });
  });
  return { sections, current, shown, select, first, offset, remember, size };
}
