import type { Dictionary } from '@/i18n/dictionaries';
import type { Maker, PublicTrack } from '@/lib/types';

const PARTS = ['vocals', 'lyrics', 'instruments', 'production', 'composition', 'mastering'] as const;

/** The attribution matrix: which parts of the track were made by AI and which by a person. */
export function Attribution({ track, t }: { track: PublicTrack; t: Dictionary }) {
  const label = (m: Maker) => (m === 'ai' ? t.track.ai : m === 'human' ? t.track.human : t.track.none);
  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-white/50">{t.track.attribution}</h2>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {PARTS.map((p) => {
          const m = track[`made_${p}`] as Maker;
          return (
            <div key={p} className="flex items-center justify-between rounded-md bg-white/5 px-3 py-2 text-sm">
              <dt className="text-white/70">{t.track.parts[p]}</dt>
              <dd
                className={`rounded px-2 py-0.5 text-xs font-semibold ${
                  m === 'ai' ? 'bg-emerald-400/15 text-emerald-300' : m === 'human' ? 'bg-amber-400/15 text-amber-200' : 'text-white/40'
                }`}
              >
                {label(m)}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

export function SetupNotice({ t }: { t: Dictionary }) {
  return (
    <div className="rounded-lg border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-100">
      <div className="font-semibold">{t.setup.title}</div>
      <p className="mt-1 text-amber-100/80">{t.setup.body}</p>
    </div>
  );
}
