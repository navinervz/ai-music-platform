import { notFound } from 'next/navigation';
import { isLocale } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';
import { searchTracks } from '@/lib/data';
import { TrackList } from '@/components/TrackList';

export default async function SearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  const { q = '' } = await searchParams;
  const results = await searchTracks(q);
  return (
    <div className="flex flex-col gap-6">
      <form action={`/${locale}/search`} className="max-w-xl">
        <input name="q" defaultValue={q} placeholder={t.search.placeholder} className="field !rounded-full !px-5 !py-3 !text-base" autoFocus />
      </form>
      {q && (
        <section>
          <h2 className="mb-3 text-xl font-bold">{t.search.results}</h2>
          {results.length ? <TrackList tracks={results} locale={locale} /> : <p className="text-white/50">{t.search.empty}</p>}
        </section>
      )}
    </div>
  );
}
