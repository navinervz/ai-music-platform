import type { Locale } from '@/i18n/config';

export const duration = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export const compact = (n: number, locale: Locale) =>
  new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US', { notation: 'compact' }).format(n);

export const fullNumber = (n: number, locale: Locale) =>
  new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(n);

export const date = (iso: string, locale: Locale) =>
  new Intl.DateTimeFormat(locale === 'fa' ? 'fa-IR' : 'en-US', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(iso));

/** Monday of the ISO week containing d, as YYYY-MM-DD (UTC). */
export function weekStart(d = new Date()): string {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = (x.getUTCDay() + 6) % 7;
  x.setUTCDate(x.getUTCDate() - day);
  return x.toISOString().slice(0, 10);
}

export function shiftWeek(start: string, weeks: number): string {
  const x = new Date(`${start}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + weeks * 7);
  return x.toISOString().slice(0, 10);
}

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 40) || `track-${Date.now().toString(36)}`;
