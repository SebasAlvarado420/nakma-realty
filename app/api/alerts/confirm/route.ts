// GET /api/alerts/confirm?token=... — confirma la alerta (doble opt-in)
// vía RPC SECURITY DEFINER y redirige a una página amable.
import { NextRequest, NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase-admin";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://nakmarealty.com";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  let ok = false;
  const sb = getServerSupabase();
  if (sb && token && token.length >= 16 && token.length <= 64) {
    const { data } = await sb.rpc("confirm_alert", { p_token: token });
    ok = data === true;
  }
  return NextResponse.redirect(
    `${SITE_URL}/alerts/${ok ? "confirmed" : "invalid"}`,
    { status: 302 }
  );
}
