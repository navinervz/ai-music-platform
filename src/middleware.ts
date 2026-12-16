import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { defaultLocale, isLocale } from '@/i18n/config';
import { SUPABASE_PUBLIC_KEY, SUPABASE_URL } from '@/lib/supabase/env';

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const first = pathname.split('/')[1];

  // Add a locale prefix: Persian browsers get /fa, everyone else /en
  if (!isLocale(first)) {
    const wantsFa = (req.headers.get('accept-language') ?? '').toLowerCase().startsWith('fa');
    const url = req.nextUrl.clone();
    url.pathname = `/${wantsFa ? 'fa' : defaultLocale}${pathname === '/' ? '' : pathname}`;
    return NextResponse.redirect(url);
  }

  // Keep the Supabase session cookie fresh
  let res = NextResponse.next({ request: req });
  const url = SUPABASE_URL;
  const key = SUPABASE_PUBLIC_KEY;
  if (url && key) {
    const sb = createServerClient(url, key, {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: req });
          list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
        },
      },
    });
    await sb.auth.getUser();
  }
  return res;
}

export const config = {
  matcher: ['/((?!api|auth|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|ico|txt|xml)$).*)'],
};
