// @vitest-environment happy-dom

import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import ScalePicker from '@/shared/ui/forms/ScalePicker.vue';
import TodaySaveAction from '../ui/TodaySaveAction.vue';

it('keeps the marker aligned with the actual scale selection, including a cleared field', async () => {
  const picker = mount(ScalePicker, { props: { label: 'Энергия', modelValue: null, lowLabel: 'Мало', highLabel: 'Много' } });
  const marker = '.scale-picker__marker';
  expect(picker.find(marker).exists()).toBe(false);
  const choices = picker.findAll('button');
  await choices[1]!.trigger('click');
  expect(picker.emitted('update:modelValue')).toEqual([[2]]);
  expect(picker.find(marker).exists()).toBe(false);
  await picker.setProps({ modelValue: 2 });
  expect(picker.get(marker).attributes('aria-hidden')).toBe('true');
  expect(picker.get(marker).attributes('style')).toContain('--position: 1');
  await picker.setProps({ modelValue: 5 });
  expect(picker.get(marker).attributes('style')).toContain('--position: 4');
  expect(picker.get('button[aria-pressed=true]').text()).toBe('5');
  await picker.setProps({ modelValue: null });
  expect(picker.find(marker).exists()).toBe(false);
  expect(picker.findAll('button[aria-pressed=true]')).toHaveLength(0);
});

it('never stamps a draft, a discarded edit or an earlier save with newer unsaved edits', async () => {
  const wrapper = mount(TodaySaveAction, {
    props: {
      dirty: true,
      saving: false,
      saved: false,
      disabled: false,
      label: 'Сохранить день',
      notice: 'Черновик сохранён на этом устройстве',
    },
  });
  const seal = () => document.body.querySelector('.day-seal');
  expect(seal()).toBeNull();
  await wrapper.setProps({ dirty: false });
  expect(seal()).toBeNull();
  await wrapper.setProps({ saved: true });
  expect(seal()).not.toBeNull();
  await wrapper.setProps({ dirty: true });
  expect(seal()).toBeNull();
  wrapper.unmount();
});
