import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

// Tipos de evento permitidos (debe coincidir con el CHECK de analytics_events).
const TYPES = new Set([
  "pageview",
  "property_view",
  "search",
  "whatsapp_click",
  "lang",
  "cta_click",
]);

const clamp = (v: unknown, max: number): string | null =>
  typeof v === "string" && v.length > 0 ? v.slice(0, max) : null;

export async function POST(req: NextRequest) {
  try {
    const b = await req.json();
    if (!TYPES.has(b?.type) || !supabase) {
      return new NextResponse(null, { status: 204 });
    }
    // País desde la red de Vercel (no disponible en dev local).
    const country =
      req.headers.get("x-vercel-ip-country") ??
      req.headers.get("cf-ipcountry") ??
      null;

    await supabase.from("analytics_events").insert({
      type: b.type,
      visitor_id: clamp(b.visitor_id, 64),
      session_id: clamp(b.session_id, 64),
      path: clamp(b.path, 300),
      prop_code: clamp(b.prop_code, 12),
      prop_title: clamp(b.prop_title, 200),
      query: clamp(b.query, 200),
      lang: clamp(b.lang, 8),
      device: clamp(b.device, 16),
      country: clamp(country, 8),
      referrer: clamp(b.referrer, 300),
      meta: b.meta && typeof b.meta === "object" ? b.meta : null,
    });
  } catch {
    // nunca devolvemos error al navegador por analítica
  }
  return new NextResponse(null, { status: 204 });
}
