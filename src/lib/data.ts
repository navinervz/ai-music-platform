import 'server-only';
import { getServerSupabase } from './supabase/server';
import type { AiTool, Artist, Genre, Mood, PublicTrack } from './types';
import { demoArtists, demoEnabled, demoGenres, demoMoods, demoTools, demoTracks } from './demo';

export async function getVocab(): Promise<{ tools: AiTool[]; genres: Genre[]; moods: Mood[] }> {
  if (demoEnabled()) return { tools: demoTools, genres: demoGenres, moods: demoMoods };
  const sb = await getServerSupabase();
  if (!sb) return { tools: [], genres: [], moods: [] };
  const [tools, genres, moods] = await Promise.all([
    sb.from('ai_tools').select('slug,name,website').order('sort'),
    sb.from('genres').select('slug,name_en,name_fa').order('sort'),
    sb.from('moods').select('slug,name_en,name_fa').order('energy'),
  ]);
  return { tools: tools.data ?? [], genres: genres.data ?? [], moods: moods.data ?? [] };
}

export async function getNewReleases(limit = 24): Promise<PublicTrack[]> {
  if (demoEnabled()) return demoTracks.slice(0, limit);
  const sb = await getServerSupabase();
  if (!sb) return [];
  const { data } = await sb.from('public_tracks').select('*').order('release_at', { ascending: false }).limit(limit);
  return (data as PublicTrack[]) ?? [];
}

export async function getTrending(limit = 20): Promise<(PublicTrack & { recent_plays: number })[]> {
  if (demoEnabled()) return demoTracks.slice(0, limit).map((t) => ({ ...t, recent_plays: Math.round(t.plays / 6) }));
  const sb = await getServerSupabase();
  if (!sb) return [];
  const { data: ids } = await sb.rpc('trending_track_ids', { p_days: 7, p_limit: limit });
  if (!ids?.length) return [];
  const { data } = await sb
    .from('public_tracks')
    .select('*')
    .in('id', ids.map((r: { track_id: string }) => r.track_id));
  const byId = new Map((data as PublicTrack[] | null)?.map((t) => [t.id, t]) ?? []);
  return ids
    .map((r: { track_id: string; recent_plays: number }) => {
      const t = byId.get(r.track_id);
      return t ? { ...t, recent_plays: Number(r.recent_plays) } : null;
    })
    .filter(Boolean) as (PublicTrack & { recent_plays: number })[];
}

export async function getTracksBy(
  filter: { tool?: string; genre?: string; artistId?: string; mood?: string },
  limit = 50,
): Promise<PublicTrack[]> {
  if (demoEnabled())
    return demoTracks
      .filter((t) => (!filter.tool || t.tool_slug === filter.tool) && (!filter.genre || t.genre_slug === filter.genre) && (!filter.mood || t.mood_slug === filter.mood) && (!filter.artistId || t.artist_id === filter.artistId))
      .slice(0, limit);
  const sb = await getServerSupabase();
  if (!sb) return [];
  let q = sb.from('public_tracks').select('*');
  if (filter.tool) q = q.eq('tool_slug', filter.tool);
  if (filter.genre) q = q.eq('genre_slug', filter.genre);
  if (filter.mood) q = q.eq('mood_slug', filter.mood);
  if (filter.artistId) q = q.eq('artist_id', filter.artistId);
  const { data } = await q.order('plays', { ascending: false }).limit(limit);
  return (data as PublicTrack[]) ?? [];
}

export async function getToolCounts(): Promise<Record<string, number>> {
  if (demoEnabled()) return demoTracks.reduce<Record<string, number>>((m, t) => ({ ...m, [t.tool_slug]: (m[t.tool_slug] ?? 0) + 1 }), {});
  const sb = await getServerSupabase();
  if (!sb) return {};
  const { data } = await sb.from('public_tracks').select('tool_slug').limit(10000);
  const out: Record<string, number> = {};
  for (const r of (data as { tool_slug: string }[]) ?? []) out[r.tool_slug] = (out[r.tool_slug] ?? 0) + 1;
  return out;
}

export async function getTrack(artistSlug: string, trackSlug: string): Promise<PublicTrack | null> {
  if (demoEnabled()) return demoTracks.find((t) => t.artist_slug === artistSlug && t.slug === trackSlug) ?? null;
  const sb = await getServerSupabase();
  if (!sb) return null;
  const { data } = await sb
    .from('public_tracks')
    .select('*')
    .eq('artist_slug', artistSlug)
    .eq('slug', trackSlug)
    .maybeSingle();
  return (data as PublicTrack) ?? null;
}

export async function getArtist(slug: string): Promise<Artist | null> {
  if (demoEnabled()) return demoArtists.find((a) => a.slug === slug) ?? null;
  const sb = await getServerSupabase();
  if (!sb) return null;
  const { data } = await sb.from('artists').select('*').eq('slug', slug).maybeSingle();
  return (data as Artist) ?? null;
}

export async function getArtistSocial(artistId: string) {
  if (demoEnabled()) return { followers: 1284, demand: 312, isFollowing: false, wantsMore: false, userId: null as string | null };
  const sb = await getServerSupabase();
  if (!sb) return { followers: 0, demand: 0, isFollowing: false, wantsMore: false, userId: null as string | null };
  const { data: auth } = await sb.auth.getUser();
  const uid = auth.user?.id ?? null;
  const [f, d, mf, md] = await Promise.all([
    sb.from('follows').select('*', { count: 'exact', head: true }).eq('artist_id', artistId),
    sb.from('artist_demand').select('*', { count: 'exact', head: true }).eq('artist_id', artistId),
    uid ? sb.from('follows').select('artist_id').eq('artist_id', artistId).eq('user_id', uid).maybeSingle() : null,
    uid ? sb.from('artist_demand').select('artist_id').eq('artist_id', artistId).eq('user_id', uid).maybeSingle() : null,
  ]);
  return {
    followers: f.count ?? 0,
    demand: d.count ?? 0,
    isFollowing: Boolean(mf?.data),
    wantsMore: Boolean(md?.data),
    userId: uid,
  };
}

export async function getWeeklyChart(weekStart: string) {
  if (demoEnabled() && weekStart)
    return demoTracks.map((t, i) => ({ rank: i + 1, track_id: t.id, slug: t.slug, title: t.title, cover_url: null, duration_seconds: t.duration_seconds, artist_slug: t.artist_slug, artist_name: t.artist_name, tool_slug: t.tool_slug, week_plays: Math.round(t.plays / 7) }));
  const sb = await getServerSupabase();
  if (!sb) return [];
  const { data } = await sb.rpc('weekly_chart', { p_week_start: weekStart, p_limit: 50 });
  return (data ?? []) as {
    rank: number;
    track_id: string;
    slug: string;
    title: string;
    cover_url: string | null;
    duration_seconds: number;
    artist_slug: string;
    artist_name: string;
    tool_slug: string;
    week_plays: number;
  }[];
}

export async function searchTracks(q: string): Promise<PublicTrack[]> {
  if (demoEnabled()) return demoTracks.filter((t) => q && (t.title + ' ' + t.artist_name).toLowerCase().includes(q.toLowerCase()));
  const sb = await getServerSupabase();
  if (!sb || !q.trim()) return [];
  const term = q.trim().replace(/[%_,()]/g, ' ');
  const { data } = await sb
    .from('public_tracks')
    .select('*')
    .or(`title.ilike.%${term}%,artist_name.ilike.%${term}%,description.ilike.%${term}%`)
    .order('plays', { ascending: false })
    .limit(50);
  return (data as PublicTrack[]) ?? [];
}
