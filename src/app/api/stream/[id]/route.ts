import { NextResponse } from 'next/server';
import { getAdminSupabase, getServerSupabase } from '@/lib/supabase/server';

/**
 * Returns a short-lived signed URL for a published track's audio.
 * Audio lives in a private bucket, so files can't be hot-linked or listed.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'bad id' }, { status: 400 });

  const sb = await getServerSupabase();
  const admin = getAdminSupabase();
  if (!sb || !admin) return NextResponse.json({ error: 'not configured' }, { status: 503 });

  // RLS decides visibility: published tracks for everyone, drafts only for their owner
  const { data: track } = await sb.from('tracks').select('audio_path').eq('id', id).maybeSingle();
  if (!track) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const { data, error } = await admin.storage.from('audio').createSignedUrl(track.audio_path, 60 * 60);
  if (error || !data) return NextResponse.json({ error: 'unavailable' }, { status: 500 });
  return NextResponse.json({ url: data.signedUrl }, { headers: { 'Cache-Control': 'private, max-age=600' } });
}
