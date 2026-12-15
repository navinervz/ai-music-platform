import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLocale } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';
import { getTracksBy, getVocab } from '@/lib/data';
import { TrackList } from '@/components/TrackList';

type P = { params: Promise<{ locale: string; tool: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { tool } = await params;
  const { tools } = await getVocab();
  const x = tools.find((v) => v.slug === tool);
  return x ? { title: `Music made with ${x.name}`, description: `Stream songs created with ${x.name}.` } : {};
}

export default async function MadeWith({ params }: P) {
  const { locale, tool } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  const { tools } = await getVocab();
  const info = tools.find((v) => v.slug === tool);
  if (!info) notFound();
  const tracks = await getTracksBy({ tool }, 100);

  return (
    <div className="flex flex-col gap-6">
      <header className="rounded-2xl bg-gradient-to-br from-sky-500/25 to-transparent p-8">
        <p className="text-sm text-white/60">{t.home.madeWith}</p>
        <h1 className="text-4xl font-black">{info.name}</h1>
      </header>
      {tracks.length ? <TrackList tracks={tracks} locale={locale} /> : <p className="text-white/50">{t.home.empty}</p>}
    </div>
  );
}
