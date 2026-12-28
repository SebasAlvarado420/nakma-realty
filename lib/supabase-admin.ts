// Cliente de Supabase SOLO para servidor (Route Handlers).
// Con SUPABASE_SERVICE_ROLE_KEY usa service_role (ignora RLS); sin ella cae
// al cliente anon compartido para no romper la captura de leads existente
// (la tabla leads tiene política de INSERT anónimo desde el día uno).
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabase as anonClient } from "@/lib/supabase";

let cached: SupabaseClient | null | undefined;

export function getServerSupabase(): SupabaseClient | null {
  if (cached !== undefined) return cached;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && serviceKey) {
    cached = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  } else {
    cached = anonClient;
  }
  return cached;
}
