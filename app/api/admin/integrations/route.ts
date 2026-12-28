// GET /api/admin/integrations — estado de las integraciones del sitio.
// Devuelve SOLO booleanos (si la variable de entorno existe o no), nunca
// los valores. Autenticación: Authorization: Bearer <access_token de
// Supabase> de una cuenta con rol owner o admin (mismo patrón que
// /api/prospects/approve).
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export type IntegrationsStatus = {
  gtm: boolean;
  ga4: boolean;
  ga4_data_api: boolean;
  meta_pixel: boolean;
  meta_capi: boolean;
  meta_ads: boolean;
  resend: boolean;
  webhook_n8n: boolean;
  booking: boolean;
  radar_key: boolean;
  service_role: boolean;
  cron: boolean;
  gsc: boolean;
};

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhpcW1vd2FwYmRhc3BjeGdvZHV2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA0NTI3NjEsImV4cCI6MjA5NjAyODc2MX0.0Li8kgIjsofQrrSpexu3v2Z-De8gFHrGbyyNmofiyt8";

function has(name: string): boolean {
  const v = process.env[name];
  return typeof v === "string" && v.trim().length > 0;
}

export async function GET(req: NextRequest) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token || !URL_) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  // Verificar que quien llama es staff real (token de sesión del panel).
  const authed = createClient(URL_, ANON, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userErr } = await authed.auth.getUser(token);
  const userId = userData?.user?.id;
  if (userErr || !userId) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const { data: profile } = await authed
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .single();
  const role = profile?.role as string | undefined;
  if (!role || !["owner", "admin"].includes(role)) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const status: IntegrationsStatus = {
    gtm: has("NEXT_PUBLIC_GTM_ID"),
    ga4: has("NEXT_PUBLIC_GA4_ID") && has("GA4_API_SECRET"),
    ga4_data_api: has("GA4_PROPERTY_ID") && has("GOOGLE_SERVICE_ACCOUNT_JSON"),
    meta_pixel: has("NEXT_PUBLIC_META_PIXEL_ID"),
    meta_capi: has("META_CAPI_TOKEN"),
    meta_ads: has("META_AD_ACCOUNT_ID") && has("META_ADS_TOKEN"),
    resend: has("RESEND_API_KEY"),
    webhook_n8n: has("LEADS_WEBHOOK_URL"),
    booking: has("NEXT_PUBLIC_BOOKING_URL"),
    radar_key: has("RADAR_API_KEY"),
    service_role: has("SUPABASE_SERVICE_ROLE_KEY"),
    cron: has("CRON_SECRET"),
    gsc: has("NEXT_PUBLIC_GSC_VERIFICATION"),
  };

  return NextResponse.json({ ok: true, integrations: status });
}
