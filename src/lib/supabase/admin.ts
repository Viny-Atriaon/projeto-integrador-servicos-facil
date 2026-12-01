import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';

/**
 * Client com SERVICE_ROLE — BYPASS de RLS.
 *
 * ⚠️ USAR COM EXTREMO CUIDADO:
 *   - Apenas em código server-side
 *   - Apenas para operações administrativas verificadas
 *   - NUNCA expor a key no client
 *   - SEMPRE validar permissões manualmente antes de usar
 *
 * Casos de uso válidos:
 *   - Job de processamento batch
 *   - Webhooks de gateway de pagamento
 *   - Operações de admin verificadas via session
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error('Missing Supabase admin credentials');
  }

  return createSupabaseClient<Database>(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
