-- =====================================================================
-- AI music streaming platform — initial schema
-- Principles:
--   * Every track declares which parts were AI-made (attribution matrix).
--   * Play counts are never written by clients. A play is a server-side
--     session (start_play) that is completed (complete_play) only after
--     enough real wall-clock time has passed. Raw events are append-only.
--   * Manual stat changes go through stat_adjustments (audited), never by
--     editing events or counters.
-- =====================================================================

-- On Supabase, extensions live in the "extensions" schema
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists citext with schema extensions;
set search_path = public, extensions;

-- Server-only secrets: RLS on and no policies, so clients can never read them.
create table app_secrets (key text primary key, value text not null);
alter table app_secrets enable row level security;
insert into app_secrets (key, value) values ('ip_salt', encode(gen_random_bytes(24), 'hex'));

-- ---------- enums ----------
create type maker as enum ('ai', 'human', 'none');
create type track_status as enum ('draft', 'pending_review', 'published', 'rejected', 'removed');
create type release_type as enum ('single', 'ep', 'album');
create type report_status as enum ('open', 'reviewing', 'resolved', 'dismissed');

-- ---------- settings (admin-editable, read by everyone) ----------
create table app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

insert into app_settings (key, value) values
  ('min_play_seconds', '30'),            -- seconds of real listening before a play counts; -1 = full track only
  ('dedupe_window_minutes', '30'),       -- same listener + same track counts once per window
  ('max_plays_per_ip_per_track_per_window', '3'),
  ('wall_clock_tolerance_seconds', '3'), -- claimed listening may not exceed real elapsed time + tolerance
  ('auto_publish', 'true'),              -- false = new tracks wait for review
  ('max_uploads_per_artist_per_day', '20'),
  ('chart_max_tracks_per_artist', '3');

