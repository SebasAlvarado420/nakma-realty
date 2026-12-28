// GET /api/admin/meta-ads?days=30 — campañas de Meta Marketing API para la
// pestaña "Meta Ads" de /admin/stats. Solo servidor: autentica al staff con
// su token de sesión de Supabase.
// Env: META_AD_ACCOUNT_ID (con o sin prefijo act_) + META_ADS_TOKEN.
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

const SUPA_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhpcW1vd2FwYmRhc3BjeGdvZHV2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA0NTI3NjEsImV4cCI6MjA5NjAyODc2MX0.0Li8kgIjsofQrrSpexu3v2Z-De8gFHrGbyyNmofiyt8";

/* ------------------------------ Autenticación ------------------------------ */

async function requireStaff(req: NextRequest): Promise<NextResponse | null> {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token || !SUPA_URL) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const authed = createClient(SUPA_URL, ANON, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userErr } = await authed.auth.getUser(token);
  const userId = userData?.user?.id;
  if (userErr || !userId) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const { data: profile } = await authed
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .single();
  const role = profile?.role as string | undefined;
  if (!role || role === "pending") {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  return null;
}

/* ------------------------------ Marketing API ------------------------------ */

type MetaAction = { action_type?: string; value?: string };
type MetaInsight = {
  campaign_name?: string;
  spend?: string;
  impressions?: string;
  clicks?: string;
  actions?: MetaAction[];
};
type MetaResponse = {
  data?: MetaInsight[];
  error?: { message?: string; code?: number };
};

type Campaign = {
  name: string;
  spend: number;
  impressions: number;
  clicks: number;
  leads: number;
  cost_per_lead: number | null;
};

type MetaData = {
  ok: true;
  days: number;
  campaigns: Campaign[];
  totals: { spend: number; impressions: number; clicks: number; leads: number };
};

const LEAD_ACTIONS = new Set(["lead", "onsite_conversion.lead_grouped"]);

function leadsFromActions(actions: MetaAction[] | undefined): number {
  if (!actions) return 0;
  let n = 0;
  for (const a of actions) {
    if (a.action_type && LEAD_ACTIONS.has(a.action_type)) {
      n += Number(a.value ?? 0) || 0;
    }
  }
  return n;
}

function dateParam(days: number): string {
  if (days === 7) return "date_preset=last_7d";
  if (days === 30) return "date_preset=last_30d";
  if (days === 90) return "date_preset=last_90d";
  const until = new Date();
  const since = new Date();
  since.setDate(since.getDate() - (days - 1));
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  return `time_range=${encodeURIComponent(
    JSON.stringify({ since: iso(since), until: iso(until) })
  )}`;
}

async function fetchMeta(
  accountId: string,
  token: string,
  days: number
): Promise<MetaData> {
  const act = accountId.startsWith("act_") ? accountId : `act_${accountId}`;
  const url =
    `https://graph.facebook.com/v21.0/${act}/insights` +
    `?level=campaign&fields=campaign_name,spend,impressions,clicks,actions` +
    `&${dateParam(days)}&limit=100&access_token=${encodeURIComponent(token)}`;

  const res = await fetch(url);
  const json = (await res.json()) as MetaResponse;
  if (!res.ok || json.error) {
    throw new Error(
      `meta_insights:${json.error?.code ?? res.status}:${
        json.error?.message ?? "error"
      }`
    );
  }

  const campaigns: Campaign[] = (json.data ?? []).map((row) => {
    const spend = Number(row.spend ?? 0) || 0;
    const leads = leadsFromActions(row.actions);
    return {
      name: row.campaign_name ?? "(sin nombre)",
      spend,
      impressions: Number(row.impressions ?? 0) || 0,
      clicks: Number(row.clicks ?? 0) || 0,
      leads,
      cost_per_lead: leads > 0 ? spend / leads : null,
    };
  });
  campaigns.sort((a, b) => b.spend - a.spend);

  const totals = campaigns.reduce(
    (acc, c) => ({
      spend: acc.spend + c.spend,
      impressions: acc.impressions + c.impressions,
      clicks: acc.clicks + c.clicks,
      leads: acc.leads + c.leads,
    }),
    { spend: 0, impressions: 0, clicks: 0, leads: 0 }
  );

  return { ok: true, days, campaigns, totals };
}

/* ---------------------------------- Cache ---------------------------------- */

const CACHE_MS = 60 * 60 * 1000; // 1 hora
const cache = new Map<number, { at: number; data: MetaData }>();

/* ----------------------------------- GET ----------------------------------- */

export async function GET(req: NextRequest) {
  const denied = await requireStaff(req);
  if (denied) return denied;

  const accountId = process.env.META_AD_ACCOUNT_ID;
  const token = process.env.META_ADS_TOKEN;
  if (!accountId || !token) {
    return NextResponse.json({ ok: false, error: "not_configured" });
  }

  const raw = Number(req.nextUrl.searchParams.get("days") ?? 30);
  const days = Number.isFinite(raw) ? Math.min(365, Math.max(1, Math.round(raw))) : 30;

  const hit = cache.get(days);
  if (hit && Date.now() - hit.at < CACHE_MS) {
    return NextResponse.json(hit.data);
  }

  try {
    const data = await fetchMeta(accountId, token, days);
    cache.set(days, { at: Date.now(), data });
    return NextResponse.json(data);
  } catch (e) {
    const message = e instanceof Error ? e.message : "meta_error";
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }
}
