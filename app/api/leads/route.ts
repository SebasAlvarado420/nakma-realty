// POST /api/leads — captura de leads de TODO el sitio (formularios de ficha,
// contacto, zonas, agendar visita, vendedores, calculadora, alertas).
//
// Flujo al guardar:
//   1) INSERT en `leads` (dispara la Edge Function `notify`: push al equipo).
//   2) Correo al equipo (LEADS_NOTIFY_EMAILS) vía Resend.
//   3) Autorespuesta inmediata al lead en su idioma.
//   4) POST al webhook LEADS_WEBHOOK_URL (N8N) — omitido sin error si falta.
//   5) Eventos de servidor: Meta CAPI + GA4 Measurement Protocol con el
//      mismo event_id del cliente (deduplicación).
// Todo lo accesorio (correo/webhook/eventos) es best-effort: el lead JAMÁS
// se pierde porque falle un tercero.

import { NextRequest, NextResponse } from "next/server";
import { createHash, randomUUID } from "crypto";
import type { z } from "zod";
import { LeadSchema } from "@/lib/lead-schema";
import { getServerSupabase } from "@/lib/supabase-admin";
import { sendMetaServerEvent } from "@/lib/meta-capi";
import { sendGa4ServerEvent } from "@/lib/ga4-server";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://nakmarealty.com";
const WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "50686060252";

/* ----------------------------- rate limit ----------------------------- */

const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL;
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;
const WINDOW_S = 600; // 10 min
const MAX_PER_WINDOW = 8;

// Fallback en memoria (por instancia serverless; suficiente contra abuso simple)
const mem = new Map<string, { count: number; reset: number }>();

