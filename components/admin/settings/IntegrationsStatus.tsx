"use client";

// Sección "Estado de integraciones" de Configuración.
// Lee /api/admin/integrations (solo booleanos, nunca valores) y la última
// corrida del radar desde radar_runs. Tolera que la tabla aún no exista.
import { useEffect, useState } from "react";
import { Plug, Radar } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { AdminAccess } from "./useAdminAccess";

type IntegrationsStatus = {
  gtm: boolean;
  ga4: boolean;
  ga4_data_api: boolean;
  meta_pixel: boolean;
  meta_capi: boolean;
  meta_ads: boolean;
  resend: boolean;
  webhook_n8n: boolean;
  booking: boolean;
  radar_key: boolean;
  service_role: boolean;
  cron: boolean;
  gsc: boolean;
};

const ITEMS: { key: keyof IntegrationsStatus; label: string; where: string }[] = [
  {
    key: "gtm",
    label: "Google Tag Manager",
    where: "NEXT_PUBLIC_GTM_ID en Vercel → Settings → Environment Variables; ver README-operacion.md",
  },
  {
    key: "ga4",
    label: "Google Analytics 4 (medición)",
    where: "NEXT_PUBLIC_GA4_ID y GA4_API_SECRET en Vercel → Settings → Environment Variables; ver README-operacion.md",
  },
  {
    key: "ga4_data_api",
    label: "GA4 Data API (reportes en Analítica)",
    where: "GA4_PROPERTY_ID y GOOGLE_SERVICE_ACCOUNT_JSON (base64) en Vercel; ver README-operacion.md",
  },
  {
    key: "meta_pixel",
    label: "Meta Pixel",
    where: "NEXT_PUBLIC_META_PIXEL_ID en Vercel → Settings → Environment Variables; ver README-operacion.md",
  },
  {
    key: "meta_capi",
    label: "Meta Conversions API (CAPI)",
    where: "META_CAPI_TOKEN en Vercel → Settings → Environment Variables; ver README-operacion.md",
  },
  {
    key: "meta_ads",
    label: "Meta Marketing API (gasto de anuncios)",
    where: "META_AD_ACCOUNT_ID y META_ADS_TOKEN en Vercel; ver README-operacion.md",
  },
  {
    key: "resend",
    label: "Resend (correos transaccionales)",
    where: "RESEND_API_KEY en Vercel → Settings → Environment Variables; ver README-operacion.md",
  },
  {
    key: "webhook_n8n",
    label: "Webhook N8N (avisos de leads)",
    where: "LEADS_WEBHOOK_URL en Vercel → Settings → Environment Variables; ver README-operacion.md",
  },
  {
    key: "booking",
    label: "Agendador de citas",
    where: "NEXT_PUBLIC_BOOKING_URL en Vercel → Settings → Environment Variables; ver README-operacion.md",
  },
  {
    key: "radar_key",
    label: "Radar de vendedores (llave de ingesta)",
    where: "RADAR_API_KEY en Vercel → Settings → Environment Variables; ver README-operacion.md",
  },
  {
    key: "service_role",
    label: "Supabase service role (tareas de servidor)",
    where: "SUPABASE_SERVICE_ROLE_KEY en Vercel (desde Supabase → Settings → API); ver README-operacion.md",
  },
  {
    key: "cron",
    label: "Cron (alertas y tareas programadas)",
    where: "CRON_SECRET en Vercel → Settings → Environment Variables; ver README-operacion.md",
  },
  {
    key: "gsc",
    label: "Google Search Console (verificación)",
    where: "NEXT_PUBLIC_GSC_VERIFICATION en Vercel → Settings → Environment Variables; ver README-operacion.md",
  },
];

type RadarRun = {
  started_at: string | null;
  status: string | null;
  listings_seen: number | null;
  listings_new: number | null;
  errors: unknown;
};

