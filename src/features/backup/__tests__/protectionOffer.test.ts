// @vitest-environment happy-dom

import { beforeEach, expect, it } from 'vitest';
import { claimProtectionOffer, clearProtectionOffer, deferProtectionOffer } from '@/features/backup/protectionOffer';

const day = 86400000;
beforeEach(() => {
  clearProtectionOffer('first');
  clearProtectionOffer('second');
});

it('limits offers per profile even when the previous offer was ignored', () => {
  expect(claimProtectionOffer('', false, 0)).toBe(false);
  expect(claimProtectionOffer('local', false, 0)).toBe(false);
  expect(claimProtectionOffer('first', false, 0)).toBe(true);
  expect(claimProtectionOffer('second', false, 0)).toBe(true);
  expect(claimProtectionOffer('first', false, day)).toBe(false);
  deferProtectionOffer('first', false, false, day);
  expect(claimProtectionOffer('first', false, 30 * day)).toBe(false);
  expect(claimProtectionOffer('first', false, 31 * day)).toBe(true);
  deferProtectionOffer('first', false, true, 31 * day);
  expect(claimProtectionOffer('first', false, 400 * day)).toBe(false);
  expect(claimProtectionOffer('second', false, 400 * day)).toBe(true);
});

it('offers a backup separately one week after opening an encrypted diary', () => {
  deferProtectionOffer('first', false, true, 0);
  expect(claimProtectionOffer('first', true, day)).toBe(false);
  expect(claimProtectionOffer('first', true, 7 * day)).toBe(false);
  expect(claimProtectionOffer('first', true, 8 * day)).toBe(true);
  deferProtectionOffer('first', true, true, 8 * day);
  expect(claimProtectionOffer('first', true, 400 * day)).toBe(false);
  clearProtectionOffer('first');
  expect(claimProtectionOffer('first', false, 400 * day)).toBe(true);
});
