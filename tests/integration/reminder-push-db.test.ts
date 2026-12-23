import { readFileSync } from 'node:fs';
import { protectDiary, unlockDiary } from '@/services/diaryProtection';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const owner = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const other = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const device = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const allSchedules = Object.fromEntries(['decision', 'principle', 'week', 'month'].map((kind) => [kind, { enabled: true, time: '18:00' }]));
let db: PGlite;

async function seedSnapshot(payload: object) {
  await db.query(
    'insert into public.trajectory_snapshots(user_id, payload) values ($1,$2::jsonb) on conflict (user_id) do update set payload = excluded.payload',
    [owner, JSON.stringify(payload)],
  );
}

async function seedDevice(schedules: object = allSchedules) {
  await db.query(
    `insert into public.reminder_push_devices
       (id, user_id, endpoint, auth_key, public_key, time_zone, schedules, decision_day, principle_id)
     values ($1,$2,$3,$4,$5,'Asia/Yekaterinburg',$6::jsonb,7,'chosen')`,
    [device, owner, 'https://fcm.googleapis.com/fcm/send/synthetic-endpoint', 'a'.repeat(22), 'b'.repeat(87), JSON.stringify(schedules)],
  );
}

async function due(time: string) {
  return (
    await db.query<{ kind: string; period: string }>(
      'select kind, period::text from public.due_reminder_push($1::timestamptz) order by kind',
      [time],
    )
  ).rows;
}

