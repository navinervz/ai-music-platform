import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import '../globals.css';
import { dirOf, isLocale } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';
import { PlayerProvider } from '@/components/PlayerProvider';
import { PlayerBar } from '@/components/PlayerBar';
import { MobileNav, Sidebar } from '@/components/Sidebar';
import { getServerSupabase } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale);
  return {
    title: { default: t.brand, template: `%s · ${t.brand}` },
    description: t.tagline,
    alternates: { languages: { en: '/en', fa: '/fa' } },
  };
}

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);

  const sb = await getServerSupabase();
  let signedIn = false;
  let minPlaySeconds = 30;
  if (sb) {
    const [{ data: auth }, { data: setting }] = await Promise.all([
      sb.auth.getUser(),
      sb.from('app_settings').select('value').eq('key', 'min_play_seconds').maybeSingle(),
    ]);
    signedIn = Boolean(auth.user);
    if (setting) minPlaySeconds = Number(setting.value);
  }

  return (
    <html lang={locale} dir={dirOf(locale)}>
      <head>
        {locale === 'fa' && (
          <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/Vazirmatn-font-face.css" />
        )}
      </head>
      <body className={`bg-neutral-950 text-white antialiased ${locale === 'fa' ? 'font-fa' : ''}`}>
        <PlayerProvider minPlaySeconds={minPlaySeconds}>
          <div className="flex min-h-dvh">
            <Sidebar t={t} locale={locale} signedIn={signedIn} />
            <main className="min-w-0 flex-1 px-4 pb-44 pt-6 md:px-8 md:pb-28">{children}</main>
          </div>
          <MobileNav t={t} locale={locale} />
          <PlayerBar t={t} locale={locale} />
        </PlayerProvider>
      </body>
    </html>
  );
}
