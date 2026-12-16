// Supabase key names changed: the Vercel integration now sets *_PUBLISHABLE_KEY / SUPABASE_SECRET_KEY,
// older projects use *_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY. Accept both.
// NEXT_PUBLIC_* values must be referenced literally so Next.js can inline them for the browser.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const SUPABASE_PUBLIC_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