describe('reminder dispatcher schedule and access on PostgreSQL', () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      create schema auth;
      create table auth.users(id uuid primary key, raw_app_meta_data jsonb);
      create table auth.sessions(id uuid primary key, user_id uuid references auth.users(id) on delete cascade);
      create function auth.jwt() returns jsonb language sql stable as $$
        select jsonb_build_object('session_id',current_setting('request.jwt.claim.sub',true))
      $$;
      create role anon;
      create role authenticated;
      create role service_role bypassrls;
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      grant usage on schema auth to authenticated;
      grant select, insert, update, delete on all tables in schema public to authenticated;
    `);
    await db.exec(readFileSync('supabase/migrations/20260722000000_create_trajectory_snapshots.sql', 'utf8'));
    await db.exec('create publication supabase_realtime;');
    await db.exec(readFileSync('supabase/migrations/20260820000000_add_snapshot_revision.sql', 'utf8'));
    await db.exec(readFileSync('supabase/migrations/20261210000000_reminder_push.sql', 'utf8'));
    await db.exec(readFileSync('supabase/migrations/20261216000000_protected_snapshot_boundary.sql', 'utf8'));
    await db.exec(readFileSync('supabase/migrations/20261223000000_require_protected_first_snapshot.sql', 'utf8'));
  }, 30_000);
  beforeEach(async () => {
    await db.exec('reset role; reset request.jwt.claim.sub; truncate auth.users cascade;');
    await db.query('insert into auth.users(id) values ($1), ($2)', [owner, other]);
    await db.exec('insert into auth.sessions select id,id from auth.users');
    await seedDevice();
  });
  afterAll(() => db.close());

  it('rejects plaintext and push before the first protected snapshot without changing legacy accounts', async () => {
    await db.exec('delete from public.reminder_push_devices');
    await db.query('update auth.users set raw_app_meta_data=$1::jsonb where id=$2', [
      JSON.stringify({ diary_protection_required: true }),
      owner,
    ]);
    await db.query('insert into public.trajectory_snapshots(user_id,payload) values ($1,$2)', [other, JSON.stringify({ version: 18 })]);
    await db.exec(`grant select,insert,update on public.trajectory_snapshots to authenticated;
      set role authenticated; set request.jwt.claim.sub = '${owner}'`);
    await expect(seedSnapshot({ version: 18 })).rejects.toThrow('Protected snapshot required');
    await expect(seedDevice()).rejects.toThrow('in-app reminders only');
    expect((await db.query('select user_id from public.trajectory_snapshots')).rows).toHaveLength(0);
    const { file } = await protectDiary({ version: 18 }, 'Пароль только для теста', { purpose: 'cloud', owner, revision: 1 });
    await seedSnapshot(file);
    expect((await db.query('select user_id from public.trajectory_snapshots')).rows).toEqual([{ user_id: owner }]);
  });

  it('requires a single current session and fences delayed conversion requests after cancellation', async () => {
    const begin = async () =>
      (await db.query<{ ticket: string }>("select public.diary_protection_ticket($1,'begin') as ticket", [owner])).rows[0].ticket;
    const consume = (ticket: string) => db.query("select public.diary_protection_ticket($1,'consume',$2)", [owner, ticket]);
    const extra = '55555555-5555-4555-8555-555555555555';
    await db.exec(`set role authenticated; set request.jwt.claim.sub = '${owner}'`);
    await expect(db.query('select * from public.diary_protection_intents')).rejects.toThrow();
    const first = await begin();
    await db.exec(`reset role; insert into auth.sessions values ('${extra}','${owner}'); set role authenticated`);
    await expect(consume(first)).rejects.toThrow('Other diary sessions');
    await expect(begin()).rejects.toThrow('Other diary sessions');
    await db.query("select public.diary_protection_ticket($1,'cancel',$2)", [owner, first]);
    await db.exec(`reset role; delete from auth.sessions where id='${extra}'; set role authenticated`);
    await expect(consume(first)).rejects.toThrow('expired');
    const next = await begin();
    await consume(next);
    await expect(consume(next)).rejects.toThrow('expired');
    await db.exec(`reset role; delete from auth.sessions where id='${owner}'; set role authenticated`);
    await expect(begin()).rejects.toThrow('Diary owner changed');
  });

  it('preserves the winning offline edit and verifies the committed conversion after a lost reply', async () => {
    const password = 'отдельный тестовый пароль';
    const original = { version: 16, dailyEntries: [{ date: '2026-10-12', importantFact: 'До правки' }] };
    await seedSnapshot(original);
    const changed = { ...original, dailyEntries: [{ ...original.dailyEntries[0], importantFact: 'Дополнение из другой вкладки' }] };
    const prepare = async (revision: number, value: unknown) =>
      protectDiary(value, password, { purpose: 'cloud', owner, revision: revision + 1 });
    const stale = await prepare(1, original);
    await db.query('update public.trajectory_snapshots set payload=$1, revision=2 where user_id=$2', [JSON.stringify(changed), owner]);
    await db.exec(`grant select,insert,update,delete on public.trajectory_snapshots to authenticated;
      set role authenticated; set request.jwt.claim.sub = '${owner}'`);
    const submit = (id: string, revision: number, data: unknown) =>
      db.query("select public.protect_diary_snapshot($1,$2,$3::jsonb,public.diary_protection_ticket($1,'begin')) as accepted", [
        id,
        revision,
        JSON.stringify(data),
      ]);
    await expect(submit(other, 1, stale.file)).rejects.toThrow('Diary owner changed');
    await expect(submit(owner, 1, stale.file)).rejects.toThrow('Cloud revision changed');
    expect((await db.query('select payload from public.trajectory_snapshots')).rows).toEqual([{ payload: changed }]);
    expect((await db.query('select id from public.reminder_push_devices')).rows).toHaveLength(1);
    const { file, recoveryCode } = await prepare(2, changed);
    await expect(submit(owner, 2, { ...file, keys: { ...file.keys, salt: '' } })).rejects.toThrow('Invalid protected snapshot');
    await submit(owner, 2, file);
    // The response was lost. A retry may not replace an already protected row.
    await expect(submit(owner, 2, file)).rejects.toThrow('Cloud revision changed');
    await expect(submit(owner, 3, file)).rejects.toThrow('Cloud revision changed');
    const [persisted] = (await db.query<{ revision: number; payload: unknown }>('select revision,payload from public.trajectory_snapshots'))
      .rows;
    expect(Number(persisted.revision)).toEqual(3);
    await expect(unlockDiary(persisted.payload, { recoveryCode }, { purpose: 'cloud', owner, revision: 3 })).resolves.toEqual(changed);
    const next = await prepare(3, changed);
    const rotate = (salt: string, value: unknown) =>
      db.query<{ revision: number }>(
        "select public.rotate_diary_snapshot($1,3,$2::jsonb,public.diary_protection_ticket($1,'begin'),$3) as revision",
        [owner, JSON.stringify(value), salt],
      );
    await expect(rotate('wrong', next.file)).rejects.toThrow('Cloud revision changed');
    await expect(rotate(file.keys.salt, file)).rejects.toThrow('New protected keys');
    expect(Number((await rotate(file.keys.salt, next.file)).rows[0].revision)).toBe(4);
    await expect(rotate(file.keys.salt, next.file)).rejects.toThrow('Cloud revision changed');
    await expect(unlockDiary(next.file, { recoveryCode }, { purpose: 'cloud', owner, revision: 4 })).rejects.toThrow();
    await expect(unlockDiary(next.file, { recoveryCode: next.recoveryCode }, { purpose: 'cloud', owner, revision: 4 })).resolves.toEqual(
      changed,
    );
    await expect(submit(owner, 0, stale.file)).rejects.toThrow('Cloud revision changed');
    await db.exec(`set request.jwt.claim.sub = '${other}'`);
    const first = await protectDiary({ version: 17 }, password, { purpose: 'cloud', owner: other, revision: 1 });
    expect((await submit(other, 0, first.file)).rows).toEqual([{ accepted: 1 }]);
  });

  it('withdraws pending deliveries atomically and prevents old clients restoring push or plaintext', async () => {
    const payload = { selfReminders: [{ id: 'chosen', category: 'principle', text: 'Тестовое напоминание' }] };
    await seedSnapshot(payload);
    const [queued] = await due('2026-01-31T13:00:00Z');
    expect(queued.kind).toBe('principle');
    const version = (await db.query<{ configuration_version: string }>('select configuration_version from public.reminder_push_devices'))
      .rows[0].configuration_version;
    const context = { purpose: 'cloud', owner, revision: 2 } as const;
    const { file, recoveryCode } = await protectDiary(payload, 'тестовый секрет 343', context);
    await db.query(
      `insert into public.reminder_push_devices(id,user_id,endpoint,auth_key,public_key,time_zone,schedules,decision_day,principle_id)
      select gen_random_uuid(), $1, endpoint || '-second',auth_key,public_key,time_zone,schedules,decision_day,principle_id from public.reminder_push_devices`,
      [other],
    );
    await db.exec(`grant select,insert,update,delete on public.trajectory_snapshots to authenticated;
      set role authenticated; set request.jwt.claim.sub = '${owner}'`);
    const protect = async () =>
      db.query('update public.trajectory_snapshots set payload=$1::jsonb, revision=2 where user_id=$2 and revision=1', [
        JSON.stringify(file),
        owner,
      ]);
    await db.exec('begin');
    await protect();
    await db.exec('rollback');
    expect((await db.query('select id from public.reminder_push_devices')).rows).toHaveLength(1);
    expect((await protect()).affectedRows).toBe(1);
    expect((await db.query('select id from public.reminder_push_devices')).rows).toHaveLength(0);
    await expect(seedDevice()).rejects.toThrow('in-app reminders only');
    await expect(seedSnapshot(payload)).rejects.toThrow('Protected snapshot required');
    await expect(
      db.query('update public.trajectory_snapshots set payload=$1::jsonb,revision=3', [JSON.stringify({ ...file, ...payload })]),
    ).rejects.toThrow('Invalid protected snapshot');
    expect((await db.exec('delete from public.trajectory_snapshots'))[0].affectedRows).toBe(0);
    const row = (await db.query<{ payload: unknown }>('select payload from public.trajectory_snapshots')).rows[0];
    expect(JSON.stringify(row)).not.toContain('Тестовое напоминание');
    expect(await unlockDiary(row.payload, { recoveryCode }, context)).toEqual(payload);
    await db.exec('reset role');
    expect(await due('2026-01-31T13:00:00Z')).toHaveLength(0);
    expect(
      (
        await db.query(
          `select * from public.claim_reminder_push($1,'principle',(now() at time zone 'Asia/Yekaterinburg')::date,
        (now() at time zone 'Asia/Yekaterinburg')::date,$2)`,
          [device, version],
        )
      ).rows,
    ).toHaveLength(0);
    expect((await db.query('select user_id from public.reminder_push_devices')).rows).toEqual([{ user_id: other }]);
    await db.query('delete from auth.users where id=$1', [owner]);
    expect((await db.query('select user_id from public.trajectory_snapshots')).rows).toHaveLength(0);
  });

  it('finds all four reminders from the saved snapshot in the device time zone', async () => {
    await seedSnapshot({
      weeklyReviews: [{ weekStart: '2026-01-19', nextLever: 'Private decision' }],
      dailyEntries: [
        { date: '2026-01-31', energy: 0 },
        { date: '2026-02-02', experimentCompleted: false },
      ],
      results: [{ date: '2026-01-30', title: 'Private result' }],
      selfReminders: [{ id: 'chosen', category: 'principle', text: 'Private principle', createdAt: '2026-01-05T05:30:00Z' }],
    });
    expect(await due('2026-01-31T12:59:59Z')).toEqual([]);
    expect(await due('2026-01-31T13:00:00Z')).toEqual([
      { kind: 'month', period: '2026-01-01' },
      { kind: 'principle', period: '2026-01-31' },
    ]);
    expect(await due('2026-02-01T13:04:59Z')).toEqual([
      { kind: 'decision', period: '2026-01-26' },
      { kind: 'principle', period: '2026-02-01' },
      { kind: 'week', period: '2026-01-26' },
    ]);
    expect(await due('2026-02-01T13:05:00Z')).toEqual([]);
  });

  it('skips empty, hidden, saved, archived and explicitly disabled sources', async () => {
    await seedSnapshot({
      weeklyReviews: [{ weekStart: '2026-01-19', nextLever: 'Пока без решения' }],
      dailyEntries: [{ date: '2026-01-26', note: 'Free note only' }],
      selfReminders: [{ id: 'chosen', category: 'principle', text: 'Private', archived: true }],
    });
    expect(await due('2026-02-01T13:00:00Z')).toEqual([]);
    await seedSnapshot({
      weeklyReviews: [{ weekStart: '2026-01-19', ifThenPlan: 'Plan' }],
      monthlyReviews: [{ monthStart: '2026-01-01' }],
      dailyEntries: [{ date: '2026-01-26', recordedFields: ['activities'] }],
    });
    await db.exec(`update public.reminder_push_devices set dismissed = '{"week":"2026-01-26"}',
      schedules = jsonb_set(schedules, '{decision,enabled}', 'false');`);
    expect(await due('2026-01-31T13:00:00Z')).toEqual([]);
    expect(await due('2026-02-01T13:00:00Z')).toEqual([]);
  });

  it('rechecks the claim and records one attempt, with credentials accessible only to the dispatcher', async () => {
    await seedSnapshot({ selfReminders: [{ id: 'chosen', category: 'principle', text: 'Private' }] });
    const claimSql = `select * from public.claim_reminder_push($1, 'principle', (now() at time zone 'Asia/Yekaterinburg')::date,
      (now() at time zone 'Asia/Yekaterinburg')::date, $2)`;
    const revision = async () =>
      (await db.query<{ configuration_version: string }>('select configuration_version from public.reminder_push_devices')).rows[0]
        .configuration_version;
    const stale = await revision();
    await db.exec('update public.reminder_push_devices set sound = true');
    expect((await db.query(claimSql, [device, stale])).rows).toHaveLength(0);
    const current = await revision();
    expect((await db.query(claimSql, [device, current])).rows).toHaveLength(1);
    expect((await db.query(claimSql, [device, current])).rows).toHaveLength(0);
    await db.exec(`set role authenticated; set request.jwt.claim.sub = '${other}';`);
    expect((await db.query('select id from public.reminder_push_devices')).rows).toHaveLength(0);
    await expect(db.query('select endpoint from public.reminder_push_devices')).rejects.toThrow('permission denied');
    await expect(db.query('select * from public.due_reminder_push()')).rejects.toThrow('permission denied');
    await db.exec(`set request.jwt.claim.sub = '${owner}';`);
    expect((await db.query('update public.reminder_push_devices set sound = false returning id')).rows).toHaveLength(1);
    await db.exec('reset role');
    await db.query('delete from auth.users where id = $1', [owner]);
    expect((await db.query('select id from public.reminder_push_devices')).rows).toHaveLength(0);
  });

  it('lets signed-in devices read the public key and reserves configuration changes for operators', async () => {
    const key = 'B' + 'a'.repeat(86);
    await db.query('insert into public.reminder_push_configuration (public_key) values ($1)', [key]);
    try {
      await db.exec('set role anon');
      await expect(db.query('select public_key from public.reminder_push_configuration')).rejects.toThrow('permission denied');
      await db.exec('set role authenticated');
      expect((await db.query('select public_key from public.reminder_push_configuration')).rows).toEqual([{ public_key: key }]);
      await expect(db.query('update public.reminder_push_configuration set public_key = $1', [key])).rejects.toThrow('permission denied');
    } finally {
      await db.exec('reset role; delete from public.reminder_push_configuration');
    }
  });
});