async function rateLimited(ip: string): Promise<boolean> {
  if (UPSTASH_URL && UPSTASH_TOKEN) {
    try {
      const key = `nakma:leads:${ip}`;
      const r = await fetch(`${UPSTASH_URL}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${UPSTASH_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["INCR", key],
          ["EXPIRE", key, String(WINDOW_S), "NX"],
        ]),
      });
      if (r.ok) {
        const out = (await r.json()) as Array<{ result: number }>;
        return (out?.[0]?.result ?? 0) > MAX_PER_WINDOW;
      }
    } catch {
      /* cae al limitador en memoria */
    }
  }
  const now = Date.now();
  const cur = mem.get(ip);
  if (!cur || cur.reset < now) {
    mem.set(ip, { count: 1, reset: now + WINDOW_S * 1000 });
    return false;
  }
  cur.count++;
  return cur.count > MAX_PER_WINDOW;
}

/* ------------------------------- correos ------------------------------ */

const LABELS: Record<string, string> = {
  buyer: "Comprador",
  seller: "Vendedor",
  contact: "Contacto",
  alert: "Alerta de propiedades",
  schedule: "Visita / videollamada",
};

function esc(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function brandWrap(inner: string): string {
  return `<div style="font-family:Georgia,serif;max-width:560px;margin:0 auto;border:1px solid #e6ddc9;border-radius:12px;overflow:hidden">
<div style="background:#132a20;color:#fff;padding:18px 24px"><strong style="letter-spacing:3px">NAKMA</strong> <span style="color:#d7b56d;font-size:12px;letter-spacing:2px">REALTY</span></div>
<div style="padding:24px;color:#163126">${inner}</div></div>`;
}

async function sendEmail(to: string[], subject: string, html: string, replyTo?: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key || to.length === 0) return false;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.LEADS_FROM_EMAIL || "NAKMA Realty <notificaciones@nakmarealty.com>",
        to,
        subject,
        html,
        ...(replyTo ? { reply_to: replyTo } : {}),
      }),
    });
    return r.ok;
  } catch {
    return false;
  }
}

type Lead = z.infer<typeof LeadSchema> & { id?: string };

function teamEmailHtml(l: Lead, leadId: string): string {
  const row = (k: string, v: unknown) =>
    v ? `<p style="margin:4px 0"><strong>${k}:</strong> ${esc(v)}</p>` : "";
  const propLink = l.property_slug
    ? `<p style="margin:12px 0 0"><a href="${SITE_URL}/listings/${esc(l.property_slug)}" style="color:#8b6d3b">Ver la propiedad</a></p>`
    : "";
  return brandWrap(`
<h2 style="margin:0 0 12px">🔥 Nuevo lead: ${esc(LABELS[l.lead_type] ?? l.lead_type)}</h2>
${row("Nombre", l.name)}
${row("Email", l.email)}
${row("Teléfono", l.phone)}
${row("WhatsApp", l.whatsapp)}
${row("Propiedad", [l.property_code, l.property_title].filter(Boolean).join(" — "))}
${row("Presupuesto", l.budget_range)}
${row("Plazo", l.timeline)}
${row("Pago", l.payment)}
${row("Propósito", l.purpose)}
${row("Mensaje", l.message)}
${row("Idioma", l.language)}
${row("Fuente", l.source)}
${row("Campaña", [l.utm_source, l.utm_medium, l.utm_campaign].filter(Boolean).join(" / "))}
${propLink}
<p style="margin:16px 0 0"><a href="${SITE_URL}/admin/leads" style="background:#8b6d3b;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Abrir en el panel</a></p>
<p style="margin:12px 0 0;font-size:11px;color:#5d7268">ID: ${esc(leadId)}</p>`);
}

function autoReplyHtml(l: Lead): { subject: string; html: string } {
  const prop = l.property_title
    ? `${l.property_code ? `${l.property_code} — ` : ""}${l.property_title}`
    : null;
  const waText = encodeURIComponent(
    l.language === "es"
      ? `Hola, soy ${l.name}. Acabo de escribirles por el sitio web${prop ? ` sobre ${prop}` : ""}.`
      : `Hi, I'm ${l.name}. I just reached out through your website${prop ? ` about ${prop}` : ""}.`
  );
  const wa = `https://wa.me/${WHATSAPP}?text=${waText}`;
  const booking = process.env.NEXT_PUBLIC_BOOKING_URL;

  if (l.language === "es") {
    return {
      subject: "Recibimos su consulta — NAKMA Realty",
      html: brandWrap(`
<h2 style="margin:0 0 12px">¡Gracias, ${esc(l.name)}!</h2>
<p style="margin:0 0 8px">Recibimos su consulta${prop ? ` sobre <strong>${esc(prop)}</strong>` : ""} y un asesor le responderá en minutos dentro de horario hábil.</p>
${prop && l.property_slug ? `<p style="margin:8px 0"><a href="${SITE_URL}/listings/${esc(l.property_slug)}" style="color:#8b6d3b">Volver a ver la propiedad</a></p>` : ""}
<p style="margin:16px 0 0"><a href="${wa}" style="background:#25d366;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Escribir por WhatsApp ahora</a></p>
${booking ? `<p style="margin:12px 0 0"><a href="${esc(booking)}" style="color:#8b6d3b">Agendar una visita o videollamada</a></p>` : ""}
<p style="margin:20px 0 0;font-size:12px;color:#5d7268">NAKMA Realty · Costa Rica · info@nakmarealty.com</p>`),
    };
  }
  return {
    subject: "We received your inquiry — NAKMA Realty",
    html: brandWrap(`
<h2 style="margin:0 0 12px">Thank you, ${esc(l.name)}!</h2>
<p style="margin:0 0 8px">We received your inquiry${prop ? ` about <strong>${esc(prop)}</strong>` : ""} and an advisor will get back to you within minutes during business hours.</p>
${prop && l.property_slug ? `<p style="margin:8px 0"><a href="${SITE_URL}/listings/${esc(l.property_slug)}" style="color:#8b6d3b">View the property again</a></p>` : ""}
<p style="margin:16px 0 0"><a href="${wa}" style="background:#25d366;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Chat on WhatsApp now</a></p>
${booking ? `<p style="margin:12px 0 0"><a href="${esc(booking)}" style="color:#8b6d3b">Schedule a visit or video call</a></p>` : ""}
<p style="margin:20px 0 0;font-size:12px;color:#5d7268">NAKMA Realty · Costa Rica · info@nakmarealty.com</p>`),
  };
}

/* -------------------------------- handler ----------------------------- */

export async function POST(req: NextRequest) {
  let parsed: z.infer<typeof LeadSchema>;
  try {
    const json = await req.json();
    const result = LeadSchema.safeParse(json);
    if (!result.success) {
      return NextResponse.json(
        { ok: false, error: "validation", issues: result.error.flatten().fieldErrors },
        { status: 400 }
      );
    }
    parsed = result.data;
  } catch {
    return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 });
  }

  // Honeypot lleno → respondemos OK sin guardar (no le avisamos al bot).
  if (parsed.website && parsed.website.length > 0) {
    return NextResponse.json({ ok: true });
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "0.0.0.0";
  if (await rateLimited(ip)) {
    return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
  }

  const sb = getServerSupabase();
  if (!sb) {
    return NextResponse.json({ ok: false, error: "unavailable" }, { status: 503 });
  }

  const userAgent = (req.headers.get("user-agent") || "").slice(0, 300);
  const country =
    req.headers.get("x-vercel-ip-country") || req.headers.get("cf-ipcountry") || null;
  const ipHash = createHash("sha256").update(`nakma:${ip}`).digest("hex").slice(0, 32);

  // El id se genera aquí (no se pide la fila de vuelta: la política de
  // lectura de leads es solo-staff y un SELECT post-insert anónimo falla).
  const leadId = randomUUID();
  const { error } = await sb
    .from("leads")
    .insert({
      id: leadId,
      lead_type: parsed.lead_type,
      source: parsed.source,
      name: parsed.name,
      email: parsed.email,
      phone: parsed.phone ?? null,
      whatsapp: parsed.whatsapp ?? parsed.phone ?? null,
      message: parsed.message ?? null,
      property_code: parsed.property_code ?? null,
      property_title: parsed.property_title ?? null,
      property_slug: parsed.property_slug ?? null,
      budget_range: parsed.budget_range ?? null,
      timeline: parsed.timeline ?? null,
      payment: parsed.payment ?? null,
      purpose: parsed.purpose ?? null,
      lang: parsed.language,
      country,
      visitor_id: parsed.visitor_id ?? null,
      utm_source: parsed.utm_source ?? null,
      utm_medium: parsed.utm_medium ?? null,
      utm_campaign: parsed.utm_campaign ?? null,
      utm_term: parsed.utm_term ?? null,
      utm_content: parsed.utm_content ?? null,
      gclid: parsed.gclid ?? null,
      fbclid: parsed.fbclid ?? null,
      referrer: parsed.referrer ?? null,
      landing_page: parsed.landing_page ?? null,
      page_url: parsed.page_url ?? null,
      ip_hash: ipHash,
      user_agent: userAgent,
      consent_at: new Date().toISOString(),
      consent_text_version: parsed.consent_text_version,
      event_id: parsed.event_id ?? null,
      payload: parsed.payload ?? null,
    });

  if (error) {
    console.error("POST /api/leads insert:", error.message);
    return NextResponse.json({ ok: false, error: "db" }, { status: 500 });
  }

  // Historial
  void sb
    .from("lead_events")
    .insert({ lead_id: leadId, type: "created", payload: { source: parsed.source } })
    .then(() => {});

  // 1) Correo al equipo  2) Autorespuesta  3) Webhook  4) CAPI + GA4
  const notifyTo = (process.env.LEADS_NOTIFY_EMAILS || "info@nakmarealty.com")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const auto = autoReplyHtml(parsed);
  const eventId = parsed.event_id || `srv-${leadId}`;
  // Cookie espejo del banner: los eventos publicitarios de servidor (CAPI /
  // GA4 MP) solo se mandan si el visitante aceptó las cookies de medición.
  const marketingConsent = req.cookies.get("nakma_consent")?.value === "granted";

  const results = await Promise.allSettled([
    sendEmail(
      notifyTo,
      `Nuevo lead (${LABELS[parsed.lead_type] ?? parsed.lead_type}): ${parsed.name}`,
      teamEmailHtml(parsed, leadId),
      parsed.email
    ),
    sendEmail([parsed.email], auto.subject, auto.html),
    (async () => {
      const hook = process.env.LEADS_WEBHOOK_URL;
      if (!hook) return false;
      const r = await fetch(hook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "lead.created", lead_id: leadId, lead: parsed }),
      });
      return r.ok;
    })(),
    // Aviso operativo al equipo (N8N → WhatsApp del agente); opcional.
    (async () => {
      const hook = process.env.ADMIN_NOTIFY_WEBHOOK_URL;
      if (!hook) return false;
      const r = await fetch(hook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: "lead.created",
          lead_id: leadId,
          lead_type: parsed.lead_type,
          name: parsed.name,
          property: [parsed.property_code, parsed.property_title].filter(Boolean).join(" — ") || null,
          whatsapp: parsed.whatsapp ?? parsed.phone ?? null,
          source: parsed.source,
        }),
      });
      return r.ok;
    })(),
    !marketingConsent
      ? Promise.resolve(false)
      : sendMetaServerEvent({
      eventName: parsed.lead_type === "schedule" ? "Schedule" : "Lead",
      eventId,
      eventSourceUrl: parsed.page_url ? `${SITE_URL}${parsed.page_url}` : SITE_URL,
      email: parsed.email,
      phone: parsed.whatsapp ?? parsed.phone ?? null,
      fbp: parsed.fbp ?? null,
      fbc: parsed.fbc ?? null,
      clientIp: ip,
      userAgent,
      customData: {
        lead_type: parsed.lead_type,
        source: parsed.source,
        property_id: parsed.property_code ?? undefined,
      },
    }),
    !marketingConsent
      ? Promise.resolve(false)
      : sendGa4ServerEvent({
      clientId: parsed.visitor_id ?? null,
      name: "lead_submit_server",
      params: {
        event_id: eventId,
        lead_type: parsed.lead_type,
        source: parsed.source,
        property_id: parsed.property_code ?? undefined,
      },
    }),
  ]);

  const [teamMail, autoMail] = results.map(
    (r) => r.status === "fulfilled" && r.value === true
  );

  return NextResponse.json({ ok: true, lead_id: leadId, emailed: teamMail, auto_replied: autoMail });
}
