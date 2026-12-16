import { PGlite } from '@electric-sql/pglite';
import { citext } from '@electric-sql/pglite/contrib/citext';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync } from 'node:fs';

const db = new PGlite({ extensions: { citext, pgcrypto } });

// Minimal stand-ins for what Supabase provides
await db.exec(`
  create schema extensions;
  create role anon; create role authenticated;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name, '/') $$;
`);

await db.exec(readFileSync(process.argv[2], 'utf8'));
console.log('migration OK');

const owner = '11111111-1111-1111-1111-111111111111';
const fan = '22222222-2222-2222-2222-222222222222';
const asUser = (id) => db.exec(`select set_config('test.uid', '${id ?? ''}', false)`);

await db.exec(`insert into auth.users (id, email) values ('${owner}', 'owner@x.com'), ('${fan}', 'fan@x.com');`);
const prof = await db.query(`select id, display_name from profiles order by display_name`);
console.log('profiles created by trigger:', prof.rows.map((r) => r.display_name).join(', '));

await db.exec(`
  insert into artists (id, owner_id, slug, name) values ('aaaaaaaa-0000-0000-0000-000000000001', '${owner}', 'neon-ghost', 'Neon Ghost');
  insert into tracks (id, artist_id, slug, title, audio_path, duration_seconds, tool_slug, genre_slug,
    made_vocals, made_lyrics, made_instruments, made_production, made_composition, made_mastering)
  values ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'first-light', 'First Light',
    '${owner}/a.mp3', 180, 'suno', 'trap', 'ai', 'human', 'ai', 'ai', 'ai', 'ai');
`);
const st = await db.query(`select status from tracks`);
console.log('status after insert (auto_publish):', st.rows[0].status);

// A fully human track must be refused
try {
  await db.exec(`insert into tracks (artist_id, slug, title, audio_path, duration_seconds, tool_slug,
    made_vocals, made_lyrics, made_instruments, made_production, made_composition, made_mastering)
    values ('aaaaaaaa-0000-0000-0000-000000000001', 'human', 'Human', 'x', 100, 'other',
    'human','human','human','human','human','human')`);
  console.log('FAIL: human track accepted');
} catch (e) { console.log('human-only track rejected:', e.message.slice(0, 60)); }

const T = 'bbbbbbbb-0000-0000-0000-000000000001';
const play = async (uid, anon, listened, ageSeconds) => {
  await asUser(uid);
  const s = await db.query(`select start_play($1, $2) as id`, [T, anon]);
  const id = s.rows[0].id;
  // simulate wall-clock time passing (test-only: superuser backdates the start)
  await db.exec(`alter table play_events disable trigger play_events_guard;
    update play_events set started_at = now() - interval '${ageSeconds} seconds' where id = '${id}';
    alter table play_events enable trigger play_events_guard;`);
  await asUser(uid);
  const r = await db.query(`select complete_play($1, $2, $3) as ok`, [id, listened, anon]);
  const ev = await db.query(`select reject_reason from play_events where id = $1`, [id]);
  return `${r.rows[0].ok ? 'COUNTED' : 'rejected'} ${ev.rows[0].reject_reason ?? ''}`;
};

console.log('fan listens 40s, real 41s      ->', await play(fan, null, 40, 41));
console.log('fan again within window        ->', await play(fan, null, 40, 41));
console.log('anon claims 60s after 5s       ->', await play(null, 'anon-device-1', 60, 5));
console.log('anon listens 10s only          ->', await play(null, 'anon-device-1', 10, 11));
console.log('anon listens 35s properly      ->', await play(null, 'anon-device-1', 35, 36));
console.log('owner plays own track          ->', await play(owner, null, 40, 41));

const c = await db.query(`select plays from track_counters where track_id = $1`, [T]);
console.log('counter plays =', c.rows[0].plays, '(expected 2)');

// counters / events cannot be edited by hand
await asUser(fan);
try { await db.exec(`delete from play_events`); console.log('FAIL: delete allowed'); }
catch (e) { console.log('delete play_events blocked:', e.message.slice(0, 40)); }
try {
  const s = await db.query(`select id from play_events where completed_at is not null limit 1`);
  await db.exec(`update play_events set counted = true where id = '${s.rows[0].id}'`);
  console.log('FAIL: update completed play allowed');
} catch (e) { console.log('edit completed play blocked:', e.message.slice(0, 40)); }

// session hijack: another user cannot complete fan's session
await asUser(fan);
const s2 = await db.query(`select start_play($1, null) as id`, [T]);
await asUser(owner);
try { await db.query(`select complete_play($1, 40, null)`, [s2.rows[0].id]); console.log('FAIL: hijack'); }
catch (e) { console.log('session hijack blocked:', e.message); }

// admin adjustment is audited
await db.exec(`update profiles set is_admin = true where id = '${owner}'`);
await asUser(owner);
await db.exec(`select apply_stat_adjustment('${T}', -1, 'bot wave removed')`);
const adj = await db.query(`select (select plays from track_counters) as plays, (select count(*) from stat_adjustments) as n`);
console.log('after audited -1 adjustment: plays =', adj.rows[0].plays, 'audit rows =', adj.rows[0].n);

const tr = await db.query(`select * from trending_track_ids(7, 10)`);
console.log('trending:', JSON.stringify(tr.rows));
const ch = await db.query(`select rank, title, week_plays from weekly_chart(date_trunc('week', now())::date, 10)`);
console.log('weekly chart:', JSON.stringify(ch.rows));
const pt = await db.query(`select title, artist_name, plays, likes from public_tracks`);
console.log('public_tracks:', JSON.stringify(pt.rows));
