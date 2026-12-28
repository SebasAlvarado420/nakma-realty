// POST /api/prospects/approve — acción del panel sobre una candidata del radar.
// body: { id, action: 'approved' | 'rejected', rejected_reason? }
// Autenticación: Authorization: Bearer <access_token de Supabase del staff>.
// Al aprobar: cambia el status, registra el evento, crea el lead seller/radar
// (sin autorespuesta: aún no hay contacto) y dispara LEADS_WEBHOOK_URL.
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

const Body = z.object({
  id: z.string().uuid(),
  action: z.enum(["approved", "rejected"]),
  rejected_reason: z.string().max(200).optional().nullable(),
});

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhpcW1vd2FwYmRhc3BjeGdvZHV2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA0NTI3NjEsImV4cCI6MjA5NjAyODc2MX0.0Li8kgIjsofQrrSpexu3v2Z-De8gFHrGbyyNmofiyt8";

export async function POST(req: NextRequest) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token || !URL_) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  let body: z.infer<typeof Body>;
  try {
    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "validation" }, { status: 400 });
    }
    body = parsed.data;
  } catch {
    return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 });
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
    .select("role, full_name")
    .eq("id", userId)
    .single();
  const role = profile?.role as string | undefined;
  if (!role || role === "pending") {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  // Las escrituras corren con el cliente del usuario (RLS staff) para
  // conservar la auditoría; el webhook/lead usa lo mismo (insert público).
  const { data: prop, error: propErr } = await authed
    .from("prospect_properties")
    .select("id, title, source_url, zone, price_usd, property_type, advertiser_name, status")
    .eq("id", body.id)
    .single();
  if (propErr || !prop) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }

  const { error: updErr } = await authed
    .from("prospect_properties")
    .update({
      status: body.action,
      rejected_reason: body.action === "rejected" ? (body.rejected_reason ?? null) : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", body.id);
  if (updErr) {
    return NextResponse.json({ ok: false, error: updErr.message }, { status: 500 });
  }

  void authed
    .from("prospect_events")
    .insert({
      prospect_property_id: body.id,
      type: body.action,
      payload: body.action === "rejected" ? { reason: body.rejected_reason ?? null } : null,
      actor: userId,
    })
    .then(() => {});

  let leadId: string | null = null;
  if (body.action === "approved") {
    // Lead seller/radar — sin autorespuesta (aún no hay contacto del dueño).
    leadId = randomUUID();
    const message = [
      `Candidata aprobada del radar: ${prop.title ?? "(sin título)"}`,
      prop.source_url ? `Anuncio: ${prop.source_url}` : null,
      prop.zone ? `Zona: ${prop.zone}` : null,
      prop.price_usd ? `Precio publicado: $${Number(prop.price_usd).toLocaleString("en-US")}` : null,
    ]
      .filter(Boolean)
      .join("\n");

    const { error: leadErr } = await authed.from("leads").insert({
      id: leadId,
      lead_type: "seller",
      source: "radar",
      name: prop.advertiser_name || "Propietario (radar)",
      email: null,
      message,
      lang: "es",
      payload: { prospect_property_id: body.id, zone: prop.zone, property_type: prop.property_type },
    });
    if (leadErr) {
      // El estado ya cambió; el lead se puede recrear desde el panel.
      console.error("approve->lead:", leadErr.message);
      leadId = null;
    }

    const hook = process.env.LEADS_WEBHOOK_URL;
    if (hook) {
      void fetch(hook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: "prospect.approved",
          prospect_property_id: body.id,
          lead_id: leadId,
          prospect: prop,
        }),
      }).catch(() => {});
    }
  }

  return NextResponse.json({ ok: true, lead_id: leadId });
}
