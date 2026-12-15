import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isLocale } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';
import { getTrack, getTracksBy, getVocab } from '@/lib/data';
import { getServerSupabase } from '@/lib/supabase/server';
import { Cover } from '@/components/PlayerBar';
import { PlayButton, TrackList } from '@/components/TrackList';
import { LikeButton } from '@/components/SocialButtons';
import { Attribution } from '@/components/Attribution';
import { date, duration, fullNumber } from '@/lib/format';

type P = { params: Promise<{ locale: string; artist: string; track: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { artist, track } = await params;
  const tr = await getTrack(artist, track);
  if (!tr) return {};
  return {
    title: `${tr.title} — ${tr.artist_name}`,
    description: tr.description ?? `${tr.title} by ${tr.artist_name}, made with ${tr.tool_slug}`,
    openGraph: { images: tr.cover_url ? [tr.cover_url] : [], type: 'music.song' },
  };
}

export default async function TrackPage({ params }: P) {
  const { locale, artist, track } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  const tr = await getTrack(artist, track);
  if (!tr) notFound();

  const [more, vocab, sb] = await Promise.all([getTracksBy({ artistId: tr.artist_id }, 6), getVocab(), getServerSupabase()]);
  let liked = false;
  if (sb) {
    const { data: auth } = await sb.auth.getUser();
    if (auth.user) {
      const { data } = await sb.from('track_likes').select('track_id').eq('track_id', tr.id).eq('user_id', auth.user.id).maybeSingle();
      liked = Boolean(data);
    }
  }
  const tool = vocab.tools.find((x) => x.slug === tr.tool_slug);
  const genre = vocab.genres.find((x) => x.slug === tr.genre_slug);
  const mood = vocab.moods.find((x) => x.slug === tr.mood_slug);
  const name = (v?: { name_en: string; name_fa: string }) => (v ? (locale === 'fa' ? v.name_fa : v.name_en) : null);

  return (
    <article className="flex flex-col gap-8">
      <header className="flex flex-col gap-6 md:flex-row md:items-end">
        <Cover url={tr.cover_url} size={232} seed={tr.title} className="shadow-2xl" />
        <div className="min-w-0">
          <span className="rounded bg-emerald-400/15 px-2 py-0.5 text-xs font-semibold text-emerald-300">
            AI · {tool?.name ?? tr.tool_slug}
          </span>
          <h1 dir="auto" className="mt-2 text-4xl font-black tracking-tight md:text-6xl">{tr.title}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-2 text-sm text-white/70">
            <Link href={`/${locale}/artist/${tr.artist_slug}`} className="font-semibold text-white hover:underline">
              {tr.artist_name}
            </Link>
            <span>· {date(tr.release_at, locale)}</span>
            <span>· {duration(tr.duration_seconds)}</span>
            <span>
              · {fullNumber(tr.plays, locale)} {t.track.plays}
            </span>
          </div>
        </div>
      </header>

      <div className="flex items-center gap-6">
        <PlayButton track={tr} label={t.track.play} />
        <LikeButton trackId={tr.id} initial={liked} locale={locale} count={tr.likes} />
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-8">
          <Attribution track={tr} t={t} />
          {tr.story && (
            <section>
              <h2 className="mb-2 text-lg font-bold">{t.track.story}</h2>
              <p className="whitespace-pre-line leading-7 text-white/80">{tr.story}</p>
            </section>
          )}
          {tr.lyrics && (
            <section>
              <h2 className="mb-2 text-lg font-bold">{t.track.lyrics}</h2>
              <p className="whitespace-pre-line leading-8 text-white/80" dir="auto">
                {tr.lyrics}
              </p>
            </section>
          )}
        </div>
        <aside className="flex flex-col gap-4 rounded-lg bg-white/[0.03] p-4 text-sm">
          <h2 className="font-semibold">{t.track.about}</h2>
          {tr.description && <p className="text-white/70">{tr.description}</p>}
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-white/70">
            <dt className="text-white/40">{t.track.madeWith}</dt>
            <dd>
              <Link href={`/${locale}/made-with/${tr.tool_slug}`} className="hover:underline">
                {tool?.name ?? tr.tool_slug}
                {tr.tool_version ? ` (${tr.tool_version})` : ''}
              </Link>
            </dd>
            {genre && (
              <>
                <dt className="text-white/40">{t.track.genre}</dt>
                <dd>
                  <Link href={`/${locale}/genre/${genre.slug}`} className="hover:underline">
                    {name(genre)}
                  </Link>
                </dd>
              </>
            )}
            {mood && (
              <>
                <dt className="text-white/40">{t.track.mood}</dt>
                <dd>{name(mood)}</dd>
              </>
            )}
            {tr.bpm && (
              <>
                <dt className="text-white/40">BPM</dt>
                <dd>{tr.bpm}</dd>
              </>
            )}
          </dl>
        </aside>
      </div>

      {more.filter((m) => m.id !== tr.id).length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-bold">
            {t.track.moreFrom} {tr.artist_name}
          </h2>
          <TrackList tracks={more.filter((m) => m.id !== tr.id)} locale={locale} />
        </section>
      )}
    </article>
  );
}
