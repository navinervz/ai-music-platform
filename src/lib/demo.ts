/**
 * Sample catalog for previewing the UI without a Supabase project.
 * Enabled with NEXT_PUBLIC_DEMO=1 (only when Supabase is not configured).
 */
import type { AiTool, Artist, Genre, Maker, Mood, PublicTrack } from './types';
import { SUPABASE_PUBLIC_KEY, SUPABASE_URL } from './supabase/env';

export const demoEnabled = () =>
  process.env.NEXT_PUBLIC_DEMO === '1' &&
  !(SUPABASE_URL && SUPABASE_PUBLIC_KEY);

export const demoTools: AiTool[] = [
  { slug: 'suno', name: 'Suno', website: null },
  { slug: 'udio', name: 'Udio', website: null },
  { slug: 'elevenmusic', name: 'ElevenMusic', website: null },
  { slug: 'mureka', name: 'Mureka', website: null },
  { slug: 'musicgen', name: 'MusicGen', website: null },
  { slug: 'stable-audio', name: 'Stable Audio', website: null },
  { slug: 'other', name: 'Other', website: null },
];

export const demoGenres: Genre[] = [
  ['pop', 'Pop', 'پاپ'],
  ['hip-hop', 'Hip Hop', 'هیپ‌هاپ'],
  ['trap', 'Trap', 'ترپ'],
  ['electronic', 'Electronic', 'الکترونیک'],
  ['lofi', 'Lo-fi', 'لوفای'],
  ['ambient', 'Ambient', 'امبینت'],
  ['rock', 'Rock', 'راک'],
  ['rnb', 'R&B', 'آر اند بی'],
  ['cinematic', 'Cinematic', 'سینمایی'],
  ['persian', 'Persian', 'ایرانی'],
  ['jazz', 'Jazz', 'جز'],
  ['afrobeats', 'Afrobeats', 'افروبیت'],
].map(([slug, name_en, name_fa]) => ({ slug, name_en, name_fa }));

export const demoMoods: Mood[] = [
  ['chill', 'Chill', 'آرام'],
  ['dark', 'Dark', 'تاریک'],
  ['energetic', 'Energetic', 'پرانرژی'],
  ['melancholic', 'Melancholic', 'غمگین'],
  ['dreamy', 'Dreamy', 'رویایی'],
].map(([slug, name_en, name_fa]) => ({ slug, name_en, name_fa }));

export const demoArtists: Artist[] = [
  {
    id: 'a1',
    owner_id: 'u1',
    slug: 'neon-ghost',
    name: 'Neon Ghost',
    bio: 'A synthetic trap producer who only works after midnight. Every beat starts from a single field recording of the city.',
    origin_story:
      'Neon Ghost was born from 400 prompts about empty parking garages. The voice was never human; the stories are.',
    avatar_url: null,
    cover_url: null,
    is_verified: true,
  },
  { id: 'a2', owner_id: 'u2', slug: 'velvet-static', name: 'Velvet Static', bio: null, origin_story: null, avatar_url: null, cover_url: null, is_verified: false },
  { id: 'a3', owner_id: 'u3', slug: 'shab-e-sard', name: 'Shab-e Sard', bio: null, origin_story: null, avatar_url: null, cover_url: null, is_verified: false },
  { id: 'a4', owner_id: 'u4', slug: 'paper-moons', name: 'Paper Moons', bio: null, origin_story: null, avatar_url: null, cover_url: null, is_verified: false },
];

const ai = (vocals: Maker = 'ai', lyrics: Maker = 'human'): Pick<
  PublicTrack,
  'made_vocals' | 'made_lyrics' | 'made_instruments' | 'made_production' | 'made_composition' | 'made_mastering'
> => ({
  made_vocals: vocals,
  made_lyrics: lyrics,
  made_instruments: 'ai',
  made_production: 'ai',
  made_composition: 'ai',
  made_mastering: 'ai',
});

const rows: [string, string, number, string, string, string, number, number][] = [
  // title, artist, seconds, tool, genre, mood, plays, likes
  ['Parking Lot Prayers', 'a1', 184, 'suno', 'trap', 'dark', 48210, 3120],
  ['Glass Lungs', 'a2', 211, 'udio', 'electronic', 'dreamy', 39877, 2401],
  ['Tehran at 3AM', 'a3', 197, 'suno', 'persian', 'melancholic', 35102, 4011],
  ['Low Orbit', 'a4', 163, 'elevenmusic', 'lofi', 'chill', 30950, 1877],
  ['Chrome Halo', 'a1', 172, 'suno', 'hip-hop', 'energetic', 27644, 1590],
  ['Static Bloom', 'a2', 240, 'mureka', 'ambient', 'dreamy', 21003, 990],
  ['Saffron Signal', 'a3', 205, 'udio', 'persian', 'dreamy', 18766, 1422],
  ['Paper Lanterns', 'a4', 189, 'stable-audio', 'cinematic', 'melancholic', 15420, 870],
  ['Ghost Protocol', 'a1', 158, 'suno', 'trap', 'dark', 12988, 755],
  ['Velvet Engine', 'a2', 226, 'elevenmusic', 'rnb', 'chill', 9874, 612],
  ['Moonwalk Tape', 'a4', 175, 'musicgen', 'jazz', 'chill', 6540, 401],
  ['Sard', 'a3', 214, 'mureka', 'rock', 'energetic', 4210, 288],
];

export const demoTracks: PublicTrack[] = rows.map(([title, artistId, secs, tool, genre, mood, plays, likes], i) => {
  const a = demoArtists.find((x) => x.id === artistId)!;
  return {
    id: `00000000-0000-0000-0000-${String(i + 1).padStart(12, '0')}`,
    slug: title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
    title,
    description: i === 0 ? 'Recorded in one take of prompts, mixed at sunrise.' : null,
    story:
      i === 0
        ? 'I wrote this after a night drive through an empty city. The lyrics are mine; the voice, beat and mix were generated, then I spent a week picking the one take that felt like that night.'
        : null,
    lyrics:
      i === 0
        ? '[Verse]\nEngines cool, the concrete hums\nNeon prayers for the ones who run\n\n[Hook]\nParking lot prayers, parking lot prayers\nNobody listens, but somebody cares'
        : null,
    cover_url: null,
    duration_seconds: secs,
    genre_slug: genre,
    mood_slug: mood,
    bpm: 70 + ((i * 13) % 80),
    language: i === 3 ? null : 'en',
    explicit: false,
    tool_slug: tool,
    tool_version: tool === 'suno' ? 'v5' : null,
    ...ai(i === 3 || i === 5 ? 'none' : 'ai', i % 3 === 0 ? 'human' : 'ai'),
    release_at: new Date(Date.now() - i * 86400000 * 2).toISOString(),
    album_id: null,
    artist_id: a.id,
    artist_slug: a.slug,
    artist_name: a.name,
    artist_avatar_url: null,
    artist_verified: a.is_verified,
    plays,
    likes,
  };
});
