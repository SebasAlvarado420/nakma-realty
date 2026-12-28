// GET /api/admin/ga4?days=30 — resumen de Google Analytics 4 para la
// pestaña "GA4" de /admin/stats. Solo servidor: autentica al staff con su
// token de sesión de Supabase y llama la GA4 Data API con una cuenta de
// servicio (JWT RS256 firmado a mano, sin SDK).
// Env: GA4_PROPERTY_ID + GOOGLE_SERVICE_ACCOUNT_JSON (JSON en base64).
import { NextRequest, NextResponse } from "next/server";
import { createSign } from "crypto";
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

/* ------------------------------- GA4 Data API ------------------------------- */

type ServiceAccount = { client_email: string; private_key: string };

function parseServiceAccount(b64: string): ServiceAccount | null {
  try {
    const raw = JSON.parse(Buffer.from(b64, "base64").toString("utf8")) as {
      client_email?: unknown;
      private_key?: unknown;
    };
    if (
      typeof raw.client_email === "string" &&
      typeof raw.private_key === "string"
    ) {
      return { client_email: raw.client_email, private_key: raw.private_key };
    }
  } catch {
    // base64/JSON inválido
  }
  return null;
}

function b64url(data: string): string {
  return Buffer.from(data).toString("base64url");
}

/** access_token de Google con el flujo JWT bearer (sin SDK). */
async function googleAccessToken(sa: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(
    JSON.stringify({
      iss: sa.client_email,
      scope: "https://www.googleapis.com/auth/analytics.readonly",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    })
  );
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${claims}`);
  const signature = signer.sign(sa.private_key).toString("base64url");
  const assertion = `${header}.${claims}.${signature}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  const json = (await res.json()) as { access_token?: string; error?: string };
  if (!res.ok || !json.access_token) {
    throw new Error(`google_token:${json.error ?? res.status}`);
  }
  return json.access_token;
}

type GaRow = {
  dimensionValues?: { value?: string }[];
  metricValues?: { value?: string }[];
};
type GaReport = { rows?: GaRow[] };

async function runReport(
  propertyId: string,
  accessToken: string,
  body: Record<string, unknown>
): Promise<GaReport> {
  const res = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    }
  );
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`ga4_report:${res.status}:${text.slice(0, 200)}`);
  }
  return (await res.json()) as GaReport;
}

const dim = (row: GaRow, i: number): string =>
  row.dimensionValues?.[i]?.value ?? "";
const met = (row: GaRow, i: number): number =>
  Number(row.metricValues?.[i]?.value ?? 0) || 0;

type Ga4Data = {
  ok: true;
  days: number;
  totals: { sessions: number; users: number };
  countries: { name: string; sessions: number }[];
  sources: { source: string; medium: string; sessions: number }[];
  pages: { path: string; views: number }[];
  events: { name: string; count: number }[];
};

async function fetchGa4(propertyId: string, sa: ServiceAccount, days: number): Promise<Ga4Data> {
  const accessToken = await googleAccessToken(sa);
  const dateRanges = [{ startDate: `${days}daysAgo`, endDate: "today" }];
  const limit = "12";

  const [totals, countries, sources, pages, events] = await Promise.all([
    runReport(propertyId, accessToken, {
      dateRanges,
      metrics: [{ name: "sessions" }, { name: "totalUsers" }],
    }),
    runReport(propertyId, accessToken, {
      dateRanges,
      dimensions: [{ name: "country" }],
      metrics: [{ name: "sessions" }],
      orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      limit,
    }),
    runReport(propertyId, accessToken, {
      dateRanges,
      dimensions: [{ name: "sessionSource" }, { name: "sessionMedium" }],
      metrics: [{ name: "sessions" }],
      orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      limit,
    }),
    runReport(propertyId, accessToken, {
      dateRanges,
      dimensions: [{ name: "pagePath" }],
      metrics: [{ name: "screenPageViews" }],
      orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
      limit,
    }),
    runReport(propertyId, accessToken, {
      dateRanges,
      dimensions: [{ name: "eventName" }],
      metrics: [{ name: "eventCount" }],
      dimensionFilter: {
        filter: {
          fieldName: "eventName",
          inListFilter: { values: ["lead_submit", "view_listing"] },
        },
      },
    }),
  ]);

  const totalRow = totals.rows?.[0];
  return {
    ok: true,
    days,
    totals: {
      sessions: totalRow ? met(totalRow, 0) : 0,
      users: totalRow ? met(totalRow, 1) : 0,
    },
    countries: (countries.rows ?? []).map((r) => ({
      name: dim(r, 0),
      sessions: met(r, 0),
    })),
    sources: (sources.rows ?? []).map((r) => ({
      source: dim(r, 0),
      medium: dim(r, 1),
      sessions: met(r, 0),
    })),
    pages: (pages.rows ?? []).map((r) => ({
      path: dim(r, 0),
      views: met(r, 0),
    })),
    events: (events.rows ?? []).map((r) => ({
      name: dim(r, 0),
      count: met(r, 0),
    })),
  };
}

/* ---------------------------------- Cache ---------------------------------- */

const CACHE_MS = 60 * 60 * 1000; // 1 hora
const cache = new Map<number, { at: number; data: Ga4Data }>();

/* ----------------------------------- GET ----------------------------------- */

export async function GET(req: NextRequest) {
  const denied = await requireStaff(req);
  if (denied) return denied;

  const propertyId = process.env.GA4_PROPERTY_ID;
  const saB64 = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!propertyId || !saB64) {
    return NextResponse.json({ ok: false, error: "not_configured" });
  }
  const sa = parseServiceAccount(saB64);
  if (!sa) {
    return NextResponse.json({ ok: false, error: "bad_service_account" });
  }

  const raw = Number(req.nextUrl.searchParams.get("days") ?? 30);
  const days = Number.isFinite(raw) ? Math.min(365, Math.max(1, Math.round(raw))) : 30;

  const hit = cache.get(days);
  if (hit && Date.now() - hit.at < CACHE_MS) {
    return NextResponse.json(hit.data);
  }

  try {
    const data = await fetchGa4(propertyId, sa, days);
    cache.set(days, { at: Date.now(), data });
    return NextResponse.json(data);
  } catch (e) {
    const message = e instanceof Error ? e.message : "ga4_error";
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }
}
