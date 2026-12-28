// GET /api/radar/rules — el radar lee las reglas vigentes antes de cada
// corrida (zonas y tipos permitidos, rango de precio, umbral de afinidad).
// Autenticación: header x-api-key = RADAR_API_KEY.
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function GET(req: NextRequest) {
  const apiKey = process.env.RADAR_API_KEY;
  if (!apiKey || req.headers.get("x-api-key") !== apiKey) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 401 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    return NextResponse.json(
      { ok: false, error: "missing SUPABASE_SERVICE_ROLE_KEY" },
      { status: 503 }
    );
  }
  const sb = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await sb
    .from("radar_rules")
    .select("allowed_zones, allowed_types, min_price, max_price, fit_threshold, updated_at")
    .eq("id", 1)
    .single();

  if (error || !data) {
    return NextResponse.json({ ok: false, error: error?.message ?? "not_found" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, rules: data });
}
