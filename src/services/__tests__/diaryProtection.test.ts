import { entropyToMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import { linkBackupSeries } from '../diaryProtection';
import { describe, expect, it } from 'vitest';
import { checkBackupCode, isProtectedDiary, prepareBackupSeries, protectDiary, protectNextBackup, unlockDiary } from '../diaryProtection';

const password = 'Личные записи 123 📝';
const diary = { entries: [{ note: 'Выбрался побегать после работы. '.repeat(5000) }], state: null };
const context = { purpose: 'cloud', owner: 'test-a', revision: 15 } as const;

describe('protected diary v1', () => {
  it('uses portable standalone files with a shared recovery code but distinct content keys', async () => {
    const backup = { purpose: 'backup' } as const;
    const { series, recoveryCode } = await prepareBackupSeries(password);
    for (const key of [series.writer.passwordWrap, series.writer.recoveryWrap]) {
      expect(key.extractable).toBe(false);
      expect(key.usages).toEqual(['encrypt']);
    }
    expect(JSON.stringify(series)).not.toContain(recoveryCode);
    await checkBackupCode(series, recoveryCode);
    await expect(checkBackupCode(series, 'wrong')).rejects.toThrow();
    const first = await protectNextBackup({ day: 1 }, series.writer);
    const second = await protectNextBackup({ day: 2 }, series.writer);
    expect(first.keys.recovery).not.toEqual(second.keys.recovery);
    const untouched = JSON.parse(JSON.stringify(second));
    first.content = second.content;
    await expect(unlockDiary(first, { recoveryCode }, backup)).rejects.toThrow();
    await expect(unlockDiary(untouched, { recoveryCode }, backup)).resolves.toEqual({ day: 2 });
    await expect(unlockDiary(untouched, { password }, backup)).resolves.toEqual({ day: 2 });
    const old = await protectDiary({ day: 0 }, password, backup);
    await expect(unlockDiary(old.file, { recoveryCode }, backup)).rejects.toThrow();
    await expect(unlockDiary(old.file, { recoveryCode: old.recoveryCode }, backup)).resolves.toEqual({ day: 0 });
  });
  it('creates independent keys and opens an interoperable copy using either secret', async () => {
    const { file, recoveryCode } = await protectDiary(diary, password, context);
    const next = await protectDiary(diary, password, context);
    expect(next.file.keys.salt).not.toEqual(file.keys.salt);
    expect(next.file.content).not.toEqual(file.content);
    expect(next.recoveryCode).not.toEqual(recoveryCode);
    const serialized = JSON.stringify(file);
    for (const secret of [password, recoveryCode, 'Выбрался', context.owner]) {
      expect(serialized).not.toContain(secret);
    }
    const restored = JSON.parse(serialized, (_, v) =>
      v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).reverse()) : v,
    );
    await expect(unlockDiary(restored, { password }, context)).resolves.toEqual(diary);
    await expect(unlockDiary(restored, { recoveryCode }, context)).resolves.toEqual(diary);
    await expect(unlockDiary(restored, { password: 'другой пароль аккаунта' }, context)).rejects.toThrow();
    await expect(unlockDiary(restored, { recoveryCode: next.recoveryCode }, context)).rejects.toThrow();
  });

  it('authenticates both key slots, purpose, revision and owner', async () => {
    const { file, recoveryCode } = await protectDiary({ text: 'пример' }, password, context);
    for (const changed of [{ ...context, revision: 16 }, { ...context, owner: 'test-b' }, { purpose: 'backup' }] as const) {
      await expect(unlockDiary(file, { recoveryCode }, changed)).rejects.toThrow();
    }
    const change = (s: string) => (s.startsWith('A') ? 'B' : 'A') + s.slice(1);
    for (const box of ['password', 'recovery', 'content'] as const) {
      for (const field of ['data', 'iv'] as const) {
        const bad = structuredClone(file);
        const value = box === 'content' ? bad.content : bad.keys[box];
        value[field] = change(value[field]);
        await expect(unlockDiary(bad, { recoveryCode }, context)).rejects.toThrow();
      }
    }
    const bad = structuredClone(file);
    bad.keys.salt = change(bad.keys.salt);
    await expect(unlockDiary(bad, { recoveryCode }, context)).rejects.toThrow();
    await expect(unlockDiary({ ...file, format: 'trajectory-encrypted-v2' }, { recoveryCode }, context)).rejects.toThrow();
  });

  it('rejects short passwords and malformed files without accepting an unprotected payload', async () => {
    await expect(protectDiary(diary, 'short', context)).rejects.toThrow();
    for (const value of [null, {}, { format: 'trajectory-encrypted-v1', keys: {} }, diary]) {
      expect(isProtectedDiary(value)).toBe(false);
      await expect(unlockDiary(value, { password }, context)).rejects.toThrow();
    }
  });
});

