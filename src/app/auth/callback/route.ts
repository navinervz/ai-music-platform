import { NextResponse, type NextRequest } from 'next/server';
import { getServerSupabase } from '@/lib/supabase/server';

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code');
  const nextPath = req.nextUrl.searchParams.get('next') ?? '/';
  const safeNext = nextPath.startsWith('/') && !nextPath.startsWith('//') ? nextPath : '/';
  if (code) {
    const sb = await getServerSupabase();
    await sb?.auth.exchangeCodeForSession(code);
  }
  return NextResponse.redirect(new URL(safeNext, req.url));
}
