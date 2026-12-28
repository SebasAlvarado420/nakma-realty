// POST /api/radar/market-stats — el radar sube las estadísticas de mercado
// calculadas al final de cada corrida. Upsert por (zone, property_type, month).
// Autenticación: header x-api-key (ver lib/radar-auth).
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { radarKeyOk } from "@/lib/radar-auth";

export const maxDuration = 60;

const StatRow = z.object({
  zone: z.string().min(1).max(60),
  property_type: z.string().min(1).max(30),
  month: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  listings_active: z.number().int().min(0).nullish(),
  new_listings: z.number().int().min(0).nullish(),
  median_price_usd: z.number().min(0).nullish(),
  median_price_per_m2: z.number().min(0).nullish(),
  median_days_on_market: z.number().min(0).nullish(),
  avg_discount_pct: z.number().nullish(),
  owner_share_pct: z.number().min(0).max(100).nullish(),
});

const Body = z.object({ stats: z.array(StatRow).min(1).max(500) });

export async function POST(req: NextRequest) {
  if (!radarKeyOk(req)) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 401 });
  }

  let rows: z.infer<typeof StatRow>[];
  try {
    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "validation", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }
    rows = parsed.data.stats;
  } catch {
    return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 });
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

  const computed_at = new Date().toISOString();
  const { error } = await sb
    .from("market_stats")
    .upsert(
      rows.map((r) => ({ ...r, computed_at })),
      { onConflict: "zone,property_type,month" }
    );
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, upserted: rows.length });
}
