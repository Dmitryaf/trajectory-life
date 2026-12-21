<script setup lang="ts">
import { computed, ref } from 'vue';
const options = [
  {
    label: 'Не помню пароль аккаунта',
    help: 'На экране входа выберите «Не помню пароль». Ссылка из письма поможет войти в аккаунт. У защищённого дневника отдельный пароль.',
  },
  {
    label: 'Не помню пароль дневника',
    help: 'Проверьте сохранённые пароли в браузере. Если остался код восстановления, выберите «Использовать код восстановления» при открытии дневника.',
  },
  {
    label: 'У меня есть другое устройство',
    help: 'Если там открывается дневник, не выходите из аккаунта. Сначала сохраните отдельную копию в настройках данных и проверьте, что файл открывается.',
  },
  {
    label: 'У меня есть файл с копией',
    help: 'В разделе «Данные» найдите «Проверить или восстановить копию» и нажмите «Выбрать файл». Для зашифрованного файла подойдёт пароль или код от этой копии. Восстановление заменит текущие записи.',
  },
  {
    label: 'Потерял пароль и код',
    help: 'Поищите памятку в загрузках и проверьте другие устройства. Если вы потеряли пароль и код, поддержка не сможет восстановить доступ к защищённым записям.',
  },
];
if (import.meta.env.VITE_ENABLE_DIARY_PROTECTION === 'true') {
  options.push({
    label: 'Раньше я подключил доверенное устройство',
    help: 'Войдите в аккаунт в том же браузере. Выберите «Подтвердить на этом устройстве» и пройдите системную проверку. Затем в настройках данных обновите пароль и код.',
  });
}
const selected = ref(0);
const address = 'trajectory-life@mail.ru';
const mail = computed(
  () =>
    'mailto:' +
    address +
    '?subject=' +
    encodeURIComponent('Доступ к дневнику') +
    '&body=' +
    encodeURIComponent('Здравствуйте! ' + options[selected.value].label + '. Подскажите, что можно сделать?'),
);
</script>
<template>
  <details class="recovery-help">
    <summary>Не получается открыть дневник?</summary>
    <label
      >Что произошло?
      <select v-model="selected">
        <option v-for="(item, index) in options" :key="item.label" :value="index">{{ item.label }}</option>
      </select>
    </label>
    <p role="status">{{ options[selected].help }}</p>
    <p>
      Не отправляйте пароли, коды восстановления и записи. Письмо откроется в почтовом приложении, где вы сможете проверить его перед
      отправкой.
    </p>
    <a :href="mail">Написать в поддержку</a>
    <span>{{ address }}</span>
  </details>
</template>
<style scoped>
.recovery-help {
  margin-top: 12px;
  color: var(--navy);
  font-size: 14px;
  line-height: 1.55;
}
summary {
  cursor: pointer;
  padding: 12px 0;
  font-weight: 700;
}
label,
span {
  display: block;
}
select {
  width: 100%;
  margin-top: 6px;
  min-height: 44px;
}
a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: var(--brand-strong);
}
</style>
