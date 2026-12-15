import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { isLocale } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';
import { getServerSupabase } from '@/lib/supabase/server';
import { getVocab } from '@/lib/data';
import { UploadForm } from '@/components/StudioForms';
import { SetupNotice } from '@/components/Attribution';
import type { Artist } from '@/lib/types';
import { demoArtists, demoEnabled } from '@/lib/demo';

export default async function UploadPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  if (demoEnabled()) {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="mb-6 mt-2 text-3xl font-bold">{t.upload.title}</h1>
        <UploadForm locale={locale} t={t} artists={demoArtists.slice(0, 1)} vocab={await getVocab()} userId="demo" />
      </div>
    );
  }
  const sb = await getServerSupabase();
  if (!sb) return <SetupNotice t={t} />;
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) redirect(`/${locale}/login`);
  const { data: artists } = await sb.from('artists').select('*').eq('owner_id', auth.user.id);
  if (!artists?.length) redirect(`/${locale}/studio`);
  const vocab = await getVocab();

  return (
    <div className="mx-auto max-w-2xl">
      <Link href={`/${locale}/studio`} className="text-sm text-white/50 hover:text-white">
        ← {t.studio.title}
      </Link>
      <h1 className="mb-6 mt-2 text-3xl font-bold">{t.upload.title}</h1>
      <UploadForm locale={locale} t={t} artists={artists as Artist[]} vocab={vocab} userId={auth.user.id} />
    </div>
  );
}
