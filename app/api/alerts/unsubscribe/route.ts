// GET /api/alerts/unsubscribe?token=... — baja inmediata (enlace en cada correo).
import { NextRequest, NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase-admin";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://nakmarealty.com";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  let ok = false;
  const sb = getServerSupabase();
  if (sb && token && token.length >= 16 && token.length <= 64) {
    const { data } = await sb.rpc("unsubscribe_alert", { p_token: token });
    ok = data === true;
  }
  return NextResponse.redirect(
    `${SITE_URL}/alerts/${ok ? "unsubscribed" : "invalid"}`,
    { status: 302 }
  );
}
