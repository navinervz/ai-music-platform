'use client';
import { use, useState } from 'react';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { getDictionary } from '@/i18n/dictionaries';
import { isLocale } from '@/i18n/config';

export default function Login({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = use(params);
  const locale = isLocale(raw) ? raw : 'en';
  const t = getDictionary(locale);
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sb = getBrowserSupabase();
    if (!sb) return;
    setState('sending');
    const { error } = await sb.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${location.origin}/auth/callback?next=/${locale}/studio` },
    });
    if (error) {
      setError(error.message);
      setState('error');
    } else setState('sent');
  };

  return (
    <div className="mx-auto mt-16 max-w-sm">
      <h1 className="mb-6 text-3xl font-bold">{t.auth.title}</h1>
      {state === 'sent' ? (
        <p className="rounded-md bg-emerald-400/10 p-4 text-emerald-200">{t.auth.sent}</p>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-3">
          <label className="label" htmlFor="email">
            {t.auth.email}
          </label>
          <input id="email" type="email" required dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} className="field" />
          <button disabled={state === 'sending'} className="rounded-full bg-emerald-400 py-3 font-semibold text-black disabled:opacity-50">
            {t.auth.send}
          </button>
          {state === 'error' && <p className="text-sm text-red-400">{error}</p>}
        </form>
      )}
    </div>
  );
}
