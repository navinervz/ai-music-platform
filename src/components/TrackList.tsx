'use client';
import Link from 'next/link';
import { Pause, Play } from 'lucide-react';
import { usePlayer } from './PlayerProvider';
import { Cover } from './PlayerBar';
import { compact, duration } from '@/lib/format';
import type { PlayableTrack } from '@/lib/types';
import type { Locale } from '@/i18n/config';

type Row = PlayableTrack & { plays?: number; tool_slug?: string; extra?: string };

/** Numbered rows, like an album or chart view. */
export function TrackList({ tracks, locale, showRank = true }: { tracks: Row[]; locale: Locale; showRank?: boolean }) {
  const p = usePlayer();
  return (
    <ol className="divide-y divide-white/5">
      {tracks.map((t, i) => {
        const active = p.current?.id === t.id;
        return (
          <li key={t.id} className="group grid grid-cols-[2rem_1fr_auto_auto] items-center gap-3 rounded px-2 py-2 hover:bg-white/5">
            <button
              onClick={() => (active ? p.toggle() : p.playTrack(t, tracks))}
              className="grid size-8 place-items-center text-sm tabular-nums text-white/50"
              aria-label="Play"
            >
              <span className={`group-hover:hidden ${active ? 'text-emerald-400' : ''}`}>{showRank ? i + 1 : '•'}</span>
              <span className="hidden group-hover:block">{active && p.playing ? <Pause size={16} /> : <Play size={16} />}</span>
            </button>
            <div className="flex min-w-0 items-center gap-3">
              <Cover url={t.cover_url} size={40} seed={t.title} />
              <div className="min-w-0">
                <Link
                  href={`/${locale}/artist/${t.artist_slug}/${t.slug}`}
                  dir="auto" className={`block truncate font-medium hover:underline ${active ? 'text-emerald-400' : ''}`}
                >
                  {t.title}
                </Link>
                <Link href={`/${locale}/artist/${t.artist_slug}`} dir="auto" className="block truncate text-sm text-white/60 hover:underline">
                  {t.artist_name}
                </Link>
              </div>
            </div>
            <span className="text-sm tabular-nums text-white/50">
              {t.extra ?? (typeof t.plays === 'number' ? compact(t.plays, locale) : '')}
            </span>
            <span className="w-12 text-end text-sm tabular-nums text-white/50">{duration(t.duration_seconds)}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Square cards in a horizontal shelf. */
export function TrackShelf({ tracks, locale }: { tracks: Row[]; locale: Locale }) {
  const p = usePlayer();
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
      {tracks.map((t) => (
        <div key={t.id} className="group rounded-lg bg-white/[0.03] p-3 transition hover:bg-white/[0.07]">
          <div className="relative">
            <Cover url={t.cover_url} size={400} seed={t.title} className="!h-auto !w-full aspect-square" />
            <button
              onClick={() => p.playTrack(t, tracks)}
              aria-label="Play"
              className="absolute bottom-2 end-2 grid size-11 translate-y-2 place-items-center rounded-full bg-emerald-400 text-black opacity-0 shadow-lg transition group-hover:translate-y-0 group-hover:opacity-100"
            >
              {p.current?.id === t.id && p.playing ? <Pause size={18} /> : <Play size={18} />}
            </button>
          </div>
          <Link href={`/${locale}/artist/${t.artist_slug}/${t.slug}`} dir="auto" className="mt-3 block truncate font-medium hover:underline">
            {t.title}
          </Link>
          <Link href={`/${locale}/artist/${t.artist_slug}`} dir="auto" className="block truncate text-sm text-white/60 hover:underline">
            {t.artist_name}
          </Link>
        </div>
      ))}
    </div>
  );
}

export function PlayButton({ track, queue, label }: { track: PlayableTrack; queue?: PlayableTrack[]; label: string }) {
  const p = usePlayer();
  const active = p.current?.id === track.id && p.playing;
  return (
    <button
      onClick={() => (p.current?.id === track.id ? p.toggle() : p.playTrack(track, queue ?? [track]))}
      className="grid size-14 place-items-center rounded-full bg-emerald-400 text-black shadow-lg transition hover:scale-105"
      aria-label={label}
    >
      {active ? <Pause size={24} /> : <Play size={24} className="translate-x-0.5" />}
    </button>
  );
}
