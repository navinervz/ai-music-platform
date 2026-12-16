'use client';
import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_PUBLIC_KEY, SUPABASE_URL } from './env';

let client: SupabaseClient | null = null;

export function getBrowserSupabase(): SupabaseClient | null {
  const url = SUPABASE_URL;
  const key = SUPABASE_PUBLIC_KEY;
  if (!url || !key) return null;
  if (!client) client = createBrowserClient(url, key);
  return client;
}

/** Stable random id for signed-out listeners, used only for play de-duplication. */
export function getAnonId(): string {
  const k = 'aimp_anon_id';
  try {
    let v = localStorage.getItem(k);
    if (!v) {
      v = crypto.randomUUID();
      localStorage.setItem(k, v);
    }
    return v;
  } catch {
    return crypto.randomUUID();
  }
}
