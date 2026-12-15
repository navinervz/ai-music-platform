'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { slugify } from '@/lib/format';
import type { Dictionary } from '@/i18n/dictionaries';
import type { Locale } from '@/i18n/config';
import type { AiTool, Artist, Genre, Maker, Mood } from '@/lib/types';

const PARTS = ['vocals', 'lyrics', 'instruments', 'production', 'composition', 'mastering'] as const;
const AUDIO_TYPES = ['audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/wav', 'audio/x-wav', 'audio/flac', 'audio/x-flac'];
const MAX_AUDIO = 50 * 1024 * 1024;
const MAX_IMAGE = 2 * 1024 * 1024;

export function CreateArtistForm({ locale, t }: { locale: Locale; t: Dictionary }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [bio, setBio] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sb = getBrowserSupabase();
    if (!sb) return;
    setBusy(true);
    const { data: auth } = await sb.auth.getUser();
    const { error } = await sb.from('artists').insert({ owner_id: auth.user!.id, name, slug: slug || slugify(name), bio: bio || null });
    setBusy(false);
    if (error) setError(error.message);
    else router.refresh();
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div>
        <label className="label">{t.studio.artistName}</label>
        <input
          className="field"
          required
          maxLength={80}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setSlug(slugify(e.target.value));
          }}
        />
      </div>
      <div>
        <label className="label">{t.studio.artistSlug}</label>
        <input className="field" dir="ltr" required pattern="[a-z0-9-]{2,40}" value={slug} onChange={(e) => setSlug(e.target.value)} />
        <p className="mt-1 text-xs text-white/40" dir="ltr">
          /{locale}/artist/{slug || '…'}
        </p>
      </div>
      <div>
        <label className="label">{t.studio.bio}</label>
        <textarea className="field" rows={4} maxLength={1000} value={bio} onChange={(e) => setBio(e.target.value)} />
      </div>
      <button disabled={busy} className="rounded-full bg-emerald-400 py-3 font-semibold text-black disabled:opacity-50">
        {t.studio.create}
      </button>
      {error && <p className="text-sm text-red-400">{error}</p>}
    </form>
  );
}

/** Reads the duration of an audio file in the browser before uploading. */
function audioDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const a = new Audio();
    a.preload = 'metadata';
    a.onloadedmetadata = () => {
      resolve(Math.round(a.duration));
      URL.revokeObjectURL(a.src);
    };
    a.onerror = () => reject(new Error('Could not read audio file'));
    a.src = URL.createObjectURL(file);
  });
}