function formatDate(iso: string | null): string {
  if (!iso) return "fecha desconocida";
  try {
    return new Date(iso).toLocaleString("es-CR", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

export default function IntegrationsStatus({ access }: { access: AdminAccess }) {
  const [status, setStatus] = useState<IntegrationsStatus | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [lastRun, setLastRun] = useState<RadarRun | null>(null);
  const [runChecked, setRunChecked] = useState(false);

  useEffect(() => {
    if (access.token === undefined) return;
    const token = access.token;
    if (!token) {
      setLoading(false);
      setError("Sin sesión activa.");
      return;
    }
    let alive = true;
    void (async () => {
      try {
        const res = await fetch("/api/admin/integrations", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = (await res.json()) as {
          ok: boolean;
          integrations?: IntegrationsStatus;
          error?: string;
        };
        if (!alive) return;
        if (!res.ok || !json.ok || !json.integrations) {
          setError(
            res.status === 403
              ? "Solo el dueño o administración pueden ver el estado de integraciones."
              : "No se pudo consultar el estado de integraciones."
          );
        } else {
          setStatus(json.integrations);
        }
      } catch {
        if (alive) setError("No se pudo consultar el estado de integraciones.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [access.token]);

  // Última corrida del radar — tolerar que la tabla radar_runs no exista.
  useEffect(() => {
    if (!supabase) {
      setRunChecked(true);
      return;
    }
    let alive = true;
    void supabase
      .from("radar_runs")
      .select("started_at, status, listings_seen, listings_new, errors")
      .order("started_at", { ascending: false, nullsFirst: false })
      .limit(1)
      .then(({ data }) => {
        if (!alive) return;
        // Si hubo error (p. ej. la tabla no existe) data es null: se muestra
        // el mismo estado vacío "aún no ha corrido".
        setLastRun((data?.[0] as RadarRun | undefined) ?? null);
        setRunChecked(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const rawErrors: unknown = lastRun?.errors;
  const errorList: string[] = Array.isArray(rawErrors)
    ? (rawErrors as unknown[]).map((e) =>
        typeof e === "string" ? e : JSON.stringify(e)
      )
    : rawErrors
      ? [JSON.stringify(rawErrors)]
      : [];

  return (
    <section className="mt-10 rounded-[22px] border border-[#ece6da] bg-white p-6 shadow-[0_8px_24px_rgba(22,49,38,0.05)] md:p-8">
      <div className="flex items-center gap-2.5">
        <Plug className="h-5 w-5 text-[#8b6d3b]" />
        <h2 className="text-xl font-semibold text-[#163126]">
          Estado de integraciones
        </h2>
      </div>
      <p className="mt-1.5 text-[13.5px] text-[#5d7268]">
        Se verifica si cada variable está configurada en el servidor; nunca se
        muestran los valores. Las variables NEXT_PUBLIC_* requieren un redeploy
        para aplicarse.
      </p>

      {loading && (
        <p className="mt-5 text-[13px] text-[#9ba0a4]">Consultando…</p>
      )}
      {error && !loading && (
        <p className="mt-5 text-[13px] text-red-600">{error}</p>
      )}

      {status && (
        <ul className="mt-5 divide-y divide-[#f0ebe0]">
          {ITEMS.map(({ key, label, where }) => {
            const ok = status[key];
            return (
              <li key={key} className="flex items-start gap-3 py-3">
                <span
                  className={`mt-0.5 inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
                    ok
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-[#f7f2e8] text-[#9ba0a4]"
                  }`}
                >
                  {ok ? "✅ Conectado" : "⚪ Falta"}
                </span>
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-[#163126]">{label}</p>
                  {!ok && (
                    <p className="mt-0.5 text-[12px] text-[#9ba0a4]">{where}</p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Última corrida del radar */}
      <div className="mt-6 rounded-xl border border-[#ece6da] bg-[#faf7f0] p-4">
        <div className="flex items-center gap-2">
          <Radar className="h-4 w-4 text-[#8b6d3b]" />
          <h3 className="text-[14px] font-semibold text-[#163126]">
            Última corrida del radar
          </h3>
        </div>
        {!runChecked ? (
          <p className="mt-2 text-[13px] text-[#9ba0a4]">Consultando…</p>
        ) : !lastRun ? (
          <p className="mt-2 text-[13px] text-[#5d7268]">
            El radar aún no ha corrido.
          </p>
        ) : (
          <div className="mt-2 text-[13px] text-[#5d7268]">
            <p>
              {formatDate(lastRun.started_at)} · estado:{" "}
              <span
                className={
                  lastRun.status === "ok" || lastRun.status === "success"
                    ? "font-semibold text-emerald-700"
                    : "font-semibold text-[#163126]"
                }
              >
                {lastRun.status ?? "desconocido"}
              </span>{" "}
              · anuncios vistos: {lastRun.listings_seen ?? 0} · nuevos:{" "}
              {lastRun.listings_new ?? 0}
            </p>
            {errorList.length > 0 && (
              <details className="mt-2">
                <summary className="cursor-pointer text-[12.5px] font-semibold text-[#8b6d3b]">
                  Ver errores ({errorList.length})
                </summary>
                <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[12px] text-red-700">
                  {errorList.map((e, i) => (
                    <li key={i} className="break-all">
                      {e}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
