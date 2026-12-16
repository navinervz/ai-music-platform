// Runs the migrations as Supabase would, then acts as the real API roles (anon / authenticated)
import { PGlite } from '@electric-sql/pglite';
import { citext } from '@electric-sql/pglite/contrib/citext';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync } from 'node:fs';

const db = new PGlite({ extensions: { citext, pgcrypto } });
await db.exec(`
  create schema extensions;
  create role anon; create role authenticated;
  create schema auth; grant usage on schema auth to anon, authenticated;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  grant execute on function auth.uid() to anon, authenticated;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name, '/') $$;
  revoke all on schema public from public;
`);
for (const f of process.argv.slice(2)) await db.exec(readFileSync(f, 'utf8'));
console.log('migrations OK:', process.argv.slice(2).map((f) => f.split('/').pop()).join(', '));

const me = '33333333-3333-3333-3333-333333333333', other = '44444444-4444-4444-4444-444444444444';
await db.exec(`insert into auth.users (id, email) values ('${me}', 'me@x.com'), ('${other}', 'other@x.com')`);
const as = async (role, uid, sql, params) => {
  await db.exec(`reset role; select set_config('test.uid', '${uid ?? ''}', false); set role ${role};`);
  try { const r = await db.query(sql, params); return { ok: true, rows: r.rows }; }
  catch (e) { return { ok: false, err: e.message }; }
  finally { await db.exec('reset role'); }
};
const show = (label, r) => console.log(label.padEnd(44), r.ok ? 'OK' : 'BLOCKED  ' + r.err.slice(0, 60));

show('signed in: create own artist', await as('authenticated', me, `insert into artists (owner_id, slug, name) values ($1, 'hades', 'Hades') returning id`, [me]));
show('signed in: create artist for someone else', await as('authenticated', me, `insert into artists (owner_id, slug, name) values ($1, 'fake', 'Fake')`, [other]));
const a = (await db.query(`select id from artists where slug = 'hades'`)).rows[0].id;
show('signed in: upload track to own artist', await as('authenticated', me,
  `insert into tracks (artist_id, slug, title, audio_path, duration_seconds, tool_slug, made_vocals, made_lyrics, made_instruments, made_production, made_composition, made_mastering)
   values ($1, 'first', 'First', 'x/a.mp3', 120, 'suno', 'ai','human','ai','ai','ai','ai')`, [a]));
show('other user: upload to my artist', await as('authenticated', other,
  `insert into tracks (artist_id, slug, title, audio_path, duration_seconds, tool_slug, made_vocals, made_lyrics, made_instruments, made_production, made_composition, made_mastering)
   values ($1, 'evil', 'Evil', 'x/b.mp3', 120, 'suno', 'ai','ai','ai','ai','ai','ai')`, [a]));
show('anon: read public_tracks', await as('anon', null, `select title, plays from public_tracks`));
show('anon: create artist', await as('anon', null, `insert into artists (owner_id, slug, name) values ($1, 'x', 'X')`, [me]));
show('other user: like my track', await as('authenticated', other, `insert into track_likes (user_id, track_id) select $1, id from tracks limit 1`, [other]));
show('signed in: write play_events directly', await as('authenticated', me, `insert into play_events (track_id) select id from tracks limit 1`));
show('signed in: edit track_counters', await as('authenticated', me, `update track_counters set plays = 999`));
show('anon: read app_secrets', await as('anon', null, `select * from app_secrets`));
show('signed in: make myself admin', await as('authenticated', me, `update profiles set is_admin = true where id = $1`, [me]));
show('anon: start_play', await as('anon', null, `select start_play((select id from tracks limit 1), 'anon-device-xyz')`));
show('anon: weekly_chart', await as('anon', null, `select * from weekly_chart(current_date, 5)`));
