import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

const clamp = (v: unknown, max: number): string | null =>
  typeof v === "string" && v.length > 0 ? v.slice(0, max) : null;

/**
 * Crea un lead (clic de WhatsApp). El INSERT dispara en la base de datos la
 * Edge Function `notify`, que manda push al equipo y correo (si hay Resend).
 */
export async function POST(req: NextRequest) {
  try {
    const b = await req.json();
    if (!supabase) return new NextResponse(null, { status: 204 });
    const country =
      req.headers.get("x-vercel-ip-country") ??
      req.headers.get("cf-ipcountry") ??
      null;

    await supabase.from("leads").insert({
      source: "whatsapp",
      property_code: clamp(b.property_code, 12),
      property_title: clamp(b.property_title, 200),
      property_slug: clamp(b.property_slug, 200),
      visitor_id: clamp(b.visitor_id, 64),
      country: clamp(country, 8),
      device: clamp(b.device, 16),
      lang: clamp(b.lang, 8),
    });
  } catch {
    // silencioso
  }
  return new NextResponse(null, { status: 204 });
}
