import Link from 'next/link';
import { isLocale } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';
import { getNewReleases, getToolCounts, getTrending, getVocab } from '@/lib/data';
import { supabaseConfigured } from '@/lib/supabase/server';
import { demoEnabled } from '@/lib/demo';
import { TrackList, TrackShelf } from '@/components/TrackList';
import { SetupNotice } from '@/components/Attribution';
import { fullNumber } from '@/lib/format';
import { notFound } from 'next/navigation';

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);

  const [trending, fresh, vocab, toolCounts] = await Promise.all([getTrending(10), getNewReleases(12), getVocab(), getToolCounts()]);

  return (
    <div className="flex flex-col gap-10">
      <header className="rounded-2xl bg-gradient-to-br from-emerald-500/25 via-fuchsia-500/10 to-transparent p-8">
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{t.home.hero}</h1>
        <p className="mt-2 text-white/70">{t.home.heroSub}</p>
      </header>

      {!supabaseConfigured() && !demoEnabled() && <SetupNotice t={t} />}

      {trending.length > 0 && (
        <section>
          <div className="mb-3 flex items-end justify-between">
            <h2 className="text-xl font-bold">{t.home.trending}</h2>
            <Link href={`/${locale}/charts`} className="text-sm text-white/60 hover:text-white">
              {t.nav.charts}
            </Link>
          </div>
          <TrackList
            locale={locale}
            tracks={trending.map((x) => ({ ...x, extra: `${fullNumber(x.recent_plays, locale)} ${t.track.plays}` }))}
          />
        </section>
      )}

      <section>
        <h2 className="mb-3 text-xl font-bold">{t.home.newReleases}</h2>
        {fresh.length ? <TrackShelf tracks={fresh} locale={locale} /> : <p className="text-white/50">{t.home.empty}</p>}
      </section>

      {vocab.tools.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-bold">{t.home.madeWith}</h2>
          <div className="flex flex-wrap gap-2">
            {vocab.tools.map((tool) => (
              <Link
                key={tool.slug}
                href={`/${locale}/made-with/${tool.slug}`}
                className="rounded-full bg-white/5 px-4 py-2 text-sm hover:bg-white/10"
              >
                {tool.name}
                <span className="ms-2 text-white/40">{fullNumber(toolCounts[tool.slug] ?? 0, locale)}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {vocab.genres.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-bold">{t.home.genres}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {vocab.genres.map((g, i) => (
              <Link
                key={g.slug}
                href={`/${locale}/genre/${g.slug}`}
                className="flex h-20 items-end rounded-lg p-3 font-semibold transition hover:brightness-125"
                style={{ background: `hsl(${(i * 47) % 360} 55% 28%)` }}
              >
                {locale === 'fa' ? g.name_fa : g.name_en}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
