import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isLocale } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';
import { getServerSupabase } from '@/lib/supabase/server';
import { CreateArtistForm } from '@/components/StudioForms';
import { SetupNotice } from '@/components/Attribution';
import { duration, fullNumber } from '@/lib/format';
import type { Artist } from '@/lib/types';

export default async function Studio({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  const sb = await getServerSupabase();
  if (!sb) return <SetupNotice t={t} />;

  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) {
    return (
      <div className="mx-auto mt-16 max-w-md text-center">
        <p className="mb-6 text-white/70">{t.studio.signInFirst}</p>
        <Link href={`/${locale}/login`} className="rounded-full bg-white px-6 py-3 font-medium text-black">
          {t.nav.signIn}
        </Link>
      </div>
    );
  }

  const { data: artists } = await sb.from('artists').select('*').eq('owner_id', auth.user.id).order('created_at');
  const list = (artists as Artist[]) ?? [];

  if (!list.length) {
    return (
      <div className="mx-auto max-w-lg">
        <h1 className="mb-6 text-3xl font-bold">{t.studio.createArtist}</h1>
        <CreateArtistForm locale={locale} t={t} />
      </div>
    );
  }

  const { data: tracks } = await sb
    .from('tracks')
    .select('id, slug, title, status, duration_seconds, release_at, artist_id, track_counters(plays)')
    .in(
      'artist_id',
      list.map((a) => a.id),
    )
    .order('created_at', { ascending: false });

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{t.studio.title}</h1>
          <p className="text-white/60">{list.map((a) => a.name).join(' · ')}</p>
        </div>
        <Link href={`/${locale}/studio/upload`} className="rounded-full bg-emerald-400 px-6 py-3 font-semibold text-black">
          {t.studio.upload}
        </Link>
      </header>

      <section>
        <h2 className="mb-3 text-xl font-bold">{t.studio.yourTracks}</h2>
        {!tracks?.length ? (
          <p className="text-white/50">{t.studio.noTracks}</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-start text-white/40">
              <tr>
                <th className="py-2 text-start font-normal">Title</th>
                <th className="py-2 text-start font-normal">{t.studio.status}</th>
                <th className="py-2 text-end font-normal">{t.track.plays}</th>
                <th className="py-2 text-end font-normal">⏱</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {tracks.map((tr) => {
                const artist = list.find((a) => a.id === tr.artist_id)!;
                const counters = tr.track_counters as unknown as { plays: number } | { plays: number }[] | null;
                const plays = Array.isArray(counters) ? (counters[0]?.plays ?? 0) : (counters?.plays ?? 0);
                return (
                  <tr key={tr.id}>
                    <td className="py-3">
                      <Link href={`/${locale}/artist/${artist.slug}/${tr.slug}`} className="font-medium hover:underline">
                        {tr.title}
                      </Link>
                    </td>
                    <td className="py-3">
                      <span className="rounded bg-white/5 px-2 py-0.5 text-xs">{tr.status}</span>
                    </td>
                    <td className="py-3 text-end tabular-nums">{fullNumber(Number(plays), locale)}</td>
                    <td className="py-3 text-end tabular-nums text-white/50">{duration(tr.duration_seconds)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
