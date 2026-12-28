// GET /api/cron/alerts — cron diario (vercel.json, 13:00 UTC).
// Busca listings nuevos desde el último envío de cada alerta activa, cruza
// con los criterios y manda hasta 5 propiedades por suscriptor.
// Protegido con CRON_SECRET (Vercel manda Authorization: Bearer <secret>).
// Requiere SUPABASE_SERVICE_ROLE_KEY (la tabla de alertas no es pública).
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { alertMatches } from "@/lib/alert-matching";

export const maxDuration = 60;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://nakmarealty.com";

type AlertRow = {
  id: string;
  email: string;
  name: string | null;
  language: string;
  zones: string[] | null;
  types: string[] | null;
  min_price: number | null;
  max_price: number | null;
  bedrooms_min: number | null;
  last_sent_at: string | null;
  created_at: string;
  unsubscribe_token: string;
};

type PropRow = {
  code: string;
  slug: string;
  title: string;
  location: string | null;
  province: string | null;
  price: string | null;
  image: string | null;
  bedrooms: number | null;
  property_type: string | null;
  created_at: string;
  archived: boolean;
  status: string | null;
};

// La lógica de cruce vive en lib/alert-matching.ts (probada con unit tests).

function emailHtml(a: AlertRow, props: PropRow[]): string {
  const es = a.language === "es";
  const unsub = `${SITE_URL}/api/alerts/unsubscribe?token=${a.unsubscribe_token}`;
  const cards = props
    .map((p) => {
      const url = `${SITE_URL}/listings/${p.slug}?utm_source=alert&utm_medium=email&utm_content=${encodeURIComponent(
        p.code
      )}`;
      return `<a href="${url}" style="display:block;border:1px solid #e6ddc9;border-radius:12px;overflow:hidden;text-decoration:none;color:#163126;margin:0 0 14px">
${p.image ? `<img src="${p.image}" alt="" width="560" style="width:100%;height:220px;object-fit:cover;display:block">` : ""}
<div style="padding:14px 16px">
<p style="margin:0;font-size:16px"><strong>${p.title}</strong></p>
<p style="margin:4px 0 0;color:#5d7268;font-size:13px">${[p.location, p.province].filter(Boolean).join(", ")}</p>
<p style="margin:6px 0 0;color:#8b6d3b;font-size:15px"><strong>${p.price ?? ""}</strong></p>
</div></a>`;
    })
    .join("");
  return `<div style="font-family:Georgia,serif;max-width:600px;margin:0 auto">
<div style="background:#132a20;color:#fff;padding:18px 24px;border-radius:12px 12px 0 0"><strong style="letter-spacing:3px">NAKMA</strong> <span style="color:#d7b56d;font-size:12px;letter-spacing:2px">REALTY</span></div>
<div style="border:1px solid #e6ddc9;border-top:0;border-radius:0 0 12px 12px;padding:24px">
<h2 style="margin:0 0 6px;color:#163126">${es ? "Propiedades nuevas para usted" : "New properties for you"}</h2>
<p style="margin:0 0 18px;color:#5d7268;font-size:14px">${
    es
      ? `Hola${a.name ? ` ${a.name}` : ""}, esto es lo nuevo que calza con su búsqueda:`
      : `Hi${a.name ? ` ${a.name}` : ""}, here's what's new matching your search:`
  }</p>
${cards}
<p style="margin:18px 0 0;font-size:12px;color:#5d7268">${
    es
      ? `¿Ya no quiere recibir estas alertas? <a href="${unsub}" style="color:#8b6d3b">Darse de baja</a>`
      : `Don't want these alerts anymore? <a href="${unsub}" style="color:#8b6d3b">Unsubscribe</a>`
  }</p>
</div></div>`;
}

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 401 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const resendKey = process.env.RESEND_API_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json({
      ok: false,
      error: "missing SUPABASE_SERVICE_ROLE_KEY — el cron necesita service role",
    });
  }
  if (!resendKey) {
    return NextResponse.json({ ok: false, error: "missing RESEND_API_KEY" });
  }

  const sb = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: alerts, error: aErr } = await sb
    .from("property_alerts")
    .select(
      "id,email,name,language,zones,types,min_price,max_price,bedrooms_min,last_sent_at,created_at,unsubscribe_token"
    )
    .eq("status", "active");
  if (aErr) return NextResponse.json({ ok: false, error: aErr.message }, { status: 500 });

  // Trae una sola vez las propiedades de los últimos 8 días (margen sobre el
  // cron diario) y filtra por alerta en memoria.
  const since = new Date(Date.now() - 8 * 86_400_000).toISOString();
  const { data: props, error: pErr } = await sb
    .from("properties")
    .select(
      "code,slug,title,location,province,price,image,bedrooms,property_type,created_at,archived,status"
    )
    .gte("created_at", since)
    .order("created_at", { ascending: false });
  if (pErr) return NextResponse.json({ ok: false, error: pErr.message }, { status: 500 });

  let sent = 0;
  const results: Array<{ alert: string; sent: number }> = [];

  for (const a of (alerts ?? []) as AlertRow[]) {
    const cutoff = a.last_sent_at ?? a.created_at;
    const fresh = ((props ?? []) as PropRow[]).filter(
      (p) => p.created_at > cutoff && alertMatches(a, p)
    );
    if (fresh.length === 0) continue;
    const top = fresh.slice(0, 5);

    const es = a.language === "es";
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.LEADS_FROM_EMAIL || "NAKMA Realty <notificaciones@nakmarealty.com>",
        to: [a.email],
        subject: es
          ? `${top.length} propiedad${top.length > 1 ? "es" : ""} nueva${top.length > 1 ? "s" : ""} para usted — NAKMA Realty`
          : `${top.length} new propert${top.length > 1 ? "ies" : "y"} for you — NAKMA Realty`,
        html: emailHtml(a, top),
      }),
    });

    if (r.ok) {
      sent++;
      await sb.from("alert_sends").insert({
        alert_id: a.id,
        property_codes: top.map((p) => p.code),
      });
      await sb
        .from("property_alerts")
        .update({ last_sent_at: new Date().toISOString() })
        .eq("id", a.id);
      results.push({ alert: a.id, sent: top.length });
    }
  }

  return NextResponse.json({
    ok: true,
    active_alerts: alerts?.length ?? 0,
    emails_sent: sent,
    results,
  });
}