create or replace function setting_int(p_key text, p_default int)
returns int language sql stable as $$
  select coalesce((select (value #>> '{}')::int from app_settings where key = p_key), p_default)
$$;

create or replace function setting_bool(p_key text, p_default boolean)
returns boolean language sql stable as $$
  select coalesce((select (value #>> '{}')::boolean from app_settings where key = p_key), p_default)
$$;

-- ---------- users ----------
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username citext unique check (username ~ '^[a-zA-Z0-9_\.]{3,30}$'),
  display_name text,
  avatar_url text,
  locale text not null default 'en' check (locale in ('en', 'fa')),
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- create a profile row for every new auth user
create or replace function handle_new_user()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
begin
  insert into profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

create or replace function is_admin()
returns boolean language sql stable security definer set search_path = public, extensions as $$
  select coalesce((select is_admin from profiles where id = auth.uid()), false)
$$;

-- ---------- catalog vocabularies ----------
create table ai_tools (
  slug text primary key,
  name text not null,
  website text,
  sort int not null default 100
);

insert into ai_tools (slug, name, website, sort) values
  ('suno', 'Suno', 'https://suno.com', 1),
  ('udio', 'Udio', 'https://www.udio.com', 2),
  ('elevenmusic', 'ElevenMusic', 'https://www.elevenmusic.io', 3),
  ('mureka', 'Mureka', 'https://www.mureka.ai', 4),
  ('musicgen', 'MusicGen', null, 5),
  ('stable-audio', 'Stable Audio', 'https://stableaudio.com', 6),
  ('riffusion', 'Riffusion', 'https://www.riffusion.com', 7),
  ('lyria', 'Lyria (Google)', null, 8),
  ('other', 'Other', null, 99);

create table genres (
  slug text primary key,
  name_en text not null,
  name_fa text not null,
  parent_slug text references genres(slug),
  sort int not null default 100
);

insert into genres (slug, name_en, name_fa, sort) values
  ('pop', 'Pop', 'پاپ', 1),
  ('hip-hop', 'Hip Hop', 'هیپ‌هاپ', 2),
  ('trap', 'Trap', 'ترپ', 3),
  ('electronic', 'Electronic', 'الکترونیک', 4),
  ('house', 'House', 'هاوس', 5),
  ('techno', 'Techno', 'تکنو', 6),
  ('rock', 'Rock', 'راک', 7),
  ('metal', 'Metal', 'متال', 8),
  ('rnb', 'R&B', 'آر اند بی', 9),
  ('jazz', 'Jazz', 'جز', 10),
  ('lofi', 'Lo-fi', 'لوفای', 11),
  ('ambient', 'Ambient', 'امبینت', 12),
  ('classical', 'Classical', 'کلاسیک', 13),
  ('cinematic', 'Cinematic', 'سینمایی', 14),
  ('folk', 'Folk', 'فولک', 15),
  ('country', 'Country', 'کانتری', 16),
  ('latin', 'Latin', 'لاتین', 17),
  ('afrobeats', 'Afrobeats', 'افروبیت', 18),
  ('persian', 'Persian', 'ایرانی', 19),
  ('world', 'World', 'جهانی', 20),
  ('experimental', 'Experimental', 'تجربی', 21);

create table moods (
  slug text primary key,
  name_en text not null,
  name_fa text not null,
  energy smallint not null check (energy between 1 and 5),   -- for mood journeys
  valence smallint not null check (valence between 1 and 5)
);

insert into moods (slug, name_en, name_fa, energy, valence) values
  ('chill', 'Chill', 'آرام', 2, 3),
  ('dreamy', 'Dreamy', 'رویایی', 2, 4),
  ('melancholic', 'Melancholic', 'غمگین', 2, 1),
  ('dark', 'Dark', 'تاریک', 3, 1),
  ('romantic', 'Romantic', 'عاشقانه', 2, 4),
  ('uplifting', 'Uplifting', 'امیدبخش', 4, 5),
  ('happy', 'Happy', 'شاد', 4, 5),
  ('energetic', 'Energetic', 'پرانرژی', 5, 4),
  ('aggressive', 'Aggressive', 'تهاجمی', 5, 2),
  ('epic', 'Epic', 'حماسی', 5, 3),
  ('focus', 'Focus', 'تمرکز', 2, 3),
  ('party', 'Party', 'مهمانی', 5, 5);

-- ---------- artists ----------
create table artists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  slug citext not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  name text not null check (char_length(name) between 1 and 80),
  bio text check (char_length(bio) <= 1000),
  origin_story text check (char_length(origin_story) <= 3000),  -- the persona's backstory
  avatar_url text,
  cover_url text,
  links jsonb not null default '{}'::jsonb,
  is_verified boolean not null default false,
  created_at timestamptz not null default now()
);
create index on artists (owner_id);

-- ---------- releases ----------
create table albums (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references artists(id) on delete cascade,
  slug citext not null,
  title text not null,
  type release_type not null default 'album',
  cover_url text,
  release_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (artist_id, slug)
);

create table tracks (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references artists(id) on delete cascade,
  album_id uuid references albums(id) on delete set null,
  track_number int,
  slug citext not null,
  title text not null check (char_length(title) between 1 and 120),
  description text check (char_length(description) <= 2000),
  story text check (char_length(story) <= 3000),           -- "the story behind the song"
  lyrics text check (char_length(lyrics) <= 10000),
  audio_path text not null,                                  -- path inside the private "audio" bucket
  cover_url text,
  duration_seconds int not null check (duration_seconds between 5 and 3600),
  genre_slug text references genres(slug),
  mood_slug text references moods(slug),
  bpm smallint check (bpm between 30 and 300),
  language text,                                              -- ISO 639-1, null = instrumental
  explicit boolean not null default false,
  -- which tool made it
  tool_slug text not null references ai_tools(slug),
  tool_version text,
  -- attribution matrix: who made each part
  made_vocals maker not null,
  made_lyrics maker not null,
  made_instruments maker not null,
  made_production maker not null,
  made_composition maker not null,
  made_mastering maker not null,
  status track_status not null default 'pending_review',
  release_at timestamptz not null default now(),             -- scheduled releases
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (artist_id, slug),
  -- this platform only accepts AI music: the music itself must be AI-made
  constraint ai_made check (
    made_instruments = 'ai' or made_composition = 'ai' or made_vocals = 'ai'
  )
);
create index on tracks (status, release_at desc);
create index on tracks (tool_slug);
create index on tracks (genre_slug);
create index on tracks (mood_slug);
create index tracks_search on tracks using gin (to_tsvector('simple', title || ' ' || coalesce(description, '')));

create table track_tags (
  track_id uuid references tracks(id) on delete cascade,
  tag text not null check (tag ~ '^[a-z0-9-]{2,30}$'),
  primary key (track_id, tag)
);

-- collaborators and revenue split (basis points, 10000 = 100%), ready for future payouts
create table track_credits (
  track_id uuid references tracks(id) on delete cascade,
  artist_id uuid references artists(id) on delete cascade,
  role text not null default 'primary',
  split_bps int not null default 0 check (split_bps between 0 and 10000),
  primary key (track_id, artist_id)
);

create or replace function check_split_total()
returns trigger language plpgsql as $$
begin
  if (select coalesce(sum(split_bps), 0) from track_credits where track_id = new.track_id) > 10000 then
    raise exception 'Total split for a track cannot exceed 100%%';
  end if;
  return new;
end $$;

create trigger track_credits_split
  after insert or update on track_credits
  for each row execute function check_split_total();

-- Non-admins cannot publish directly when auto_publish is off, and cannot touch moderation states.
create or replace function track_status_guard()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
begin
  new.updated_at := now();
  if is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := case when setting_bool('auto_publish', true) then 'published' else 'pending_review' end;
    if (select count(*) from tracks t where t.artist_id = new.artist_id and t.created_at > now() - interval '1 day')
       >= setting_int('max_uploads_per_artist_per_day', 20) then
      raise exception 'Daily upload limit reached';
    end if;
  else
    if new.status is distinct from old.status
       and (old.status in ('rejected', 'removed') or new.status not in ('draft', 'published', 'pending_review')) then
      raise exception 'Status change not allowed';
    end if;
    if new.status = 'published' and old.status <> 'published' and not setting_bool('auto_publish', true) then
      new.status := 'pending_review';
    end if;
  end if;
  return new;
end $$;

create trigger tracks_status_guard
  before insert or update on tracks
  for each row execute function track_status_guard();

-- ---------- social ----------
create table follows (
  user_id uuid references profiles(id) on delete cascade,
  artist_id uuid references artists(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, artist_id)
);

create table track_likes (
  user_id uuid references profiles(id) on delete cascade,
  track_id uuid references tracks(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, track_id)
);

-- "I want more from this artist" — a demand signal for creators
create table artist_demand (
  user_id uuid references profiles(id) on delete cascade,
  artist_id uuid references artists(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, artist_id)
);

create table playlists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  description text check (char_length(description) <= 1000),
  cover_url text,
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);

create table playlist_tracks (
  playlist_id uuid references playlists(id) on delete cascade,
  track_id uuid references tracks(id) on delete cascade,
  position int not null,
  added_at timestamptz not null default now(),
  primary key (playlist_id, track_id)
);

create table comments (
  id uuid primary key default gen_random_uuid(),
  track_id uuid not null references tracks(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index on comments (track_id, created_at desc);

create table reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references profiles(id) on delete set null,
  track_id uuid references tracks(id) on delete cascade,
  reason text not null check (reason in ('copyright', 'impersonation', 'not_ai', 'offensive', 'spam', 'other')),
  details text check (char_length(details) <= 2000),
  status report_status not null default 'open',
  created_at timestamptz not null default now()
);

-- =====================================================================
-- PLAYS — tamper-proof counting
-- =====================================================================

-- One row per playback attempt. Append-only: nobody can update or delete rows.
create table play_events (
  id uuid primary key default gen_random_uuid(),
  track_id uuid not null references tracks(id) on delete cascade,
  user_id uuid references profiles(id) on delete set null,
  anon_id text check (anon_id is null or char_length(anon_id) between 8 and 64),
  ip_hash text,
  country text,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  listened_seconds int,
  counted boolean not null default false,
  reject_reason text
);
create index on play_events (track_id, counted, completed_at);
create index on play_events (user_id, track_id, completed_at);
create index on play_events (anon_id, track_id, completed_at);
create index on play_events (ip_hash, track_id, completed_at);

-- Running totals, only ever changed inside complete_play / apply_stat_adjustment.
create table track_counters (
  track_id uuid primary key references tracks(id) on delete cascade,
  plays bigint not null default 0,
  updated_at timestamptz not null default now()
);

-- Audited manual corrections (e.g. removing a detected bot wave). Never edits raw events.
create table stat_adjustments (
  id uuid primary key default gen_random_uuid(),
  track_id uuid not null references tracks(id) on delete cascade,
  delta bigint not null,
  reason text not null check (char_length(reason) >= 5),
  admin_id uuid not null references profiles(id),
  created_at timestamptz not null default now()
);

create or replace function forbid_change()
returns trigger language plpgsql as $$
begin
  raise exception '% is append-only', tg_table_name;
end $$;

create trigger stat_adjustments_append_only
  before update or delete on stat_adjustments
  for each row execute function forbid_change();

-- play_events: allow only the one completion update performed by complete_play
create or replace function play_events_guard()
returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'play_events is append-only';
  end if;
  if old.completed_at is not null then
    raise exception 'A completed play cannot be changed';
  end if;
  if new.track_id <> old.track_id or new.user_id is distinct from old.user_id
     or new.anon_id is distinct from old.anon_id or new.started_at <> old.started_at
     or new.ip_hash is distinct from old.ip_hash then
    raise exception 'Play identity fields cannot be changed';
  end if;
  return new;
end $$;

create trigger play_events_guard
  before update or delete on play_events
  for each row execute function play_events_guard();

-- Hash the caller IP (from PostgREST request headers) with a server-side salt.
create or replace function request_ip_hash()
returns text language plpgsql stable set search_path = public, extensions as $$
declare
  headers json;
  ip text;
begin
  begin
    headers := current_setting('request.headers', true)::json;
  exception when others then
    return null;
  end;
  ip := split_part(coalesce(headers->>'cf-connecting-ip', headers->>'x-forwarded-for', headers->>'x-real-ip', ''), ',', 1);
  if ip = '' then return null; end if;
  return encode(digest(ip || coalesce((select value from app_secrets where key = 'ip_salt'), 'change-me'), 'sha256'), 'hex');
end $$;

create or replace function request_country()
returns text language plpgsql stable as $$
declare headers json;
begin
  begin
    headers := current_setting('request.headers', true)::json;
  exception when others then
    return null;
  end;
  return upper(nullif(coalesce(headers->>'cf-ipcountry', headers->>'x-vercel-ip-country', ''), ''));
end $$;

-- Step 1: the player calls this when playback starts. Returns a session id.
create or replace function start_play(p_track_id uuid, p_anon_id text default null)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare
  v_id uuid;
begin
  if auth.uid() is null and (p_anon_id is null or char_length(p_anon_id) < 8) then
    raise exception 'anon_id required for signed-out listeners';
  end if;
  if not exists (select 1 from tracks where id = p_track_id and status = 'published' and release_at <= now()) then
    raise exception 'Track not available';
  end if;
  insert into play_events (track_id, user_id, anon_id, ip_hash, country)
  values (p_track_id, auth.uid(), case when auth.uid() is null then p_anon_id end, request_ip_hash(), request_country())
  returning id into v_id;
  return v_id;
end $$;

-- Step 2: called once the listener has really listened long enough.
-- Returns true when the play was counted.
create or replace function complete_play(p_session_id uuid, p_listened_seconds int, p_anon_id text default null)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
declare
  ev play_events;
  v_duration int;
  v_owner uuid;
  v_min int := setting_int('min_play_seconds', 30);
  v_window interval := make_interval(mins => setting_int('dedupe_window_minutes', 30));
  v_tol int := setting_int('wall_clock_tolerance_seconds', 3);
  v_elapsed numeric;
  v_reason text := null;
begin
  select * into ev from play_events where id = p_session_id for update;
  if not found then raise exception 'Unknown play session'; end if;
  if ev.completed_at is not null then return false; end if;
  -- the session must belong to the caller
  if ev.user_id is distinct from auth.uid()
     or (ev.user_id is null and ev.anon_id is distinct from p_anon_id) then
    raise exception 'Not your play session';
  end if;

  select t.duration_seconds, a.owner_id into v_duration, v_owner
  from tracks t join artists a on a.id = t.artist_id where t.id = ev.track_id;

  v_elapsed := extract(epoch from (now() - ev.started_at));

  if v_min = -1 then v_min := v_duration - 2; end if;
  v_min := least(v_min, v_duration);   -- very short tracks: whole track

  if p_listened_seconds < v_min then
    v_reason := 'too_short';
  elsif p_listened_seconds > v_elapsed + v_tol then
    v_reason := 'faster_than_real_time';
  elsif auth.uid() is not null and (
        auth.uid() = v_owner
        or exists (select 1 from track_credits c join artists a2 on a2.id = c.artist_id
                   where c.track_id = ev.track_id and a2.owner_id = auth.uid())) then
    v_reason := 'self_play';
  elsif exists (
        select 1 from play_events p
        where p.track_id = ev.track_id and p.counted and p.completed_at > now() - v_window
          and ((ev.user_id is not null and p.user_id = ev.user_id)
               or (ev.anon_id is not null and p.anon_id = ev.anon_id))) then
    v_reason := 'duplicate';
  elsif ev.ip_hash is not null and (
        select count(*) from play_events p
        where p.track_id = ev.track_id and p.counted and p.ip_hash = ev.ip_hash
          and p.completed_at > now() - v_window) >= setting_int('max_plays_per_ip_per_track_per_window', 3) then
    v_reason := 'ip_limit';
  end if;

  update play_events
     set completed_at = now(),
         listened_seconds = p_listened_seconds,
         counted = (v_reason is null),
         reject_reason = v_reason
   where id = ev.id;

  if v_reason is null then
    insert into track_counters (track_id, plays) values (ev.track_id, 1)
    on conflict (track_id) do update set plays = track_counters.plays + 1, updated_at = now();
  end if;

  return v_reason is null;
end $$;

create or replace function apply_stat_adjustment(p_track_id uuid, p_delta bigint, p_reason text)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  insert into stat_adjustments (track_id, delta, reason, admin_id)
  values (p_track_id, p_delta, p_reason, auth.uid());
  insert into track_counters (track_id, plays) values (p_track_id, greatest(p_delta, 0))
  on conflict (track_id) do update set plays = greatest(track_counters.plays + p_delta, 0), updated_at = now();
end $$;

-- =====================================================================
-- Read models
-- =====================================================================

create or replace view public_tracks with (security_invoker = true) as
select
  t.id, t.slug, t.title, t.description, t.story, t.lyrics, t.cover_url, t.duration_seconds,
  t.genre_slug, t.mood_slug, t.bpm, t.language, t.explicit,
  t.tool_slug, t.tool_version,
  t.made_vocals, t.made_lyrics, t.made_instruments, t.made_production, t.made_composition, t.made_mastering,
  t.release_at, t.album_id,
  a.id as artist_id, a.slug as artist_slug, a.name as artist_name, a.avatar_url as artist_avatar_url,
  a.is_verified as artist_verified,
  coalesce(c.plays, 0) as plays,
  (select count(*) from track_likes l where l.track_id = t.id) as likes
from tracks t
join artists a on a.id = t.artist_id
left join track_counters c on c.track_id = t.id
where t.status = 'published' and t.release_at <= now();

-- Plays counted per track in the last 7 days (trending). Security definer because
-- play_events is not readable by clients; only aggregated numbers leave the function.
create or replace function trending_track_ids(p_days int default 7, p_limit int default 50)
returns table (track_id uuid, recent_plays bigint)
language sql stable security definer set search_path = public, extensions as $$
  select e.track_id, count(*) as recent_plays
  from play_events e
  join tracks t on t.id = e.track_id and t.status = 'published' and t.release_at <= now()
  where e.counted and e.completed_at > now() - make_interval(days => p_days)
  group by e.track_id
  order by recent_plays desc
  limit p_limit
$$;

-- Weekly chart: ISO week, plays counted that week, at most N tracks per artist.
create or replace function weekly_chart(p_week_start date, p_limit int default 50)
returns table (
  rank bigint, track_id uuid, slug citext, title text, cover_url text, duration_seconds int,
  artist_slug citext, artist_name text, tool_slug text, week_plays bigint
) language sql stable security definer set search_path = public, extensions as $$
  with week_plays as (
    select e.track_id, count(*) as plays
    from play_events e
    where e.counted
      and e.completed_at >= p_week_start
      and e.completed_at < p_week_start + 7
    group by e.track_id
  ), ranked as (
    select pt.id as track_id, pt.slug, pt.title, pt.cover_url, pt.duration_seconds,
           pt.artist_slug, pt.artist_name, pt.tool_slug, w.plays as week_plays,
           row_number() over (partition by pt.artist_id order by w.plays desc) as artist_rank
    from week_plays w join public_tracks pt on pt.id = w.track_id
  )
  select row_number() over (order by week_plays desc, title) as rank,
         track_id, slug, title, cover_url, duration_seconds, artist_slug, artist_name, tool_slug, week_plays
  from ranked
  where artist_rank <= setting_int('chart_max_tracks_per_artist', 3)
  order by week_plays desc, title
  limit p_limit
$$;

-- Artist dashboard: plays by country for the caller's own track
create or replace function my_track_geo(p_track_id uuid)
returns table (country text, plays bigint)
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(e.country, '??'), count(*)
  from play_events e
  join tracks t on t.id = e.track_id
  join artists a on a.id = t.artist_id
  where e.track_id = p_track_id and e.counted and (a.owner_id = auth.uid() or is_admin())
  group by 1 order by 2 desc
$$;

-- =====================================================================
-- Row level security
-- =====================================================================

alter table app_settings enable row level security;
alter table profiles enable row level security;
alter table ai_tools enable row level security;
alter table genres enable row level security;
alter table moods enable row level security;
alter table artists enable row level security;
alter table albums enable row level security;
alter table tracks enable row level security;
alter table track_tags enable row level security;
alter table track_credits enable row level security;
alter table follows enable row level security;
alter table track_likes enable row level security;
alter table artist_demand enable row level security;
alter table playlists enable row level security;
alter table playlist_tracks enable row level security;
alter table comments enable row level security;
alter table reports enable row level security;
alter table play_events enable row level security;
alter table track_counters enable row level security;
alter table stat_adjustments enable row level security;

-- public vocabularies + settings
create policy "read settings" on app_settings for select using (true);
create policy "admin settings" on app_settings for update using (is_admin());
create policy "read tools" on ai_tools for select using (true);
create policy "read genres" on genres for select using (true);
create policy "read moods" on moods for select using (true);

-- profiles
create policy "read profiles" on profiles for select using (true);
create policy "update own profile" on profiles for update using (id = auth.uid())
  with check (id = auth.uid() and is_admin = (select p.is_admin from profiles p where p.id = auth.uid()));

-- artists
create policy "read artists" on artists for select using (true);
create policy "create own artist" on artists for insert with check (owner_id = auth.uid() and is_verified = false);
create policy "update own artist" on artists for update using (owner_id = auth.uid() or is_admin())
  with check (owner_id = auth.uid() or is_admin());
create policy "delete own artist" on artists for delete using (owner_id = auth.uid() or is_admin());

-- albums
create policy "read albums" on albums for select using (true);
create policy "write own albums" on albums for all
  using (exists (select 1 from artists a where a.id = artist_id and a.owner_id = auth.uid()) or is_admin())
  with check (exists (select 1 from artists a where a.id = artist_id and a.owner_id = auth.uid()) or is_admin());

-- tracks: public sees published+released, owners see their own
create policy "read tracks" on tracks for select using (
  (status = 'published' and release_at <= now())
  or exists (select 1 from artists a where a.id = artist_id and a.owner_id = auth.uid())
  or is_admin());
create policy "insert own tracks" on tracks for insert with check (
  exists (select 1 from artists a where a.id = artist_id and a.owner_id = auth.uid()));
create policy "update own tracks" on tracks for update using (
  exists (select 1 from artists a where a.id = artist_id and a.owner_id = auth.uid()) or is_admin());
create policy "delete own tracks" on tracks for delete using (
  exists (select 1 from artists a where a.id = artist_id and a.owner_id = auth.uid()) or is_admin());

create policy "read tags" on track_tags for select using (true);
create policy "write own tags" on track_tags for all using (
  exists (select 1 from tracks t join artists a on a.id = t.artist_id where t.id = track_id and a.owner_id = auth.uid()))
  with check (
  exists (select 1 from tracks t join artists a on a.id = t.artist_id where t.id = track_id and a.owner_id = auth.uid()));

create policy "read credits" on track_credits for select using (true);
create policy "write own credits" on track_credits for all using (
  exists (select 1 from tracks t join artists a on a.id = t.artist_id where t.id = track_id and a.owner_id = auth.uid()))
  with check (
  exists (select 1 from tracks t join artists a on a.id = t.artist_id where t.id = track_id and a.owner_id = auth.uid()));

-- social: each user manages their own rows
create policy "read follows" on follows for select using (true);
create policy "own follows" on follows for insert with check (user_id = auth.uid());
create policy "own unfollow" on follows for delete using (user_id = auth.uid());

create policy "read likes" on track_likes for select using (true);
create policy "own likes" on track_likes for insert with check (user_id = auth.uid());
create policy "own unlike" on track_likes for delete using (user_id = auth.uid());

create policy "read demand" on artist_demand for select using (true);
create policy "own demand" on artist_demand for insert with check (user_id = auth.uid());
create policy "own undemand" on artist_demand for delete using (user_id = auth.uid());

create policy "read playlists" on playlists for select using (is_public or owner_id = auth.uid());
create policy "own playlists" on playlists for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "read playlist tracks" on playlist_tracks for select using (
  exists (select 1 from playlists p where p.id = playlist_id and (p.is_public or p.owner_id = auth.uid())));
create policy "own playlist tracks" on playlist_tracks for all using (
  exists (select 1 from playlists p where p.id = playlist_id and p.owner_id = auth.uid()))
  with check (exists (select 1 from playlists p where p.id = playlist_id and p.owner_id = auth.uid()));

create policy "read comments" on comments for select using (not is_hidden or user_id = auth.uid() or is_admin());
create policy "own comments" on comments for insert with check (user_id = auth.uid() and is_hidden = false);
create policy "delete own comments" on comments for delete using (user_id = auth.uid() or is_admin());
create policy "moderate comments" on comments for update using (is_admin());

create policy "file report" on reports for insert with check (reporter_id = auth.uid());
create policy "admin reports" on reports for select using (is_admin());
create policy "admin update reports" on reports for update using (is_admin());

-- plays: no direct client access at all (only via the security-definer functions)
create policy "admin read plays" on play_events for select using (is_admin());
create policy "read counters" on track_counters for select using (true);
create policy "admin read adjustments" on stat_adjustments for select using (is_admin());

-- functions callable from the client
grant execute on function start_play(uuid, text) to anon, authenticated;
grant execute on function complete_play(uuid, int, text) to anon, authenticated;
grant execute on function trending_track_ids(int, int) to anon, authenticated;
grant execute on function weekly_chart(date, int) to anon, authenticated;
grant execute on function my_track_geo(uuid) to authenticated;
grant execute on function apply_stat_adjustment(uuid, bigint, text) to authenticated;

-- =====================================================================
-- Storage
-- =====================================================================
insert into storage.buckets (id, name, public) values ('audio', 'audio', false) on conflict do nothing;
insert into storage.buckets (id, name, public) values ('images', 'images', true) on conflict do nothing;

-- files live under <user id>/...
create policy "upload own audio" on storage.objects for insert to authenticated
  with check (bucket_id = 'audio' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "read own audio" on storage.objects for select to authenticated
  using (bucket_id = 'audio' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own audio" on storage.objects for delete to authenticated
  using (bucket_id = 'audio' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "upload own images" on storage.objects for insert to authenticated
  with check (bucket_id = 'images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "read images" on storage.objects for select using (bucket_id = 'images');
create policy "delete own images" on storage.objects for delete to authenticated
  using (bucket_id = 'images' and (storage.foldername(name))[1] = auth.uid()::text);

-- Tell the Supabase API to pick up the new tables right away
notify pgrst, 'reload schema';
