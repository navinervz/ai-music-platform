import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isLocale } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';
import { getWeeklyChart } from '@/lib/data';
import { TrackList } from '@/components/TrackList';
import { date, fullNumber, shiftWeek, weekStart } from '@/lib/format';

/** /charts?week=YYYY-MM-DD — each week has a stable, shareable address. */
export default async function Charts({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ week?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  const { week } = await searchParams;
  const current = weekStart();
  const start = week && /^\d{4}-\d{2}-\d{2}$/.test(week) ? weekStart(new Date(`${week}T00:00:00Z`)) : current;
  const rows = await getWeeklyChart(start);

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-4xl font-black">{t.charts.title}</h1>
        <p className="mt-1 text-white/60">
          {date(start, locale)} — {date(new Date(Date.parse(`${start}T00:00:00Z`) + 6 * 86400000).toISOString(), locale)} · {t.charts.sub}
        </p>
      </header>
      <div className="flex gap-3 text-sm">
        <Link href={`/${locale}/charts?week=${shiftWeek(start, -1)}`} className="rounded-full bg-white/5 px-4 py-2 hover:bg-white/10">
          {t.charts.prev}
        </Link>
        {start < current && (
          <Link href={`/${locale}/charts?week=${shiftWeek(start, 1)}`} className="rounded-full bg-white/5 px-4 py-2 hover:bg-white/10">
            {t.charts.next}
          </Link>
        )}
      </div>
      {rows.length ? (
        <TrackList
          locale={locale}
          tracks={rows.map((r) => ({
            id: r.track_id,
            slug: r.slug,
            title: r.title,
            cover_url: r.cover_url,
            duration_seconds: r.duration_seconds,
            artist_slug: r.artist_slug,
            artist_name: r.artist_name,
            extra: `${fullNumber(Number(r.week_plays), locale)} ${t.charts.weekPlays}`,
          }))}
        />
      ) : (
        <p className="text-white/50">{t.charts.empty}</p>
      )}
    </div>
  );
}
