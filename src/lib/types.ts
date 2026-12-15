export type Maker = 'ai' | 'human' | 'none';

export interface PublicTrack {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  story: string | null;
  lyrics: string | null;
  cover_url: string | null;
  duration_seconds: number;
  genre_slug: string | null;
  mood_slug: string | null;
  bpm: number | null;
  language: string | null;
  explicit: boolean;
  tool_slug: string;
  tool_version: string | null;
  made_vocals: Maker;
  made_lyrics: Maker;
  made_instruments: Maker;
  made_production: Maker;
  made_composition: Maker;
  made_mastering: Maker;
  release_at: string;
  album_id: string | null;
  artist_id: string;
  artist_slug: string;
  artist_name: string;
  artist_avatar_url: string | null;
  artist_verified: boolean;
  plays: number;
  likes: number;
}

/** What the player needs to play something. */
export interface PlayableTrack {
  id: string;
  title: string;
  slug: string;
  artist_name: string;
  artist_slug: string;
  cover_url: string | null;
  duration_seconds: number;
}

export interface AiTool {
  slug: string;
  name: string;
  website: string | null;
}

export interface Genre {
  slug: string;
  name_en: string;
  name_fa: string;
}

export interface Mood {
  slug: string;
  name_en: string;
  name_fa: string;
}

export interface Artist {
  id: string;
  owner_id: string;
  slug: string;
  name: string;
  bio: string | null;
  origin_story: string | null;
  avatar_url: string | null;
  cover_url: string | null;
  is_verified: boolean;
}
