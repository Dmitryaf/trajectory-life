import { readFileSync } from 'node:fs';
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
      create table auth.users(id uuid primary key);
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
    await db.exec(readFileSync('supabase/migrations/20261210000000_reminder_push.sql', 'utf8'));
  }, 30_000);
  beforeEach(async () => {
    await db.exec('reset role; truncate auth.users cascade;');
    await db.query('insert into auth.users(id) values ($1), ($2)', [owner, other]);
    await seedDevice();
  });
  afterAll(() => db.close());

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
