// POST /api/radar/ingest — vía de entrada del radar de vendedores.
// Autenticación: header x-api-key = RADAR_API_KEY. Acepta hasta 500 anuncios,
// hace upsert por (source, source_listing_id) y mantiene price_history,
// price_drops, days_on_market y last_seen_at. Nunca pisa status, notas ni
// asignación hechas en el panel. Requiere SUPABASE_SERVICE_ROLE_KEY.
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { IngestBody, type ProspectPropertyInputT } from "@/lib/radar-schema";
import { mergeProspect, type PrevProspect } from "@/lib/radar-merge";

export const maxDuration = 60;

type ExistingRow = {
  source_listing_id: string;
  price_usd: number | null;
  price_history: Array<{ date: string; price: number }> | null;
  price_drops: number | null;
  first_seen_at: string | null;
};

function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.RADAR_API_KEY;
  if (!apiKey || req.headers.get("x-api-key") !== apiKey) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 401 });
  }

  let items: ProspectPropertyInputT[];
  try {
    const parsed = IngestBody.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "validation", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }
    items = parsed.data.items;
  } catch {
    return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 });
  }

  const sb = serviceClient();
  if (!sb) {
    return NextResponse.json(
      { ok: false, error: "missing SUPABASE_SERVICE_ROLE_KEY" },
      { status: 503 }
    );
  }

  const now = new Date().toISOString();
  let inserted = 0;
  let updated = 0;

  // Agrupar por source para consultar lo existente en una sola pasada.
  const bySource = new Map<string, ProspectPropertyInputT[]>();
  for (const it of items) {
    const list = bySource.get(it.source) ?? [];
    list.push(it);
    bySource.set(it.source, list);
  }

  for (const [source, group] of bySource) {
    const ids = group.map((g) => g.source_listing_id);
    const { data: existingRows, error: exErr } = await sb
      .from("prospect_properties")
      .select("source_listing_id, price_usd, price_history, price_drops, first_seen_at")
      .eq("source", source)
      .in("source_listing_id", ids);
    if (exErr) {
      return NextResponse.json({ ok: false, error: exErr.message }, { status: 500 });
    }
    const existing = new Map<string, ExistingRow>(
      ((existingRows ?? []) as ExistingRow[]).map((r) => [r.source_listing_id, r])
    );

    const rows = group.map((it) => {
      const prev = (existing.get(it.source_listing_id) ?? null) as PrevProspect;
      if (prev) updated += 1;
      else inserted += 1;
      return mergeProspect(it, prev, now);
    });

    const { error: upErr } = await sb
      .from("prospect_properties")
      .upsert(rows, { onConflict: "source,source_listing_id" });
    if (upErr) {
      return NextResponse.json({ ok: false, error: upErr.message }, { status: 500 });
    }
  }

  return NextResponse.json({
    ok: true,
    received: items.length,
    inserted,
    updated,
  });
}
