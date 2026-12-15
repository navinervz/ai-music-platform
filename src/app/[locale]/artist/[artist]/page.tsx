import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLocale } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';
import { getArtist, getArtistSocial, getTracksBy } from '@/lib/data';
import { Cover } from '@/components/PlayerBar';
import { PlayButton, TrackList } from '@/components/TrackList';
import { DemandButton, FollowButton } from '@/components/SocialButtons';
import { fullNumber } from '@/lib/format';

type P = { params: Promise<{ locale: string; artist: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { artist } = await params;
  const a = await getArtist(artist);
  return a ? { title: a.name, description: a.bio ?? undefined, openGraph: { images: a.avatar_url ? [a.avatar_url] : [] } } : {};
}

export default async function ArtistPage({ params }: P) {
  const { locale, artist } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  const a = await getArtist(artist);
  if (!a) notFound();

  const [tracks, social] = await Promise.all([getTracksBy({ artistId: a.id }, 50), getArtistSocial(a.id)]);
  const totalPlays = tracks.reduce((s, x) => s + Number(x.plays), 0);

  return (
    <div className="flex flex-col gap-8">
      <header
        className="flex flex-col gap-6 rounded-2xl bg-cover bg-center p-8 md:flex-row md:items-end"
        style={{
          backgroundImage: a.cover_url
            ? `linear-gradient(to top, rgb(10 10 10), transparent), url(${a.cover_url})`
            : 'linear-gradient(135deg, rgb(16 185 129 / .3), rgb(217 70 239 / .15))',
        }}
      >
        <Cover url={a.avatar_url} size={160} seed={a.name} className="!rounded-full shadow-2xl" />
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-white/60">{t.artist.aiArtist}{a.is_verified ? ' · ✓' : ''}</span>
          <h1 dir="auto" className="text-5xl font-black tracking-tight md:text-7xl">{a.name}</h1>
          <p className="mt-2 text-sm text-white/70">
            {fullNumber(totalPlays, locale)} {t.artist.totalPlays} · {fullNumber(social.followers, locale)} {t.artist.followers}
          </p>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-4">
        {tracks[0] && <PlayButton track={tracks[0]} queue={tracks} label={t.track.play} />}
        <FollowButton artistId={a.id} initial={social.isFollowing} locale={locale} label={t.artist.follow} activeLabel={t.artist.following} />
        <DemandButton artistId={a.id} initial={social.wantsMore} locale={locale} label={t.artist.wantMore} count={social.demand} />
      </div>

      <section>
        <h2 className="mb-3 text-xl font-bold">{t.artist.tracks}</h2>
        <TrackList tracks={tracks} locale={locale} />
      </section>

      {(a.bio || a.origin_story) && (
        <section className="max-w-3xl rounded-lg bg-white/[0.03] p-6">
          {a.bio && <p dir="auto" className="leading-7 text-white/80">{a.bio}</p>}
          {a.origin_story && (
            <>
              <h2 className="mb-2 mt-6 text-lg font-bold">{t.artist.story}</h2>
              <p dir="auto" className="whitespace-pre-line leading-7 text-white/70">{a.origin_story}</p>
            </>
          )}
        </section>
      )}
    </div>
  );
}
