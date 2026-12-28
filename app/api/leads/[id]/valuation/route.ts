// POST /api/leads/[id]/valuation — recibe el informe de precio generado por
// el sistema externo (motor de datos vía N8N) y lo guarda en el lead.
// Autenticación: Authorization: Bearer <CRON_SECRET>.
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSupabase } from "@/lib/supabase-admin";

const ValuationSchema = z.object({
  estimated_value: z.number().nonnegative().optional().nullable(),
  range_low: z.number().nonnegative().optional().nullable(),
  range_high: z.number().nonnegative().optional().nullable(),
  currency: z.string().max(8).default("USD"),
  report_url: z.string().url().max(500).optional().nullable(),
  summary: z.string().max(4000).optional().nullable(),
  raw: z.record(z.string(), z.unknown()).optional().nullable(),
});

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ ok: false, error: "bad_id" }, { status: 400 });
  }

  let data: z.infer<typeof ValuationSchema>;
  try {
    const result = ValuationSchema.safeParse(await req.json());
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

  const sb = getServerSupabase();
  if (!sb) return NextResponse.json({ ok: false, error: "unavailable" }, { status: 503 });

  // Lee el payload actual y mezcla la valuación (sin pisar lo demás).
  const { data: lead, error: readErr } = await sb
    .from("leads")
    .select("id, payload")
    .eq("id", id)
    .single();
  if (readErr || !lead) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }

  const payload = {
    ...((lead.payload as Record<string, unknown>) ?? {}),
    valuation: { ...data, received_at: new Date().toISOString() },
  };

  const { error: updErr } = await sb.from("leads").update({ payload }).eq("id", id);
  if (updErr) {
    return NextResponse.json({ ok: false, error: "db" }, { status: 500 });
  }

  void sb
    .from("lead_events")
    .insert({ lead_id: id, type: "valuation_received", payload: data })
    .then(() => {});

  return NextResponse.json({ ok: true });
}