export function UploadForm({
  locale,
  t,
  artists,
  vocab,
  userId,
}: {
  locale: Locale;
  t: Dictionary;
  artists: Artist[];
  vocab: { tools: AiTool[]; genres: Genre[]; moods: Mood[] };
  userId: string;
}) {
  const router = useRouter();
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [error, setError] = useState('');
  const [made, setMade] = useState<Record<(typeof PARTS)[number], Maker>>({
    vocals: 'ai',
    lyrics: 'ai',
    instruments: 'ai',
    production: 'ai',
    composition: 'ai',
    mastering: 'ai',
  });
  const name = (v: { name_en: string; name_fa: string }) => (locale === 'fa' ? v.name_fa : v.name_en);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    const sb = getBrowserSupabase();
    if (!sb) return;
    const f = new FormData(e.currentTarget);
    const audio = f.get('audio') as File;
    const cover = f.get('cover') as File;

    if (!audio?.size || !AUDIO_TYPES.includes(audio.type)) return setError('Unsupported audio format');
    if (audio.size > MAX_AUDIO) return setError('Audio is larger than 50 MB');
    if (cover?.size && (cover.size > MAX_IMAGE || !cover.type.startsWith('image/'))) return setError('Cover must be an image under 2 MB');
    if (!(made.instruments === 'ai' || made.composition === 'ai' || made.vocals === 'ai'))
      return setError(t.upload.attributionHelp);

    setState('busy');
    try {
      const seconds = await audioDuration(audio);
      const stamp = Date.now().toString(36);
      const ext = audio.name.split('.').pop()?.toLowerCase() ?? 'mp3';
      const audioPath = `${userId}/${stamp}.${ext}`;
      const up = await sb.storage.from('audio').upload(audioPath, audio, { contentType: audio.type });
      if (up.error) throw up.error;

      let coverUrl: string | null = null;
      if (cover?.size) {
        const coverPath = `${userId}/covers/${stamp}.${cover.name.split('.').pop()?.toLowerCase() ?? 'jpg'}`;
        const c = await sb.storage.from('images').upload(coverPath, cover, { contentType: cover.type });
        if (c.error) throw c.error;
        coverUrl = sb.storage.from('images').getPublicUrl(coverPath).data.publicUrl;
      }

      const title = String(f.get('title'));
      const releaseAt = String(f.get('release_at') || '');
      const artist = artists.find((a) => a.id === f.get('artist_id'))!;
      const trackSlug = `${slugify(title)}-${stamp.slice(-4)}`;

      const { error: insErr } = await sb.from('tracks').insert({
        artist_id: artist.id,
        slug: trackSlug,
        title,
        description: f.get('description') || null,
        story: f.get('story') || null,
        lyrics: f.get('lyrics') || null,
        audio_path: audioPath,
        cover_url: coverUrl,
        duration_seconds: Math.max(5, seconds),
        genre_slug: f.get('genre') || null,
        mood_slug: f.get('mood') || null,
        bpm: f.get('bpm') ? Number(f.get('bpm')) : null,
        language: f.get('language') || null,
        explicit: f.get('explicit') === 'on',
        tool_slug: f.get('tool'),
        tool_version: f.get('tool_version') || null,
        release_at: releaseAt ? new Date(releaseAt).toISOString() : new Date().toISOString(),
        ...Object.fromEntries(PARTS.map((p) => [`made_${p}`, made[p]])),
      });
      if (insErr) throw insErr;

      setState('done');
      router.push(`/${locale}/artist/${artist.slug}/${trackSlug}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setState('idle');
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      {artists.length > 1 && (
        <select name="artist_id" className="field">
          {artists.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      )}
      {artists.length === 1 && <input type="hidden" name="artist_id" value={artists[0].id} />}

      <div>
        <label className="label">{t.upload.audio}</label>
        <input name="audio" type="file" required accept=".mp3,.m4a,.wav,.flac,audio/*" className="field" />
      </div>
      <div>
        <label className="label">{t.upload.cover}</label>
        <input name="cover" type="file" accept="image/*" className="field" />
      </div>
      <div>
        <label className="label">{t.upload.trackTitle}</label>
        <input name="title" required maxLength={120} className="field" dir="auto" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">{t.upload.tool}</label>
          <select name="tool" required className="field">
            {vocab.tools.map((x) => (
              <option key={x.slug} value={x.slug}>
                {x.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">{t.upload.toolVersion}</label>
          <input name="tool_version" maxLength={40} className="field" dir="ltr" placeholder="v5" />
        </div>
        <div>
          <label className="label">{t.upload.genre}</label>
          <select name="genre" className="field">
            <option value="">—</option>
            {vocab.genres.map((x) => (
              <option key={x.slug} value={x.slug}>
                {name(x)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">{t.upload.mood}</label>
          <select name="mood" className="field">
            <option value="">—</option>
            {vocab.moods.map((x) => (
              <option key={x.slug} value={x.slug}>
                {name(x)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">{t.upload.bpm}</label>
          <input name="bpm" type="number" min={30} max={300} className="field" />
        </div>
        <div>
          <label className="label">{t.upload.language}</label>
          <input name="language" maxLength={5} className="field" dir="ltr" placeholder="en, fa…" />
        </div>
      </div>

      <fieldset className="rounded-lg border border-white/10 p-4">
        <legend className="px-2 text-sm font-semibold">{t.upload.attribution}</legend>
        <p className="mb-3 text-xs text-white/50">{t.upload.attributionHelp}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {PARTS.map((p) => (
            <div key={p} className="flex items-center justify-between gap-2 rounded-md bg-white/5 px-3 py-2 text-sm">
              <span>{t.track.parts[p]}</span>
              <div className="flex gap-1">
                {(['ai', 'human', 'none'] as Maker[]).map((m) => (
                  <button
                    type="button"
                    key={m}
                    onClick={() => setMade({ ...made, [p]: m })}
                    className={`rounded px-2 py-1 text-xs ${made[p] === m ? 'bg-emerald-400 text-black' : 'bg-white/5 text-white/60'}`}
                  >
                    {m === 'ai' ? t.track.ai : m === 'human' ? t.track.human : t.track.none}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </fieldset>

      <div>
        <label className="label">{t.upload.description}</label>
        <textarea name="description" rows={3} maxLength={2000} className="field" dir="auto" />
      </div>
      <div>
        <label className="label">{t.upload.story}</label>
        <textarea name="story" rows={4} maxLength={3000} className="field" dir="auto" />
      </div>
      <div>
        <label className="label">{t.upload.lyrics}</label>
        <textarea name="lyrics" rows={6} maxLength={10000} className="field" dir="auto" />
      </div>
      <div>
        <label className="label">{t.upload.releaseAt}</label>
        <input name="release_at" type="datetime-local" className="field" />
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input name="explicit" type="checkbox" /> {t.upload.explicit}
      </label>
      <label className="flex items-start gap-2 text-sm text-white/80">
        <input type="checkbox" required className="mt-1" /> {t.upload.rights}
      </label>

      <button disabled={state !== 'idle'} className="rounded-full bg-emerald-400 py-3 font-semibold text-black disabled:opacity-50">
        {state === 'busy' ? t.upload.uploading : state === 'done' ? t.upload.done : t.upload.submit}
      </button>
      {error && <p className="text-sm text-red-400">{error}</p>}
    </form>
  );
}
