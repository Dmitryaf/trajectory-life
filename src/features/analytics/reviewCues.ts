import type { ContextFactorId, DailyEntry, LifeEventRecord, Option, ResultRecord } from '@/types';
import { contextFactorOptions, externalCareerStates } from '@/types';
import { formatMinutes } from '@/services/dates';
import { dataCoverageLevel } from './coverage';
import { factorComparisonText, factorSummaries } from './observations';
import { summarize, type PeriodSummary } from './periodSummary';

export type ReviewCue = {
  id: string;
  title: string;
  text: string;
  shortText?: string;
  tone: 'good' | 'warning' | 'neutral';
  detailOnly?: boolean;
};

export function selectPrimaryReviewCues(cues: ReviewCue[]): ReviewCue[] {
  const priority = ['factor', 'sleep-regularity', 'short-sleep', 'nutrition'];
  return cues
    .filter((cue) => !cue.detailOnly && priority.includes(cue.id))
    .sort((a, b) => priority.indexOf(a.id) - priority.indexOf(b.id))
    .slice(0, 3);
}

export function buildReviewCues(
  period: 'week' | 'month',
  entries: DailyEntry[],
  results: ResultRecord[],
  lifeEvents: LifeEventRecord[],
  externalCareerIds: string[] = externalCareerStates,
  factorOptions: Option<ContextFactorId>[] = contextFactorOptions,
): ReviewCue[] {
  const summary = summarize(entries, externalCareerIds);
  const factors = factorSummaries(entries, factorOptions);
  const cues: ReviewCue[] = [];
  const enoughEntries =
    period === 'week'
      ? summary.ordinaryCoveredEntriesCount >= 4 && summary.ordinaryCoreEntriesCount >= 2
      : summary.ordinaryCoveredEntriesCount >= 12 && summary.ordinaryCoreEntriesCount >= 6;
  const minTarget =
    period === 'week' ? '4 заполненных дня, из них 2 с основными полями' : '12 заполненных дней, из них 6 с основными полями';

  cues.push({
    id: 'coverage',
    title: enoughEntries ? 'Есть записи для сравнения' : 'Данных пока мало',
    text: enoughEntries
      ? `${summary.ordinaryCoveredEntriesCount} заполненных дней, из них ${summary.ordinaryCoreEntriesCount} с основными полями.`
      : `Для сравнения нужно ${minTarget}. Без особых дней заполнено ${summary.ordinaryCoveredEntriesCount}, с основными полями — ${summary.ordinaryCoreEntriesCount}.`,
    tone: enoughEntries ? 'good' : 'warning',
  });

  appendSleepCues(cues, entries, summary);

  const leadingFactor = preferredFactor(factors);
  if (leadingFactor && leadingFactor.count >= 2) {
    const comparison = factorComparisonText(leadingFactor);
    cues.push({
      id: 'factor',
      title: 'Повторяющееся условие',
      text: `Отметка «${leadingFactor.label}» встречалась ${leadingFactor.count} ${plural(leadingFactor.count, 'раз', 'раза', 'раз')}.${comparison ? ` ${comparison}` : ' Для сравнения пока мало записей.'}`,
      shortText: factorComparisonText(leadingFactor, true),
      tone: 'neutral',
      detailOnly: !comparison,
    });
  }

  if (summary.externalSteps > 0 || summary.careerDays > 0) {
    cues.push({
      id: 'career',
      title: 'Работа была частью этого периода',
      text: `Работа отмечена в ${summary.careerDays} из ${summary.careerSamples} заполненных дней этого блока.`,
      tone: 'neutral',
    });
  }

  appendPeriodOutcomeCues(cues, summary, results, lifeEvents);

  return limitCues(cues, ['coverage', 'results', 'context']);
}

