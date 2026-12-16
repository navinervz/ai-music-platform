-- =====================================================================
-- Table privileges for the Supabase API roles.
-- New Supabase projects no longer grant these automatically, which shows up
-- as "permission denied for table ...". Row level security (0001) still
-- decides WHICH rows each user can read or change; these grants only open
-- the door to the table. Safe to run more than once.
-- =====================================================================

grant usage on schema public to anon, authenticated;

-- Readable by everyone (rows still filtered by RLS)
grant select on
  app_settings, ai_tools, genres, moods,
  profiles, artists, albums, tracks, track_tags, track_credits,
  follows, track_likes, artist_demand, playlists, playlist_tracks, comments,
  track_counters, public_tracks
to anon, authenticated;

-- Admin-only reads (RLS lets only admins see rows)
grant select on reports, play_events, stat_adjustments to authenticated;

-- What signed-in users may write (RLS limits it to their own rows)
grant update on profiles, app_settings to authenticated;
grant insert, update, delete on
  artists, albums, tracks, track_tags, track_credits,
  follows, track_likes, artist_demand, playlists, playlist_tracks, comments
to authenticated;
grant insert, update on reports to authenticated;

-- Never granted to clients: app_secrets, and any write on play_events,
-- track_counters or stat_adjustments. Plays only change through
-- start_play / complete_play / apply_stat_adjustment.

-- Helpers that RLS policies call while running as the user
grant execute on function is_admin() to anon, authenticated;
grant execute on function setting_int(text, int) to anon, authenticated;
grant execute on function setting_bool(text, boolean) to anon, authenticated;

-- Functions the app calls (repeated here so this file is complete on its own)
grant execute on function start_play(uuid, text) to anon, authenticated;
grant execute on function complete_play(uuid, int, text) to anon, authenticated;
grant execute on function trending_track_ids(int, int) to anon, authenticated;
grant execute on function weekly_chart(date, int) to anon, authenticated;
grant execute on function my_track_geo(uuid) to authenticated;
grant execute on function apply_stat_adjustment(uuid, bigint, text) to authenticated;

notify pgrst, 'reload schema';
