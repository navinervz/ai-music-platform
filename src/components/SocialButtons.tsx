'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Heart, Sparkles } from 'lucide-react';
import { getBrowserSupabase } from '@/lib/supabase/client';
import type { Locale } from '@/i18n/config';

async function requireUser(locale: Locale, router: ReturnType<typeof useRouter>) {
  const sb = getBrowserSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getUser();
  if (!data.user) {
    router.push(`/${locale}/login`);
    return null;
  }
  return { sb, uid: data.user.id };
}

/** Toggle a (user_id, <key>) row in a table: follows, artist_demand or track_likes. */
function useToggle(table: string, key: string, id: string, initial: boolean, locale: Locale) {
  const router = useRouter();
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    if (busy) return;
    const ctx = await requireUser(locale, router);
    if (!ctx) return;
    setBusy(true);
    const { sb, uid } = ctx;
    const res = on
      ? await sb.from(table).delete().eq('user_id', uid).eq(key, id)
      : await sb.from(table).insert({ user_id: uid, [key]: id });
    if (!res.error) setOn(!on);
    setBusy(false);
    router.refresh();
  };
  return { on, toggle, busy };
}

export function FollowButton(props: { artistId: string; initial: boolean; locale: Locale; label: string; activeLabel: string }) {
  const { on, toggle } = useToggle('follows', 'artist_id', props.artistId, props.initial, props.locale);
  return (
    <button
      onClick={toggle}
      className={`rounded-full border px-5 py-2 text-sm font-medium transition ${on ? 'border-white/30 text-white' : 'border-white/60 hover:border-white'}`}
    >
      {on ? props.activeLabel : props.label}
    </button>
  );
}

export function DemandButton(props: { artistId: string; initial: boolean; locale: Locale; label: string; count: number }) {
  const { on, toggle } = useToggle('artist_demand', 'artist_id', props.artistId, props.initial, props.locale);
  return (
    <button
      onClick={toggle}
      className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm transition ${on ? 'bg-fuchsia-500/20 text-fuchsia-200' : 'bg-white/5 text-white/70 hover:bg-white/10'}`}
    >
      <Sparkles size={16} /> {props.label} · {props.count + (on && !props.initial ? 1 : !on && props.initial ? -1 : 0)}
    </button>
  );
}

export function LikeButton(props: { trackId: string; initial: boolean; locale: Locale; count: number }) {
  const { on, toggle } = useToggle('track_likes', 'track_id', props.trackId, props.initial, props.locale);
  return (
    <button onClick={toggle} aria-pressed={on} className="flex items-center gap-2 text-white/70 hover:text-white">
      <Heart size={22} className={on ? 'fill-emerald-400 text-emerald-400' : ''} />
      <span className="tabular-nums">{props.count + (on && !props.initial ? 1 : !on && props.initial ? -1 : 0)}</span>
    </button>
  );
}

export function SignOutButton({ label, locale }: { label: string; locale: Locale }) {
  const router = useRouter();
  return (
    <button
      onClick={async () => {
        await getBrowserSupabase()?.auth.signOut();
        router.push(`/${locale}`);
        router.refresh();
      }}
      className="rounded-full border border-white/20 px-4 py-2 text-white/80 hover:border-white/50"
    >
      {label}
    </button>
  );
}