it('uses both verified cloud secrets for independent offline files without disclosing cloud data', async () => {
  const context = { purpose: 'cloud', owner: 'synthetic', revision: 1 } as const;
  const phrase = 'только для проверки копий';
  const { file, recoveryCode } = await protectDiary({ challenge: context.owner }, phrase, context);
  await expect(linkBackupSeries(file, 'another', phrase, recoveryCode)).rejects.toThrow();
  await expect(linkBackupSeries(file, context.owner, phrase, 'invalid')).rejects.toThrow();
  await expect(linkBackupSeries(file, context.owner, 'invalid', recoveryCode)).rejects.toThrow();
  const { writer } = await linkBackupSeries(file, context.owner, phrase, recoveryCode);
  expect(writer.passwordWrap.usages).toEqual(['encrypt']);
  expect(writer.recoveryWrap.usages).toEqual(['encrypt']);
  const files = await Promise.all([1, 2].map((day) => protectNextBackup({ day }, writer)));
  expect(files[0].keys.password.data).not.toEqual(files[1].keys.password.data);
  for (const [i, input] of files.entries()) {
    for (const secret of [{ password: phrase }, { recoveryCode }]) {
      await expect(unlockDiary(input, secret, { purpose: 'backup' })).resolves.toEqual({ day: i + 1 });
      await expect(unlockDiary(input, secret, context)).rejects.toThrow();
    }
  }
});

it('accepts 24 ordered words and existing Base64 recovery cards without changing v1 keys', async () => {
  const identity = { purpose: 'cloud', owner: 'demo', revision: 1 } as const;
  const { file, recoveryCode } = await protectDiary({ challenge: 'demo' }, password, identity);
  expect(recoveryCode).toMatch(/^[a-zA-Z0-9+/]{43}$/);
  const legacy = recoveryCode + '=';
  const raw = Uint8Array.from(atob(legacy), (c) => c.charCodeAt(0));
  expect(raw).toHaveLength(32);
  const words = entropyToMnemonic(raw, wordlist).split(' ');
  const formatted = '  ' + words.join('  \n').toUpperCase() + '  ';
  for (const key of [legacy, formatted, recoveryCode.match(/.{1,6}/g)!.join(' \n')]) {
    const { writer } = await linkBackupSeries(file, 'demo', password, key);
    const copy = await protectNextBackup({ n: 1 }, writer);
    await expect(unlockDiary(copy, { recoveryCode }, { purpose: 'backup' })).resolves.toEqual({ n: 1 });
    await expect(unlockDiary(copy, { recoveryCode: legacy }, { purpose: 'backup' })).resolves.toEqual({ n: 1 });
  }
  for (const key of [
    recoveryCode.slice(-4),
    recoveryCode.slice(1),
    words.slice(1).join(' '),
    words.slice(0, 12).join(' '),
    'invalid ' + words.slice(1).join(' '),
    [...words].reverse().join(' '),
  ]) {
    await expect(unlockDiary(file, { recoveryCode: key }, identity)).rejects.toThrow();
  }
});
