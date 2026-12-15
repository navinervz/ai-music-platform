'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { getAnonId, getBrowserSupabase } from '@/lib/supabase/client';
import type { PlayableTrack } from '@/lib/types';

interface PlayerState {
  current: PlayableTrack | null;
  queue: PlayableTrack[];
  playing: boolean;
  position: number;
  duration: number;
  volume: number;
  playTrack: (t: PlayableTrack, queue?: PlayableTrack[]) => void;
  toggle: () => void;
  next: () => void;
  prev: () => void;
  seek: (s: number) => void;
  setVolume: (v: number) => void;
}

const Ctx = createContext<PlayerState | null>(null);
export const usePlayer = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('usePlayer outside PlayerProvider');
  return c;
};

/**
 * Plays audio and reports listening to the server.
 * The server decides whether a play counts; this side only reports real
 * listening time (seeking does not add time).
 */
export function PlayerProvider({ children, minPlaySeconds }: { children: React.ReactNode; minPlaySeconds: number }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [current, setCurrent] = useState<PlayableTrack | null>(null);
  const [queue, setQueue] = useState<PlayableTrack[]>([]);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVol] = useState(0.9);

  // listening session bookkeeping
  const session = useRef<{ id: string | null; listened: number; lastTime: number; reported: boolean }>({
    id: null,
    listened: 0,
    lastTime: 0,
    reported: false,
  });

  useEffect(() => {
    const a = new Audio();
    a.preload = 'auto';
    audio.current = a;
    return () => a.pause();
  }, []);

  const report = useCallback(async () => {
    const s = session.current;
    const sb = getBrowserSupabase();
    if (!sb || !s.id || s.reported) return;
    s.reported = true;
    await sb.rpc('complete_play', {
      p_session_id: s.id,
      p_listened_seconds: Math.floor(s.listened),
      p_anon_id: getAnonId(),
    });
  }, []);

  const load = useCallback(async (t: PlayableTrack) => {
    const a = audio.current;
    if (!a) return;
    setCurrent(t);
    setPosition(0);
    session.current = { id: null, listened: 0, lastTime: 0, reported: false };
    const res = await fetch(`/api/stream/${t.id}`);
    if (!res.ok) return;
    const { url } = await res.json();
    a.src = url;
    await a.play().catch(() => undefined);
    const sb = getBrowserSupabase();
    if (sb) {
      const { data } = await sb.rpc('start_play', { p_track_id: t.id, p_anon_id: getAnonId() });
      session.current.id = (data as string) ?? null;
    }
  }, []);

  const playTrack = useCallback(
    (t: PlayableTrack, q?: PlayableTrack[]) => {
      if (q) setQueue(q);
      if (current?.id === t.id) {
        audio.current?.play();
        return;
      }
      void load(t);
    },
    [current, load],
  );

  const next = useCallback(() => {
    if (!current) return;
    const i = queue.findIndex((x) => x.id === current.id);
    if (i >= 0 && i < queue.length - 1) void load(queue[i + 1]);
    else setPlaying(false);
  }, [current, queue, load]);

  const prev = useCallback(() => {
    const a = audio.current;
    if (!a || !current) return;
    if (a.currentTime > 3) {
      a.currentTime = 0;
      return;
    }
    const i = queue.findIndex((x) => x.id === current.id);
    if (i > 0) void load(queue[i - 1]);
  }, [current, queue, load]);

  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    const onTime = () => {
      const s = session.current;
      const delta = a.currentTime - s.lastTime;
      // count only continuous playback; jumps from seeking are ignored
      if (!a.paused && delta > 0 && delta < 1.5) s.listened += delta;
      s.lastTime = a.currentTime;
      setPosition(a.currentTime);
      const threshold = minPlaySeconds === -1 ? Math.max(1, (a.duration || 0) - 2) : minPlaySeconds;
      if (!s.reported && s.id && s.listened >= threshold) void report();
    };
    const onSeek = () => {
      session.current.lastTime = a.currentTime;
    };
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onMeta = () => setDuration(a.duration || 0);
    const onEnd = () => next();
    a.addEventListener('timeupdate', onTime);
    a.addEventListener('seeked', onSeek);
    a.addEventListener('play', onPlay);
    a.addEventListener('pause', onPause);
    a.addEventListener('loadedmetadata', onMeta);
    a.addEventListener('ended', onEnd);
    return () => {
      a.removeEventListener('timeupdate', onTime);
      a.removeEventListener('seeked', onSeek);
      a.removeEventListener('play', onPlay);
      a.removeEventListener('pause', onPause);
      a.removeEventListener('loadedmetadata', onMeta);
      a.removeEventListener('ended', onEnd);
    };
  }, [minPlaySeconds, next, report]);

  // lock-screen / media keys
  useEffect(() => {
    if (!current || !('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: current.title,
      artist: current.artist_name,
      artwork: current.cover_url ? [{ src: current.cover_url, sizes: '512x512' }] : [],
    });
    navigator.mediaSession.setActionHandler('nexttrack', next);
    navigator.mediaSession.setActionHandler('previoustrack', prev);
  }, [current, next, prev]);

  const value: PlayerState = {
    current,
    queue,
    playing,
    position,
    duration,
    volume,
    playTrack,
    toggle: () => {
      const a = audio.current;
      if (!a || !current) return;
      if (a.paused) void a.play();
      else a.pause();
    },
    next,
    prev,
    seek: (s) => {
      if (audio.current) audio.current.currentTime = s;
    },
    setVolume: (v) => {
      setVol(v);
      if (audio.current) audio.current.volume = v;
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
