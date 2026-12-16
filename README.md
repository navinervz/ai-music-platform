# Untitled AI Music (working name)

A Spotify-style streaming platform **only for music made with AI**. Anyone can create an artist profile, upload AI-made tracks and get streams. Play counts are real: they are counted on the server, and nobody can edit them by hand.

English first, with full Persian (RTL) support.

## Stack

- **Next.js 15** (App Router, server rendering for every public page: good for Google)
- **Supabase**: Postgres, auth (email sign-in links), storage
- **Tailwind CSS 4**

## What's in this first version

| Area | Done |
| --- | --- |
| Listening | Persistent player, queue, media keys, listening without an account |
| Discovery | Home (trending, new releases, by tool, by genre), `/made-with/[tool]`, `/genre/[slug]`, search |
| Charts | Weekly chart with a stable URL per week (`/charts?week=2026-12-14`), max 3 tracks per artist |
| Track page | Lyrics, story behind the song, **AI attribution matrix**, tool and version, genre, mood, BPM |
| Artists | Profile, origin story, follow, **"I want more"** demand button |
| Studio | Create artist, upload with attribution matrix, scheduled releases, own track stats |
| Library | Liked songs |
| i18n | `/en` and `/fa`, automatic RTL |

## How plays are counted (tamper-proof)

1. When playback starts, the player calls `start_play()`. The server records the start time and a hashed IP.
2. The player only adds **continuous** listening time (seeking does not count).
3. After 30 seconds (configurable), it calls `complete_play()`. The server **rejects** the play if:
   - the claimed time is longer than the real time since the start (`faster_than_real_time`)
   - it was too short (`too_short`)
   - the artist is playing their own track (`self_play`)
   - the same listener already played this track in the last 30 minutes (`duplicate`)
   - the same IP has already been counted 3 times for this track in that window (`ip_limit`)
4. Raw `play_events` are append-only. A completed play can never be changed.
5. Admin corrections go through `apply_stat_adjustment()` and are logged in `stat_adjustments`, with a required reason.

All thresholds live in the `app_settings` table, so they can be changed without a deploy. `min_play_seconds = -1` means only full plays count.

The logic is covered by `supabase/tests/plays.test.mjs` (runs on PGlite, no Supabase needed):

```bash
cd supabase/tests && npm i
node plays.test.mjs ../migrations/0001_init.sql                              # play counting
node rls.test.mjs ../migrations/0001_init.sql ../migrations/0002_grants.sql  # who can read/write what
```

## Setup

1. Create a project on [supabase.com](https://supabase.com) (or add Supabase from the Vercel Integrations page).
2. In Supabase, open **SQL Editor → New query**, paste all of `supabase/migrations/0001_init.sql` and press **Run**. Then do the same with `supabase/migrations/0002_grants.sql` (table access for the API; new Supabase projects need it). Together they create every table, function, security rule and the two storage buckets.
3. In **Authentication → URL Configuration**, set the Site URL to your Vercel address and add `https://YOUR-SITE.vercel.app/auth/callback` (and `http://localhost:3000/auth/callback` for local work) to Redirect URLs.
4. Environment variables. Either name style works:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
   - `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`). Server only.
   The Vercel ↔ Supabase integration sets these for you. Locally, copy `.env.example` to `.env.local`.
5. Run:
   ```bash
   npm install
   npm run dev
   ```
6. To make yourself an admin: `update profiles set is_admin = true where id = '<your user id>';`

To preview without Supabase, set `NEXT_PUBLIC_DEMO=1`: the app then shows a sample catalog.

## Deploy

Import the repo in Vercel and add the environment variables (or the Supabase integration). `NEXT_PUBLIC_*` values are baked in at build time, so **redeploy after changing them**.

## Next steps

- Playlists UI, comments, reports UI
- Admin panel as a separate app (not shipped in the public bundle)
- Genre passport and listening recap
- Mood journeys (start mood → end mood)
- Collaborator splits UI (`track_credits` is already in the schema)
- Audio fingerprinting at upload to catch re-uploaded human songs
