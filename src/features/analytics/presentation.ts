import type { ContextFactorId, DailyEntry, LifeAreaId, Option } from '@/types';
import { actionDirectionOptions, contextFactorOptions, legacyContextFactorOptions, lifeAreaOptions, specialDayOptions } from '@/types';
import { formatMinutes } from '@/services/dates';
import { careerStatesForEntry, type PeriodSummary } from './periodSummary';

export function mentionedAreas(summary: PeriodSummary, custom: Option[]) {
  return [...lifeAreaOptions, ...custom].filter((option) => summary.areaCounts[option.id] > 0);
}

export function weeklyAreaRows(summary: PeriodSummary, topics: Option[]) {
  return [
    ...(summary.careerSamples ? [{ id: 'career', label: 'Рабочие дела', icon: '↗', metric: true }] : []),
    ...(summary.movementSamples ? [{ id: 'sport', label: 'Физическая активность', icon: '△', metric: true }] : []),
    ...topics.map((option) => ({ ...option, metric: false, label: 'Тема · ' + option.label })),
  ];
}

export function weekSummaryText(summary: PeriodSummary, activeAreas: LifeAreaId[], areaOptions: Option[] = lifeAreaOptions): string {
  if (!summary.coveredEntriesCount) {
    return 'Пока нет заполненных записей за эту неделю. Здесь появятся ваши записи.';
  }

  const labels = new Map(areaOptions.map((item) => [item.id, item.label]));
  const present = activeAreas.filter((area) => summary.areaCounts[area] > 0).map((area) => (labels.get(area) ?? area).toLowerCase());
  const absent =
    summary.lifeAreaSamples > 0
      ? activeAreas.filter((area) => (summary.areaCounts[area] ?? 0) === 0).map((area) => (labels.get(area) ?? area).toLowerCase())
      : [];
  const parts: string[] = [];
  if (summary.careerSamples) {
    parts.push(`работа отмечена в ${summary.careerDays} из ${summary.careerSamples} заполненных дней этого блока`);
  }
  if (summary.movementSamples) {
    parts.push(`${summary.movementDays} ${plural(summary.movementDays, 'день с активностью', 'дня с активностью', 'дней с активностью')}`);
  }
  if (summary.nutritionSupportDays || summary.nutritionBlockDays) {
    parts.push(`питание поддержало ${summary.nutritionSupportDays}, мешало ${summary.nutritionBlockDays}`);
  }

  if (summary.averageSleep !== null) {
    parts.push(`средний сон ${formatMinutes(Math.round(summary.averageSleep))} (измерений: ${summary.sleepSamples})`);
  }
  if (summary.averageTimeInBed !== null && summary.averageSleep !== null && summary.averageTimeInBed - summary.averageSleep >= 45) {
    parts.push(`в кровати ${formatMinutes(Math.round(summary.averageTimeInBed))} (измерений: ${summary.timeInBedSamples})`);
  }
  let text = parts.length ? `За неделю: ${parts.join(', ')}.` : `Дней с записями за неделю: ${summary.coveredEntriesCount}.`;
  if (present.length) {
    text += ` Вы отмечали: ${present.join(', ')}.`;
  }
  if (absent.length) {
    text += ` Не отмечались: ${absent.join(', ')}.`;
  }
  return text;
}

export function hasArea(entry: DailyEntry | undefined, area: string): boolean {
  if (!entry) {
    return false;
  }
  if (area === 'career') {
    return careerStatesForEntry(entry).length > 0;
  }
  if (area === 'sport') {
    return entry.activities.some((activity) => activity !== 'recovery');
  }
  return entry.lifeAreas.includes(area as LifeAreaId);
}

export function specialDayLabel(value: string | null): string {
  return specialDayOptions.find((option) => option.id === value)?.label ?? 'Особый день';
}

export function contextFactorLabel(value: string, factorOptions: Option<ContextFactorId>[] = contextFactorOptions): string {
  return (
    factorOptions.find((option) => option.id === value)?.label ??
    legacyContextFactorOptions.find((option) => option.id === value)?.label ??
    value
  );
}

export function historicalActionLabel(entry: DailyEntry) {
  if (entry.actionDirection) {
    return actionDirectionLabel(entry.actionDirection);
  }
  return entry.recordedFields.includes('actionDirection') ? 'Шага по цели не было' : 'Заметка';
}

export function actionDirectionLabel(value: string | null): string {
  return actionDirectionOptions.find((option) => option.id === value)?.label ?? 'Не отмечено';
}

function plural(value: number, one: string, few: string, many: string): string {
  const mod10 = value % 10;
  const mod100 = value % 100;
  if (mod10 === 1 && mod100 !== 11) {
    return one;
  }
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return few;
  }
  return many;
}
