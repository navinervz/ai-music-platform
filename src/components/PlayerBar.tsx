'use client';
import Link from 'next/link';
import { Pause, Play, SkipBack, SkipForward, Volume2 } from 'lucide-react';
import { usePlayer } from './PlayerProvider';
import { duration as fmt } from '@/lib/format';
import type { Dictionary } from '@/i18n/dictionaries';
import type { Locale } from '@/i18n/config';

export function PlayerBar({ t, locale }: { t: Dictionary; locale: Locale }) {
  const p = usePlayer();
  const c = p.current;
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-black/95 backdrop-blur">
      <div className="mx-auto grid h-20 max-w-screen-2xl grid-cols-[1fr_auto_1fr] items-center gap-4 px-4">
        <div className="flex min-w-0 items-center gap-3">
          {c ? (
            <>
              <Cover url={c.cover_url} size={48} />
              <div className="min-w-0">
                <Link href={`/${locale}/artist/${c.artist_slug}/${c.slug}`} className="block truncate text-sm font-medium hover:underline">
                  {c.title}
                </Link>
                <Link href={`/${locale}/artist/${c.artist_slug}`} className="block truncate text-xs text-white/60 hover:underline">
                  {c.artist_name}
                </Link>
              </div>
            </>
          ) : (
            <span className="text-sm text-white/50">{t.player.nothing}</span>
          )}
        </div>

        <div className="flex w-[min(42vw,560px)] flex-col items-center gap-1">
          <div className="flex items-center gap-5">
            <button aria-label="Previous" onClick={p.prev} className="text-white/70 hover:text-white rtl:rotate-180">
              <SkipBack size={18} />
            </button>
            <button
              aria-label={p.playing ? t.track.pause : t.track.play}
              onClick={p.toggle}
              disabled={!c}
              className="grid size-9 place-items-center rounded-full bg-white text-black transition hover:scale-105 disabled:opacity-40"
            >
              {p.playing ? <Pause size={18} /> : <Play size={18} className="translate-x-px" />}
            </button>
            <button aria-label="Next" onClick={p.next} className="text-white/70 hover:text-white rtl:rotate-180">
              <SkipForward size={18} />
            </button>
          </div>
          <div dir="ltr" className="flex w-full items-center gap-2 text-[11px] tabular-nums text-white/50">
            <span>{fmt(p.position)}</span>
            <input
              type="range"
              min={0}
              max={p.duration || c?.duration_seconds || 0}
              step={1}
              value={p.position}
              onChange={(e) => p.seek(Number(e.target.value))}
              className="h-1 flex-1 accent-emerald-400"
              aria-label="Seek"
            />
            <span>{fmt(p.duration || c?.duration_seconds || 0)}</span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 text-white/60">
          <Volume2 size={16} />
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={p.volume}
            onChange={(e) => p.setVolume(Number(e.target.value))}
            className="h-1 w-24 accent-emerald-400"
            aria-label="Volume"
          />
        </div>
      </div>
    </div>
  );
}

export function Cover({ url, size, className = '' }: { url: string | null; size: number; className?: string }) {
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" width={size} height={size} className={`shrink-0 rounded object-cover ${className}`} style={{ width: size, height: size }} />
  ) : (
    <div
      className={`shrink-0 rounded bg-gradient-to-br from-emerald-500/40 via-fuchsia-500/30 to-sky-500/40 ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
