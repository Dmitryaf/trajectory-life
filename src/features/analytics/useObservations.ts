import { computed, watch, type Ref } from 'vue';
import { lifeAreaOptions, type DailyEntry, type ResultRecord, type LifeEventRecord, type CareerState } from '@/types';
import { monthCourseRows } from '@/services/coursePeriods';
import { topicDays, topicCount } from './topicDays';
import { journalRecordPath } from '@/features/journal/journalFeed';
import type { EChartsCoreOption } from 'echarts/core';
import type { TrendMetricId } from './useTimelineNavigation';
import { entriesForPeriod, summarize } from './periodSummary';
import { endOfMonth, formatDate, formatMinutes, monthsBetween, startOfMonth, todayKey } from '@/services/dates';
import { chartColors, chartStyles } from '@/shared/theme/colors';
import { useAppStore } from '@/stores/app';
export function useObservations({
  start,
  end,
  entries,
  results,
  lifeEvents,
  externalCareerIds,
  summary,
  selectedTrendMetric,
  topic,
  selectedMonth,
}: {
  start: Ref<string>;
  end: Ref<string>;
  entries: Ref<DailyEntry[]>;
  results: Ref<ResultRecord[]>;
  lifeEvents: Ref<LifeEventRecord[]>;
  externalCareerIds: Ref<CareerState[]>;
  summary: Ref<ReturnType<typeof summarize>>;
  selectedTrendMetric: Ref<TrendMetricId>;
  topic: Ref<string>;
  selectedMonth: Ref<string>;
}) {
  const store = useAppStore();
  const monthRows = computed(() =>
    monthsBetween(start.value, end.value).map((monthStart) => {
      const monthEnd = monthStart === startOfMonth(todayKey()) ? todayKey() : endOfMonth(monthStart);
      return {
        monthStart,
        label: `${formatDate(monthStart, { month: 'short' })}${monthStart === startOfMonth(todayKey()) ? '*' : ''}`,
        summary: summarize(entriesForPeriod(entries.value, monthStart, monthEnd), externalCareerIds.value),
      };
    }),
  );

  const days = computed(() => topicDays(entries.value, results.value));
  const topics = computed(() => {
    const used = new Set(Array.from(days.value.values()).flatMap((a) => Array.from(a)));
    return [...lifeAreaOptions, ...store.settings.customLifeAreaOptions].filter((a) => used.has(a.id));
  });
  watch(
    topics,
    (items) => {
      if (!items.some((i) => i.id === topic.value)) {
        topic.value = items[0]?.id ?? '';
      }
    },
    { immediate: true },
  );
  const months = computed(() =>
    monthRows.value.map((row) => ({
      key: row.monthStart.slice(0, 7),
      label: formatDate(row.monthStart, { month: 'long', year: 'numeric' }),
    })),
  );
  watch(
    months,
    (items) => {
      if (!items.some((i) => i.key === selectedMonth.value)) {
        selectedMonth.value = items.at(-1)?.key ?? '';
      }
    },
    { immediate: true },
  );
  const topicRows = computed(() => months.value.map((m) => topicCount(days.value, m.key, topic.value)));
  const trendMetricOptions = computed(() => {
    const definitions = [
      {
        id: 'sleep' as const,
        label: 'Сон',
        samples: summary.value.sleepSamples,
        months: monthRows.value.filter((row) => row.summary.sleepSamples > 0).length,
        minimum: 6,
      },
      {
        id: 'energy' as const,
        label: 'Энергия',
        samples: summary.value.energySamples,
        months: monthRows.value.filter((row) => row.summary.energySamples > 0).length,
        minimum: 6,
      },
      {
        id: 'weight' as const,
        label: 'Вес',
        samples: summary.value.weightSamples,
        months: monthRows.value.filter((row) => row.summary.weightSamples > 0).length,
        minimum: 3,
      },
    ];
    const available = definitions.filter((metric) => metric.samples >= metric.minimum && metric.months >= 2);
    if (!topics.value.length || days.value.size < 2) {
      return available;
    }
    return [...available, { id: 'topic' as const, label: 'Темы записей', samples: days.value.size }];
  });
  watch(
    trendMetricOptions,
    (options) => {
      if (!options.some((option) => option.id === selectedTrendMetric.value) && options[0]) {
        selectedTrendMetric.value = options[0].id;
      }
    },
    { immediate: true },
  );
  const selectedTrendMetricInfo = computed(() => trendMetricOptions.value.find((option) => option.id === selectedTrendMetric.value));
  const eventLines = computed(() =>
    monthRows.value.flatMap((row) => {
      const events = lifeEvents.value.filter((event) => event.date.startsWith(row.monthStart.slice(0, 7)));
      return events.length
        ? [
            {
              name: events.map((event) => `${formatDate(event.date, { day: 'numeric', month: 'short' })}: ${event.title}`).join('\n'),
              xAxis: row.label,
            },
          ]
        : [];
    }),
  );
  const trendMetricValues = computed(() =>
    monthRows.value.map((row, index) => {
      if (selectedTrendMetric.value === 'topic') {
        return topicRows.value[index]?.value ?? null;
      }
      if (selectedTrendMetric.value === 'sleep') {
        return minutesToHours(row.summary.averageSleep);
      }
      if (selectedTrendMetric.value === 'energy') {
        return roundValue(row.summary.averageEnergy);
      }
      return roundValue(row.summary.averageWeightKg);
    }),
  );
  const trendMetricDescription = computed(() => {
    const metric = selectedTrendMetric.value;
    const values = monthRows.value
      .map((row, index) => {
        const value = trendMetricValues.value[index];
        return value === null
          ? null
          : `${row.label}: ${formatTrendTooltipValue(metric, value)} (${metric === 'topic' ? 'дней с отметками' : 'измерений'}: ${trendMetricSamples(index)})`;
      })
      .filter((value): value is string => Boolean(value));
    return `${selectedTrendMetricInfo.value?.label ?? 'Показатель'}: ${selectedTrendMetricInfo.value?.samples ?? 0} наблюдений. Месячные значения: ${values.join('; ')}. Текущий месяц может быть неполным. Совпадение с событием не доказывает причину. Выберите месяц, чтобы прочитать записи.`;
  });
  function trendMetricSamples(index: number) {
    if (selectedTrendMetric.value === 'topic') {
      return topicRows.value[index]?.total ?? 0;
    }
    const summary = monthRows.value[index]?.summary;
    if (selectedTrendMetric.value === 'sleep') {
      return summary?.sleepSamples ?? 0;
    }
    if (selectedTrendMetric.value === 'energy') {
      return summary?.energySamples ?? 0;
    }
    return summary?.weightSamples ?? 0;
  }
  function monthValue(index: number) {
    const metric = selectedTrendMetric.value;
    const value = trendMetricValues.value[index] ?? null;
    if (value === null) {
      return metric === 'topic' ? 'Нет отметок' : 'Нет измерений';
    }
    if (metric === 'topic') {
      return value + ' из ' + trendMetricSamples(index);
    }
    const sleep = monthRows.value[index]?.summary.averageSleep;
    if (metric === 'sleep' && sleep != null) {
      return formatMinutes(Math.round(sleep));
    }
    return formatTrendTooltipValue(metric, value);
  }
  function previousMonth(index: number) {
    if (index <= 0) {
      return '';
    }
    const samples = trendMetricSamples(index - 1);
    const count = selectedTrendMetric.value !== 'topic' && samples ? 'измерений ' + samples : '';
    return [months.value[index - 1].label, monthValue(index - 1), count].filter(Boolean).join(' · ');
  }
  const selection = computed(() => {
    const index = months.value.findIndex((m) => m.key === selectedMonth.value);
    const metric = selectedTrendMetric.value;
    const label = monthValue(index);
    const previous = previousMonth(index);
    const from = monthRows.value[index]?.monthStart;
    const priorities = from
      ? monthCourseRows(store.courses, from, endOfMonth(from) < end.value ? endOfMonth(from) : end.value).map(
          ({ version, when, focus }) => ({ id: version.id, date: version.date, when, text: focus }),
        )
      : [];
    const samples = trendMetricSamples(index);
    const topicLabel = topics.value.find((t) => t.id === topic.value)?.label ?? '';
    const caption = metric === 'topic' ? `Дни с темой «${topicLabel}» среди дней с отметками` : `Измерений за месяц — ${samples}`;
    const notes = entries.value.filter((e) => e.date.startsWith(selectedMonth.value)).sort((a, b) => b.date.localeCompare(a.date));
    const sleepNote = metric === 'sleep' ? notes.find((e) => e.sleepNote?.trim()) : undefined;
    const matches = (a: string) => metric !== 'topic' || a === topic.value;
    const day = notes.find((e) => e.importantFact && (metric !== 'topic' || e.lifeAreas?.includes(topic.value)));
    const result = results.value
      .filter((e) => e.date.startsWith(selectedMonth.value) && matches(e.area))
      .sort((a, b) => b.date.localeCompare(a.date))[0];
    const event = lifeEvents.value.find((e) => e.date.startsWith(selectedMonth.value) && e.type !== 'insight');
    const thought = lifeEvents.value.find((e) => e.date.startsWith(selectedMonth.value) && e.type === 'insight');
    const source = sleepNote ?? day ?? result ?? (metric === 'topic' ? undefined : thought);
    const excerpt = source && {
      date: source.date,
      to:
        'importantFact' in source
          ? '/today?date=' + source.date + (sleepNote ? '#sleep-note' : '#day-note')
          : journalRecordPath('type' in source ? '/events' : '/results', source),
      text: 'importantFact' in source ? sleepNote?.sleepNote || source.importantFact : source.note || source.title,
    };
    return { label, caption, previous, priorities, excerpt, event, month: selectedMonth.value, topicLabel };
  });
  const trendMetricOption = computed<EChartsCoreOption>(() => {
    const selectedIndex = months.value.findIndex(({ key }) => key === selectedMonth.value);
    const metric = selectedTrendMetric.value;
    let axis: Record<string, unknown> = { scale: true, formatter: '{value}кг' };
    let color: string = chartColors.weight;
    if (metric === 'topic') {
      axis = { min: 0, minInterval: 1, formatter: '{value}' };
      color = chartColors.energy;
    }
    if (metric === 'sleep') {
      axis = { min: 0, max: 12, formatter: '{value}ч' };
      color = chartColors.sleep;
    } else if (metric === 'energy') {
      axis = { min: 1, max: 5, formatter: '{value}' };
      color = chartColors.energy;
    }
    return {
      color: [color],
      tooltip: { trigger: 'axis', renderMode: 'richText', confine: true },
      grid: { left: 52, right: 24, top: 20, bottom: 34 },
      xAxis: {
        type: 'category',
        data: monthRows.value.map((row) => row.label),
        axisTick: { show: false },
        axisLine: { lineStyle: chartStyles.axisLine },
        axisLabel: chartStyles.axisLabel,
      },
      yAxis: {
        type: 'value',
        ...axis,
        axisLabel: { formatter: axis.formatter, color: chartColors.axis },
        splitLine: { lineStyle: chartStyles.splitLine },
      },
      series: [
        {
          name: selectedTrendMetricInfo.value?.label,
          type: 'line',
          showAllSymbol: true,
          symbolSize: (_: unknown, params: { dataIndex: number }) => (params.dataIndex === selectedIndex ? 15 : 8),
          data: trendMetricValues.value,
          connectNulls: false,
          lineStyle: { width: 3 },
          tooltip: {
            valueFormatter: (value: unknown, dataIndex: number) =>
              `${formatTrendTooltipValue(metric, value)} (${metric === 'topic' ? 'дней с отметками' : 'измерений'}: ${trendMetricSamples(dataIndex)})`,
          },
          markLine: {
            symbol: ['none', 'none'],
            lineStyle: { color: chartColors.event, type: 'dashed', width: 1.5 },
            label: { show: false },
            tooltip: { formatter: (params: { data?: { name?: string } }) => params.data?.name ?? 'Важное событие' },
            data: metric === 'topic' ? [] : eventLines.value,
          },
        },
      ],
    };
  });

  function minutesToHours(value: number | null): number | null {
    return value === null ? null : Math.round((value / 60) * 10) / 10;
  }
  function roundValue(value: number | null): number | null {
    return value === null ? null : Math.round(value * 10) / 10;
  }

  function formatTrendTooltipValue(metric: TrendMetricId, rawValue: unknown): string {
    const value = numericTrendValue(rawValue);
    if (value === null) {
      return '—';
    }
    const formatted = value.toLocaleString('ru-RU', { maximumFractionDigits: 1 });
    if (metric === 'sleep') {
      return `${formatted} ч`;
    }
    if (metric === 'energy') {
      return `${formatted}/5`;
    }
    if (metric === 'topic') {
      return formatted;
    }
    return `${formatted} кг`;
  }

  function numericTrendValue(value: unknown): number | null {
    if (typeof value === 'number') {
      return Number.isFinite(value) ? value : null;
    }
    if (Array.isArray(value)) {
      for (let index = value.length - 1; index >= 0; index -= 1) {
        const item = value[index];
        if (typeof item === 'number' && Number.isFinite(item)) {
          return item;
        }
      }
      return null;
    }
    if (value && typeof value === 'object' && 'value' in value) {
      return numericTrendValue(value.value);
    }
    return null;
  }

  return { selection, months, topics, trendMetricOptions, selectedTrendMetricInfo, trendMetricOption, trendMetricDescription };
}
