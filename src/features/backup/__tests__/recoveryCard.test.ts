// @vitest-environment happy-dom
import { mount } from '@vue/test-utils';
import { expect, it, vi } from 'vitest';
import { downloadFile } from '@/features/export/browser';
import RecoveryCard from '../ui/RecoveryCard.vue';

vi.mock('@/features/export/browser', () => ({ downloadFile: vi.fn() }));
vi.mock('../recoveryPdf', () => ({ recoveryPdf: () => new Blob(['fake']) }));

it('requires a PDF request and matching case on every issue and resets on failure or retry', async () => {
  const wrapper = mount(RecoveryCard, { props: { code: 'testAb12', purpose: 'Защищённый облачный дневник', modelValue: '' } });
  const confirmed = () => wrapper.emitted('update:modelValue')?.at(-1)?.[0];
  const download = () => wrapper.get('button').trigger('click');
  expect(wrapper.find('input').exists()).toBe(false);
  vi.mocked(downloadFile).mockImplementationOnce(() => {
    throw new Error('test');
  });
  await download();
  expect(wrapper.text()).toContain('Не удалось скачать');
  expect(wrapper.find('input').exists()).toBe(false);
  await download();
  expect(wrapper.text()).not.toContain('testAb12');
  await wrapper.get('input').setValue('ab12');
  expect(wrapper.get('[role="alert"]').text()).toContain('Символы не совпадают');
  expect(confirmed()).toBeUndefined();
  await wrapper.get('input').setValue('Ab12');
  expect(confirmed()).toBe('testAb12');
  await download();
  expect(confirmed()).toBe('');
  expect(wrapper.get('input').element.value).toBe('');
  await wrapper.setProps({ code: 'newCode' });
  expect(wrapper.find('input').exists()).toBe(false);
  wrapper.unmount();
});
