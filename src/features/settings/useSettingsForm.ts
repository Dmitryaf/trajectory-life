import { confirmDataReset, resetJournal } from './confirmDataReset';
import { computed, ref } from 'vue';
import { useAppStore } from '@/stores/app';
import { useAuthStore } from '@/stores/auth';
import { notifyInfo } from '@/services/notifications';
import { useSettingsCards } from './useSettingsCards';
import {
  activityOptions,
  careerOptions,
  careerEntryOptions,
  createCustomOption,
  dailyBlockOptions,
  legacyActivityOptions,
  legacyCareerOptions,
  lifeAreaOptions,
  type ActivityId,
  type CareerState,
  type DailyBlockId,
  type LifeAreaId,
  type Option,
} from '@/types';

export function useSettingsForm() {
  const store = useAppStore();
  const { settings, save, runAction, isSaving, cardDirty, replaceSettingsFromStore } = useSettingsCards(store);
  const newCareerLabel = ref('');
  const newActivityLabel = ref('');
  const newLifeAreaLabel = ref('');
  const auth = useAuthStore();
  const allCareerOptions = computed(() => {
    const usedIds = new Set(
      store.dailyEntries.flatMap((entry) => [...entry.careerStates, ...(entry.careerState ? [entry.careerState] : [])]),
    );
    return [
      ...new Map(
        [
          ...careerEntryOptions,
          ...settings.customCareerOptions.filter((option) => !option.archived),
          ...[...careerOptions, ...legacyCareerOptions].filter((option) => usedIds.has(option.id)),
        ].map((option) => [option.id, option]),
      ).values(),
    ];
  });
  const activeActivityOptions = computed(() => [
    ...activityOptions.filter((option) => !settings.hiddenActivityIds.includes(option.id)),
    ...settings.customActivityOptions.filter((option) => !option.archived),
  ]);
  const hiddenActivityOptions = computed(() => [
    ...activityOptions.filter((option) => settings.hiddenActivityIds.includes(option.id)),
    ...settings.customActivityOptions.filter((option) => option.archived),
  ]);
  const allLifeAreaOptions = computed(() => [...lifeAreaOptions, ...settings.customLifeAreaOptions.filter((option) => !option.archived)]);
  const cloudSession = computed(() => auth.session);
  const storageProtectionTitle = computed(() => {
    if (store.storagePersistenceStatus === 'persisted') {
      return 'Включено постоянное хранение';
    }
    if (store.storagePersistenceStatus === 'checking' || store.storagePersistenceStatus === 'unknown') {
      return 'Проверяю локальное хранилище';
    }
    if (store.storagePersistenceStatus === 'best-effort') {
      return 'Браузер может удалить локальные записи';
    }
    if (store.storagePersistenceStatus === 'unsupported') {
      return 'Браузер не сообщил, как долго хранит записи';
    }
    return 'Не удалось проверить режим хранения';
  });
  const storageProtectionText = computed(() => {
    if (store.storagePersistenceStatus === 'persisted') {
      return 'Если очистить данные сайта, записи на устройстве исчезнут. Сохраните копию отдельно.';
    }
    if (store.storagePersistenceStatus === 'checking' || store.storagePersistenceStatus === 'unknown') {
      return 'Записи уже доступны. Проверка не блокирует работу приложения.';
    }
    return 'Если на устройстве закончится место, можно потерять записи. Сохраните копию отдельно.';
  });
  async function toggleDailyBlock(id: DailyBlockId) {
    const active = settings.activeDailyBlocks.includes(id);
    const activeDailyBlocks = active ? settings.activeDailyBlocks.filter((block) => block !== id) : [...settings.activeDailyBlocks, id];
    await save(active ? 'Блок скрыт' : 'Блок показан', 'daily-blocks', { ...settings, activeDailyBlocks });
  }

  async function selectLifeAreas(value: LifeAreaId | LifeAreaId[] | null) {
    if (Array.isArray(value)) {
      await save('Области сохранены', 'life-areas', { ...settings, activeLifeAreas: value });
    }
  }

  async function addCareerOption() {
    if (isSaving('career')) {
      return;
    }
    const label = newCareerLabel.value.trim();
    if (!label || hasOption(careerEntryOptions, label)) {
      return;
    }
    const archived = findArchived(settings.customCareerOptions, label);
    if (archived) {
      archived.archived = false;
      newCareerLabel.value = '';
      await save('Настройки сохранены', 'career');
      return;
    }
    if (hasOption(settings.customCareerOptions, label)) {
      return;
    }
    settings.customCareerOptions.push({ ...createCustomOption(label, 'career'), countsAsExternal: false });
    newCareerLabel.value = '';
    await save('Настройки сохранены', 'career');
  }

  async function addActivityOption() {
    if (isSaving('activity')) {
      return;
    }
    const label = newActivityLabel.value.trim();
    if (!label) {
      return;
    }
    const hiddenBuiltIn = activityOptions.find(
      (option) => settings.hiddenActivityIds.includes(option.id) && sameLabel(option.label, label),
    );
    if (hiddenBuiltIn) {
      settings.hiddenActivityIds = settings.hiddenActivityIds.filter((id) => id !== hiddenBuiltIn.id);
      newActivityLabel.value = '';
      await save('Вариант активности возвращён', 'activity');
      return;
    }
    if (hasOption(activityOptions, label)) {
      return;
    }
    const archived = findArchived(settings.customActivityOptions, label);
    if (archived) {
      archived.archived = false;
    } else if (!hasOption(settings.customActivityOptions, label)) {
      const legacy = legacyActivityOptions.find((option) => sameLabel(option.label, label));
      settings.customActivityOptions.push(legacy ? { ...legacy, custom: true } : createCustomOption(label, 'activity'));
    }
    newActivityLabel.value = '';
    await save('Варианты активности сохранены', 'activity');
  }

  async function removeActivityOption(id: ActivityId) {
    if (isSaving('activity')) {
      return;
    }
    const option = settings.customActivityOptions.find((item) => item.id === id);
    if (option) {
      option.archived = true;
    } else if (!settings.hiddenActivityIds.includes(id)) {
      settings.hiddenActivityIds.push(id);
    }
    await save('Вариант убран из ежедневной записи', 'activity');
  }

  async function restoreActivityOption(id: ActivityId) {
    if (isSaving('activity')) {
      return;
    }
    const option = settings.customActivityOptions.find((item) => item.id === id);
    if (option) {
      option.archived = false;
    } else {
      settings.hiddenActivityIds = settings.hiddenActivityIds.filter((activityId) => activityId !== id);
    }
    await save('Вариант активности возвращён', 'activity');
  }

  async function removeCareerOption(id: CareerState) {
    if (isSaving('career')) {
      return;
    }
    const option = settings.customCareerOptions.find((item) => item.id === id);
    if (option) {
      option.archived = true;
    }
    await save('Настройки сохранены', 'career');
  }

  async function addLifeArea() {
    if (isSaving('life-areas')) {
      return;
    }
    const label = newLifeAreaLabel.value.trim();
    if (!label || hasOption(lifeAreaOptions, label)) {
      return;
    }
    const archived = findArchived(settings.customLifeAreaOptions, label);
    if (archived) {
      archived.archived = false;
      settings.activeLifeAreas.push(archived.id);
      newLifeAreaLabel.value = '';
      await save('Настройки сохранены', 'life-areas');
      return;
    }
    if (hasOption(settings.customLifeAreaOptions, label)) {
      return;
    }
    const option = createCustomOption(label, 'life');
    settings.customLifeAreaOptions.push(option);
    settings.activeLifeAreas.push(option.id);
    newLifeAreaLabel.value = '';
    await save('Настройки сохранены', 'life-areas');
  }

  async function removeLifeArea(id: LifeAreaId) {
    if (isSaving('life-areas')) {
      return;
    }
    const option = settings.customLifeAreaOptions.find((item) => item.id === id);
    if (option) {
      option.archived = true;
    }
    settings.activeLifeAreas = settings.activeLifeAreas.filter((area) => area !== id);
    await save('Настройки сохранены', 'life-areas');
  }

  function hasOption(options: { label: string }[], label: string) {
    return options.some((option) => sameLabel(option.label, label));
  }

  function sameLabel(left: string, right: string) {
    return left.trim().toLocaleLowerCase('ru-RU') === right.trim().toLocaleLowerCase('ru-RU');
  }

  function findArchived<T extends string>(options: Option<T>[], label: string) {
    return options.find((option) => option.archived && option.label.trim().toLocaleLowerCase('ru-RU') === label.toLocaleLowerCase('ru-RU'));
  }

  async function clearAll() {
    if (isSaving('clear-data') || !confirmDataReset(Boolean(cloudSession.value))) {
      return;
    }
    await runAction('clear-data', 'Не удалось удалить данные', async () => {
      await resetJournal(store, cloudSession.value);
      replaceSettingsFromStore();
      notifyInfo('Записи и настройки на этом устройстве удалены');
    });
  }

  return {
    dailyBlockOptions,
    store,
    settings,
    cardDirty,
    newCareerLabel,
    newActivityLabel,
    newLifeAreaLabel,
    allCareerOptions,
    activeActivityOptions,
    hiddenActivityOptions,
    allLifeAreaOptions,
    storageProtectionTitle,
    storageProtectionText,
    isSaving,
    save,
    toggleDailyBlock,
    selectLifeAreas,
    addCareerOption,
    addActivityOption,
    removeActivityOption,
    restoreActivityOption,
    removeCareerOption,
    addLifeArea,
    removeLifeArea,
    clearAll,
    replaceSettingsFromStore,
  };
}
