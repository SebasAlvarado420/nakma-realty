// POST /api/radar/runs — bitácora de corridas del radar.
// Sin `id` en el cuerpo: inserta una corrida nueva (status running) y devuelve su id.
// Con `id`: actualiza esa corrida (conteos, errores, finished_at, status).
// Autenticación: header x-api-key (ver lib/radar-auth).
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "crypto";
import { z } from "zod";
import { radarKeyOk } from "@/lib/radar-auth";

const Body = z.object({
  id: z.string().uuid().nullish(),
  source: z.string().min(1).max(40).default("encuentra24"),
  status: z.enum(["running", "ok", "partial", "failed"]).nullish(),
  listings_seen: z.number().int().min(0).nullish(),
  listings_new: z.number().int().min(0).nullish(),
  errors: z.array(z.record(z.string(), z.unknown())).max(500).nullish(),
  finished: z.boolean().nullish(),
});

export async function POST(req: NextRequest) {
  if (!radarKeyOk(req)) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 401 });
  }

  let body: z.infer<typeof Body>;
  try {
    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "validation", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }
    body = parsed.data;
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

  if (!body.id) {
    const id = randomUUID();
    const { error } = await sb.from("radar_runs").insert({
      id,
      source: body.source,
      status: body.status ?? "running",
      started_at: new Date().toISOString(),
      listings_seen: body.listings_seen ?? 0,
      listings_new: body.listings_new ?? 0,
      errors: body.errors ?? [],
    });
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true, id });
  }

  const patch: Record<string, unknown> = {};
  if (body.status != null) patch.status = body.status;
  if (body.listings_seen != null) patch.listings_seen = body.listings_seen;
  if (body.listings_new != null) patch.listings_new = body.listings_new;
  if (body.errors != null) patch.errors = body.errors;
  if (body.finished) patch.finished_at = new Date().toISOString();
  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ ok: true, id: body.id, noop: true });
  }

  const { error } = await sb.from("radar_runs").update(patch).eq("id", body.id);
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, id: body.id });
}
