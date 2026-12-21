import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { addMonths, previousAnniversary, startOfMonth, startOfWeek, endOfWeek, endOfMonth, formatDate } from '@/services/dates';
import { journalFeed } from './journalFeed';

const prefix = 'trajectory:memories:';
const shownPrefix = 'trajectory:memory-period:';
export function clearMemoryPreference(owner: string) {
  try {
    localStorage.removeItem(prefix + owner);
    localStorage.removeItem(shownPrefix + owner);
  } catch {
    // Deletion of an account must not depend on device preferences.
  }
}

export function useMemoryPreference(owner: () => string) {
  const lastPeriod = ref('');
  const preference = ref('');
  const failed = ref(false);
  const enabled = computed(() => preference.value !== 'off');
  function load() {
    failed.value = false;
    lastPeriod.value = '';
    try {
      lastPeriod.value = owner() ? (localStorage.getItem(shownPrefix + owner()) ?? '') : '';
      preference.value = owner() ? (localStorage.getItem(prefix + owner()) ?? '') : 'off';
    } catch {
      preference.value = 'off';
    }
  }
  function save(value: string) {
    preference.value = value;
    try {
      localStorage.setItem(prefix + owner(), value);
      failed.value = false;
    } catch {
      failed.value = true;
    }
  }
  function markPeriod(today: string) {
    if (!owner() || lastPeriod.value === today) {
      return;
    }
    lastPeriod.value = today;
    try {
      localStorage.setItem(shownPrefix + owner(), today);
    } catch {
      failed.value = true;
    }
  }
  function sync(event: StorageEvent) {
    if (event.key === prefix + owner() || event.key === shownPrefix + owner() || !event.key) {
      load();
    }
  }
  watch(owner, load, { immediate: true, flush: 'sync' });
  onMounted(() => window.addEventListener('storage', sync));
  onBeforeUnmount(() => window.removeEventListener('storage', sync));
  return { enabled, failed, preference, save, lastPeriod, markPeriod };
}

type History = Parameters<typeof journalFeed>[0];

export function memoryForDay(data: History, today: string, lastPeriod = '') {
  const anniversary = previousAnniversary(today);
  const week = startOfWeek(anniversary);
  const month = startOfMonth(anniversary);
  const weekEnd = endOfWeek(week);
  const monthEnd = endOfMonth(month);
  // Preserve exact calendar matches. A missing 29 February can only yield a period.
  const dates = [12, 6, 1].map((offset) => addMonths(today, -offset).slice(0, 8) + today.slice(8));
  const matches = (entry: { date: string }) =>
    dates.includes(entry.date) || (entry.date >= week && entry.date <= weekEnd) || (entry.date >= month && entry.date <= monthEnd);
  const entries = journalFeed({
    dailyEntries: data.dailyEntries.filter(matches),
    results: data.results.filter(matches),
    lifeEvents: data.lifeEvents.filter(matches),
    courses: data.courses?.filter(matches),
    weeklyReviews: data.weeklyReviews.filter((r) => r.weekStart === week),
    monthlyReviews: data.monthlyReviews.filter((r) => r.monthStart === month),
    settings: { experimentHistory: data.settings.experimentHistory.filter((r) => matches({ date: r.endDate })) },
  }).filter((item) => item.type !== 'sleep' && (item.title.trim() || item.text.trim()));
  for (const [index, date] of dates.entries()) {
    const sameDay = entries.filter((record) => record.date === date && record.type !== 'week' && record.type !== 'month');
    const item = sameDay.find((record) => record.type !== 'course' && record.type !== 'experiment') ?? sameDay[0];
    if (item) {
      return {
        key: item.key,
        date,
        label: ['Год назад', 'Полгода назад', 'Месяц назад'][index],
        when: formatDate(date, { day: 'numeric', month: 'short', year: 'numeric' }),
        title: item.type === 'course' ? item.text || item.title : item.title,
        to: item.to,
        period: false,
        action: 'Открыть запись',
      };
    }
  }
  const last = /^\d{4}-\d{2}-\d{2}$/.test(lastPeriod) && lastPeriod !== today ? previousAnniversary(lastPeriod) : '';
  const inWeek = entries.some((item) => item.type !== 'month' && item.date >= week && item.date <= weekEnd);
  if (inWeek && (!last || startOfWeek(last) !== week)) {
    return {
      key: 'week:' + week,
      date: week,
      label: 'Год назад',
      when: formatDate(week, { day: 'numeric', month: 'short' }) + ' – ' + formatDate(weekEnd, { day: 'numeric', month: 'short' }),
      title:
        'Неделя с ' +
        formatDate(week, { day: 'numeric', month: 'long', year: 'numeric' }) +
        ' по ' +
        formatDate(weekEnd, { day: 'numeric', month: 'long', year: 'numeric' }),
      to: '/more?from=' + week + '&to=' + weekEnd,
      period: true,
      action: 'Перечитать неделю',
    };
  }
  if (!inWeek && (!last || startOfMonth(last) !== month) && entries.some((item) => item.date >= month && item.date <= monthEnd)) {
    const when = formatDate(month, { month: 'long', year: 'numeric' });
    return {
      key: 'month:' + month,
      date: month,
      label: 'Год назад',
      when,
      title: 'Записи за ' + when,
      to: '/more?from=' + month + '&to=' + monthEnd,
      period: true,
      action: 'Перечитать месяц',
    };
  }
  return undefined;
}
