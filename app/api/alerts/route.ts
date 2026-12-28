// POST /api/alerts — crea una alerta de propiedades (doble opt-in).
// 1) INSERT en property_alerts (status pending, tokens de servidor)
// 2) Email de confirmación con enlace /api/alerts/confirm?token=...
// 3) También crea un lead (lead_type=alert) para que el equipo pueda llamar.
import { NextRequest, NextResponse } from "next/server";
import { randomUUID, createHash } from "crypto";
import type { z } from "zod";
import { AlertSchema } from "@/lib/lead-schema";
import { getServerSupabase } from "@/lib/supabase-admin";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://nakmarealty.com";

const mem = new Map<string, { count: number; reset: number }>();
function limited(ip: string): boolean {
  const now = Date.now();
  const cur = mem.get(ip);
  if (!cur || cur.reset < now) {
    mem.set(ip, { count: 1, reset: now + 600_000 });
    return false;
  }
  cur.count++;
  return cur.count > 6;
}

async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.LEADS_FROM_EMAIL || "NAKMA Realty <notificaciones@nakmarealty.com>",
        to: [to],
        subject,
        html,
      }),
    });
    return r.ok;
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  let data: z.infer<typeof AlertSchema>;
  try {
    const result = AlertSchema.safeParse(await req.json());
    if (!result.success) {
      return NextResponse.json(
        { ok: false, error: "validation", issues: result.error.flatten().fieldErrors },
        { status: 400 }
      );
    }
    data = result.data;
  } catch {
    return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 });
  }

  if (data.website && data.website.length > 0) return NextResponse.json({ ok: true });

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "0.0.0.0";
  if (limited(ip)) {
    return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
  }

  const sb = getServerSupabase();
  if (!sb) return NextResponse.json({ ok: false, error: "unavailable" }, { status: 503 });

  const confirm_token = randomUUID().replace(/-/g, "");
  const unsubscribe_token = randomUUID().replace(/-/g, "");

  // Id generado aquí: no se pide la fila de vuelta (SELECT es solo-staff).
  const alertId = randomUUID();
  const { error } = await sb
    .from("property_alerts")
    .insert({
      id: alertId,
      email: data.email,
      name: data.name ?? null,
      phone: data.phone ?? null,
      language: data.language,
      zones: data.zones,
      types: data.types,
      min_price: data.min_price ?? null,
      max_price: data.max_price ?? null,
      bedrooms_min: data.bedrooms_min ?? null,
      status: "pending",
      confirm_token,
      unsubscribe_token,
      consent_at: new Date().toISOString(),
      consent_text_version: data.consent_text_version,
      utm_source: data.utm_source ?? null,
      utm_medium: data.utm_medium ?? null,
      utm_campaign: data.utm_campaign ?? null,
      utm_term: data.utm_term ?? null,
      utm_content: data.utm_content ?? null,
      referrer: data.referrer ?? null,
      landing_page: data.landing_page ?? null,
    });

  if (error) {
    console.error("POST /api/alerts insert:", error.message);
    return NextResponse.json({ ok: false, error: "db" }, { status: 500 });
  }

  // Lead paralelo para seguimiento comercial (best-effort).
  const ipHash = createHash("sha256").update(`nakma:${ip}`).digest("hex").slice(0, 32);
  void sb
    .from("leads")
    .insert({
      lead_type: "alert",
      source: "alert",
      name: data.name ?? data.email.split("@")[0],
      email: data.email,
      phone: data.phone ?? null,
      whatsapp: data.phone ?? null,
      lang: data.language,
      visitor_id: data.visitor_id ?? null,
      utm_source: data.utm_source ?? null,
      utm_medium: data.utm_medium ?? null,
      utm_campaign: data.utm_campaign ?? null,
      referrer: data.referrer ?? null,
      landing_page: data.landing_page ?? null,
      ip_hash: ipHash,
      consent_at: new Date().toISOString(),
      consent_text_version: data.consent_text_version,
      event_id: data.event_id ?? null,
      payload: {
        zones: data.zones,
        types: data.types,
        min_price: data.min_price ?? null,
        max_price: data.max_price ?? null,
        bedrooms_min: data.bedrooms_min ?? null,
        alert_id: alertId,
      },
    })
    .then(() => {});

  // Email de confirmación (doble opt-in)
  const confirmUrl = `${SITE_URL}/api/alerts/confirm?token=${confirm_token}`;
  const es = data.language === "es";
  const html = `<div style="font-family:Georgia,serif;max-width:560px;margin:0 auto;border:1px solid #e6ddc9;border-radius:12px;overflow:hidden">
<div style="background:#132a20;color:#fff;padding:18px 24px"><strong style="letter-spacing:3px">NAKMA</strong> <span style="color:#d7b56d;font-size:12px;letter-spacing:2px">REALTY</span></div>
<div style="padding:24px;color:#163126">
<h2 style="margin:0 0 12px">${es ? "Confirme su alerta de propiedades" : "Confirm your property alert"}</h2>
<p style="margin:0 0 16px">${
    es
      ? "Toque el botón para empezar a recibir propiedades nuevas que calcen con su búsqueda. Si usted no pidió esta alerta, ignore este correo."
      : "Tap the button to start receiving new properties that match your search. If you didn't request this alert, just ignore this email."
  }</p>
<p style="margin:0"><a href="${confirmUrl}" style="background:#8b6d3b;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none">${
    es ? "Confirmar alerta" : "Confirm alert"
  }</a></p>
<p style="margin:20px 0 0;font-size:12px;color:#5d7268">NAKMA Realty · Costa Rica · info@nakmarealty.com</p>
</div></div>`;

  const emailed = await sendEmail(
    data.email,
    es ? "Confirme su alerta de propiedades — NAKMA Realty" : "Confirm your property alert — NAKMA Realty",
    html
  );

  return NextResponse.json({ ok: true, alert_id: alertId, confirmation_sent: emailed });
}