function appendSleepCues(cues: ReviewCue[], entries: DailyEntry[], summary: PeriodSummary): void {
  const shortSleepDays = entries.filter(
    (entry) => entry.specialDay === null && entry.sleepMinutes !== null && entry.sleepMinutes < 420,
  ).length;
  if (shortSleepDays >= 2) {
    cues.push({
      id: 'short-sleep',
      title: 'Были дни со сном меньше 7 часов',
      text: `Сон короче 7 часов отмечен в ${shortSleepDays} из ${summary.sleepSamples} дней с данными о сне.`,
      tone: 'warning',
    });
  } else if (summary.averageSleep !== null) {
    cues.push({ id: 'sleep-baseline', title: 'Сон за период', text: sleepContextText(summary, entries), tone: 'neutral' });
  }
  const timingVariation = Math.max(summary.bedtimeVariationMinutes ?? 0, summary.wakeTimeVariationMinutes ?? 0);
  if (summary.sleepTimingSamples >= 4 && timingVariation >= 90) {
    cues.push({
      id: 'sleep-regularity',
      title: 'Время сна заметно менялось',
      text: `Разброс времени отхода ко сну или подъёма около ${Math.round(timingVariation)} мин.`,
      tone: 'neutral',
    });
  }
}

function appendPeriodOutcomeCues(cues: ReviewCue[], summary: PeriodSummary, results: ResultRecord[], lifeEvents: LifeEventRecord[]): void {
  if (results.length) {
    cues.push({
      id: 'results',
      title: 'Сохранённые итоги',
      text: `${results.length} ${plural(results.length, 'итог', 'итога', 'итогов')} за период.`,
      tone: 'good',
    });
  }
  if (summary.nutritionBlockDays >= 2 || summary.nutritionSupportDays >= 3) {
    const blocksGoal = summary.nutritionBlockDays >= 2;
    cues.push({
      id: 'nutrition',
      title: 'Питание',
      text: blocksGoal
        ? `В ${summary.nutritionBlockDays} из ${summary.nutritionSamples} отмеченных дней вы указали, что питание мешало цели.`
        : `В ${summary.nutritionSupportDays} из ${summary.nutritionSamples} отмеченных дней вы указали, что питание помогало цели.`,
      tone: blocksGoal ? 'warning' : 'good',
    });
  }
  if (summary.experimentMarkedDays >= 2) {
    cues.push({
      id: 'experiment',
      title: 'Есть данные эксперимента',
      text: `Получилось сделать выбранное изменение в ${summary.experimentCompletedDays} из ${summary.experimentMarkedDays} отмеченных дней.`,
      tone: 'neutral',
    });
  }
  if (summary.specialDays || lifeEvents.length) {
    cues.push({
      id: 'context',
      title: 'Особые дни и события',
      text: `${summary.specialDays} особых ${plural(summary.specialDays, 'день', 'дня', 'дней')} и ${lifeEvents.length} ${plural(lifeEvents.length, 'важное событие', 'важных события', 'важных событий')}.`,
      tone: 'neutral',
    });
  }
}

