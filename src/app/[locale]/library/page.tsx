import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isLocale } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';
import { getServerSupabase } from '@/lib/supabase/server';
import { TrackList } from '@/components/TrackList';
import type { PublicTrack } from '@/lib/types';

export default async function Library({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  const sb = await getServerSupabase();
  const { data: auth } = (await sb?.auth.getUser()) ?? { data: { user: null } };
  if (!sb || !auth.user) {
    return (
      <div className="mx-auto mt-16 max-w-md text-center">
        <Link href={`/${locale}/login`} className="rounded-full bg-white px-6 py-3 font-medium text-black">
          {t.nav.signIn}
        </Link>
      </div>
    );
  }
  const { data: likes } = await sb.from('track_likes').select('track_id').eq('user_id', auth.user.id).order('created_at', { ascending: false });
  const ids = likes?.map((l) => l.track_id) ?? [];
  const { data } = ids.length ? await sb.from('public_tracks').select('*').in('id', ids) : { data: [] };
  const byId = new Map(((data as PublicTrack[]) ?? []).map((x) => [x.id, x]));
  const tracks = ids.map((id) => byId.get(id)).filter(Boolean) as PublicTrack[];

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold">{t.nav.library}</h1>
      {tracks.length ? <TrackList tracks={tracks} locale={locale} /> : <p className="text-white/50">♡</p>}
    </div>
  );
}
