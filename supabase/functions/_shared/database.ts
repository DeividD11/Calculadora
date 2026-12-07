import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.95.0';

let client: SupabaseClient | null = null;
function readDefaultSecretKey(): string | null {
  const named = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (named) {
    try {
      const keys = JSON.parse(named) as Record<string, unknown>;
      if (typeof keys.default === 'string' && keys.default.startsWith('sb_secret_')) return keys.default;
    } catch {
      throw new Error('SUPABASE_SECRET_KEYS no contiene un objeto JSON válido.');
    }
  }
  return Deno.env.get('SUPABASE_SECRET_KEY') || Deno.env.get('APP_SERVICE_ROLE_KEY') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || null;
}

export function database(): SupabaseClient {
  if (client) return client;
  const url = Deno.env.get('SUPABASE_URL');
  const key = readDefaultSecretKey();
  if (!url || !key) throw new Error('Faltan SUPABASE_URL y una clave privilegiada de servidor (SUPABASE_SECRET_KEYS/default o APP_SERVICE_ROLE_KEY).');
  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { 'X-Application-Name': 'calculadora-edge-api' } },
  });
  return client;
}
