import Link from 'next/link';
import { BarChart3, Home, Library, Mic2, Search } from 'lucide-react';
import type { Dictionary } from '@/i18n/dictionaries';
import type { Locale } from '@/i18n/config';
import { SignOutButton } from './SocialButtons';

export function Sidebar({ t, locale, signedIn }: { t: Dictionary; locale: Locale; signedIn: boolean }) {
  const other = locale === 'en' ? 'fa' : 'en';
  const item = 'flex items-center gap-3 rounded-md px-3 py-2 text-white/70 transition hover:bg-white/5 hover:text-white';
  return (
    <aside className="sticky top-0 hidden h-[calc(100dvh-5rem)] w-60 shrink-0 flex-col gap-6 overflow-y-auto border-e border-white/10 p-4 md:flex">
      <Link href={`/${locale}`} className="px-3 pt-2">
        <div className="text-lg font-bold tracking-tight">{t.brand}</div>
        <div className="text-xs text-white/50">{t.tagline}</div>
      </Link>
      <nav className="flex flex-col gap-1">
        <Link href={`/${locale}`} className={item}>
          <Home size={18} /> {t.nav.home}
        </Link>
        <Link href={`/${locale}/search`} className={item}>
          <Search size={18} /> {t.nav.search}
        </Link>
        <Link href={`/${locale}/charts`} className={item}>
          <BarChart3 size={18} /> {t.nav.charts}
        </Link>
        <Link href={`/${locale}/library`} className={item}>
          <Library size={18} /> {t.nav.library}
        </Link>
        <Link href={`/${locale}/studio`} className={item}>
          <Mic2 size={18} /> {t.nav.studio}
        </Link>
      </nav>
      <div className="mt-auto flex flex-col gap-2 px-3 text-sm">
        {signedIn ? (
          <SignOutButton label={t.nav.signOut} locale={locale} />
        ) : (
          <Link href={`/${locale}/login`} className="rounded-full bg-white px-4 py-2 text-center font-medium text-black">
            {t.nav.signIn}
          </Link>
        )}
        <Link href={`/${other}`} className="text-center text-white/50 hover:text-white">
          {other === 'fa' ? 'فارسی' : 'English'}
        </Link>
      </div>
    </aside>
  );
}

export function MobileNav({ t, locale }: { t: Dictionary; locale: Locale }) {
  const cls = 'flex flex-1 flex-col items-center gap-1 py-2 text-[11px] text-white/70';
  return (
    <nav className="fixed inset-x-0 bottom-20 z-30 flex border-t border-white/10 bg-black/95 md:hidden">
      <Link href={`/${locale}`} className={cls}>
        <Home size={18} />
        {t.nav.home}
      </Link>
      <Link href={`/${locale}/search`} className={cls}>
        <Search size={18} />
        {t.nav.search}
      </Link>
      <Link href={`/${locale}/charts`} className={cls}>
        <BarChart3 size={18} />
        {t.nav.charts}
      </Link>
      <Link href={`/${locale}/studio`} className={cls}>
        <Mic2 size={18} />
        {t.nav.studio}
      </Link>
    </nav>
  );
}
