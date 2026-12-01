import { createBrowserClient } from '@supabase/ssr';
import type { Database } from '@/types/database';

/** Client browser-side — usa anon key, sujeito a RLS */
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce', // mais seguro que implicit flow
      },
    }
  );
}