export function buildRangeReviewCues(
  rangeMonths: number,
  entries: DailyEntry[],
  results: ResultRecord[],
  lifeEvents: LifeEventRecord[],
  externalCareerIds: string[] = externalCareerStates,
  factorOptions: Option<ContextFactorId>[] = contextFactorOptions,
): ReviewCue[] {
  const summary = summarize(entries, externalCareerIds);
  const cues: ReviewCue[] = [];
  const coveredEntries = entries.filter((entry) => dataCoverageLevel(entry) > 0);
  const monthsWithData = new Set(coveredEntries.map((entry) => entry.date.slice(0, 7))).size;
  const enoughEntries =
    summary.ordinaryCoveredEntriesCount >= rangeMonths * 8 &&
    summary.ordinaryCoreEntriesCount >= rangeMonths * 4 &&
    monthsWithData >= Math.max(2, rangeMonths - 1);

  cues.push({
    id: 'coverage',
    title: enoughEntries ? 'Записи за выбранный период' : 'Записей для сравнения пока мало',
    text: `${summary.coveredEntriesCount} заполненных дней, из них ${summary.ordinaryCoreEntriesCount} с основными полями, в ${monthsWithData} из ${rangeMonths} мес.`,
    tone: enoughEntries ? 'good' : 'warning',
  });

  const factors = factorSummaries(entries, factorOptions).filter((item) => item.count >= Math.max(3, rangeMonths));
  const factor = preferredFactor(factors);
  if (factor) {
    const comparison = factorComparisonText(factor);
    cues.push({
      id: 'factor',
      title: 'Повторяющееся условие',
      text: `Отметка «${factor.label}» встречалась ${factor.count} ${plural(factor.count, 'раз', 'раза', 'раз')}.${comparison ? ` ${comparison}` : ' Для сравнения пока мало записей.'}`,
      shortText: factorComparisonText(factor, true),
      tone: 'neutral',
      detailOnly: !comparison,
    });
  }

  if (results.length) {
    cues.push({
      id: 'results',
      title: 'Сохранённые итоги',
      text: `${results.length} ${plural(results.length, 'итог', 'итога', 'итогов')} за период.`,
      tone: 'good',
    });
  }

  if (summary.specialDays || lifeEvents.length) {
    cues.push({
      id: 'context',
      title: 'Особые дни и события',
      text: `${summary.specialDays} особых ${plural(summary.specialDays, 'день', 'дня', 'дней')} и ${lifeEvents.length} ${plural(lifeEvents.length, 'важное событие', 'важных события', 'важных событий')}. Дни с отметкой «особый день» не учитываются в средних значениях сна, энергии и веса; события показаны отдельно.`,
      tone: 'neutral',
    });
  }

  return limitCues(cues, ['coverage', 'results', 'context']);
}

export function ratioPercent(value: number, total: number): number | null {
  return total > 0 ? Math.round((value / total) * 100) : null;
}

function preferredFactor(factors: ReturnType<typeof factorSummaries>) {
  return factors.find((factor) => factorComparisonText(factor)) ?? factors[0];
}

function limitCues(cues: ReviewCue[], requiredIds: string[]): ReviewCue[] {
  const primary = selectPrimaryReviewCues(cues);
  const selected = [...primary, ...cues.filter((cue) => !primary.includes(cue))].slice(0, 6);
  for (const id of requiredIds) {
    const required = cues.find((cue) => cue.id === id);
    if (!required || selected.some((cue) => cue.id === id)) {
      continue;
    }
    let replaceIndex = -1;
    for (let index = selected.length - 1; index >= 0; index -= 1) {
      if (!requiredIds.includes(selected[index].id) && !primary.includes(selected[index])) {
        replaceIndex = index;
        break;
      }
    }
    if (replaceIndex >= 0) {
      selected[replaceIndex] = required;
    }
  }
  return selected.sort((a, b) => cues.indexOf(a) - cues.indexOf(b));
}

function sleepContextText(summary: PeriodSummary, entries: DailyEntry[]): string {
  const sleep =
    summary.averageSleep === null ? '—' : `${formatMinutes(Math.round(summary.averageSleep))} (измерений: ${summary.sleepSamples})`;
  const inBed =
    summary.averageTimeInBed === null
      ? ''
      : `, в кровати ${formatMinutes(Math.round(summary.averageTimeInBed))} (измерений: ${summary.timeInBedSamples})`;
  const pairedSamples = entries.filter(
    (entry) => entry.specialDay === null && entry.sleepMinutes !== null && entry.timeInBedMinutes !== null && entry.timeInBedMinutes > 0,
  ).length;
  const efficiency =
    summary.averageSleepEfficiency === null
      ? ''
      : `, доля сна около ${Math.round(summary.averageSleepEfficiency)}% (пар измерений: ${pairedSamples})`;
  return `Средний сон за период: ${sleep}${inBed}${efficiency}.`;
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
