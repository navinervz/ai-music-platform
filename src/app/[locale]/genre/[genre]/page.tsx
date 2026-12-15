import { notFound } from 'next/navigation';
import { isLocale } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';
import { getTracksBy, getVocab } from '@/lib/data';
import { TrackList } from '@/components/TrackList';

export default async function GenrePage({ params }: { params: Promise<{ locale: string; genre: string }> }) {
  const { locale, genre } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  const { genres } = await getVocab();
  const g = genres.find((v) => v.slug === genre);
  if (!g) notFound();
  const tracks = await getTracksBy({ genre }, 100);
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-4xl font-black">{locale === 'fa' ? g.name_fa : g.name_en}</h1>
      {tracks.length ? <TrackList tracks={tracks} locale={locale} /> : <p className="text-white/50">{t.home.empty}</p>}
    </div>
  );
}
