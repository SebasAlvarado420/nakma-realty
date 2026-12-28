"use client";

/**
 * Pestaña "GA4": resumen de Google Analytics 4 vía GET /api/admin/ga4
 * (Data API con cuenta de servicio, solo servidor). Si faltan las
 * credenciales en Vercel muestra cómo conectarlo.
 */

import { useCallback, useEffect, useState } from "react";
import { Globe, LineChart, PlugZap, RefreshCw, Users } from "lucide-react";
import { supabase } from "@/lib/supabase";
import KpiCard from "@/components/admin/stats/KpiCard";
import RankList from "@/components/admin/stats/RankList";

const RANGES = [
  { days: 7, label: "7 días" },
  { days: 30, label: "30 días" },
  { days: 90, label: "90 días" },
] as const;

type Ga4Data = {
  ok: true;
  days: number;
  totals: { sessions: number; users: number };
  countries: { name: string; sessions: number }[];
  sources: { source: string; medium: string; sessions: number }[];
  pages: { path: string; views: number }[];
  events: { name: string; count: number }[];
};

type ApiResponse = Ga4Data | { ok: false; error: string };

const EVENT_LABEL: Record<string, string> = {
  lead_submit: "Leads enviados (lead_submit)",
  view_listing: "Fichas vistas (view_listing)",
};

export default function Ga4Tab() {
  const [days, setDays] = useState<number>(30);
  const [data, setData] = useState<Ga4Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notConfigured, setNotConfigured] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNotConfigured(false);
    try {
      if (!supabase) throw new Error("Sin conexión con Supabase.");
      const { data: sess } = await supabase.auth.getSession();
      const token = sess.session?.access_token;
      if (!token) throw new Error("Sesión expirada: volvé a iniciar sesión.");
      const res = await fetch(`/api/admin/ga4?days=${days}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json()) as ApiResponse;
      if (!json.ok) {
        if (json.error === "not_configured") {
          setNotConfigured(true);
          setData(null);
        } else {
          throw new Error(json.error);
        }
      } else {
        setData(json);
      }
    } catch (e) {
      setError(
        e instanceof Error && e.message
          ? `No pudimos leer GA4: ${e.message}`
          : "No pudimos leer GA4 en este momento."
      );
      setData(null);
    }
    setLoading(false);
  }, [days]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      {/* Rango */}
      <div
        className="flex flex-wrap justify-end gap-2"
        role="group"
        aria-label="Rango de fechas"
      >
        {RANGES.map((r) => (
          <button
            key={r.days}
            type="button"
            onClick={() => setDays(r.days)}
            aria-pressed={days === r.days}
            className={`rounded-full px-4 py-2 text-[12px] font-semibold transition ${
              days === r.days
                ? "bg-[#163126] text-white"
                : "border border-[#e6ddc9] bg-white text-[#163126] hover:bg-[#f7f2e8]"
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      {notConfigured && (
        <div className="mt-6 rounded-2xl border border-[#e6ddc9] bg-white px-6 py-14 text-center">
          <PlugZap className="mx-auto h-6 w-6 text-[#8b6d3b]" />
          <h2 className="nakma-display mt-3 text-xl text-[#163126]">
            Conectá GA4
          </h2>
          <p className="mx-auto mt-2 max-w-md text-[14px] text-[#5d7268]">
            Agregá <code>GA4_PROPERTY_ID</code> y{" "}
            <code>GOOGLE_SERVICE_ACCOUNT_JSON</code> (el JSON de la cuenta de
            servicio en base64) en Vercel. El paso a paso está en{" "}
            <code>README-operacion.md</code>, sección GA4.
          </p>
        </div>
      )}

      {error && !notConfigured && (
        <div className="mt-6 rounded-2xl border border-[#e6ddc9] bg-white px-6 py-12 text-center">
          <p className="text-[15px] text-[#5d7268]">{error}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-5 inline-flex items-center gap-2 rounded-xl border border-[#dfe5e0] bg-white px-4 py-2.5 text-[12px] font-semibold text-[#163126] transition hover:bg-[#f7f2e8]"
          >
            <RefreshCw className="h-4 w-4" /> Reintentar
          </button>
        </div>
      )}

      {loading && data === null && !error && !notConfigured && (
        <div className="mt-6 rounded-2xl border border-[#e6ddc9] bg-white px-6 py-16 text-center">
          <LineChart className="mx-auto h-6 w-6 animate-pulse text-[#8b6d3b]" />
          <p className="mt-3 animate-pulse text-[15px] text-[#5d7268]">
            Consultando Google Analytics…
          </p>
        </div>
      )}

      {data !== null && !notConfigured && !error && (
        <>
          <div className="mt-6 grid grid-cols-2 gap-4 md:max-w-md">
            <KpiCard
              icon={Globe}
              label="Sesiones"
              value={data.totals.sessions}
              loading={loading}
            />
            <KpiCard
              icon={Users}
              label="Usuarios"
              value={data.totals.users}
              loading={loading}
            />
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <RankList
              title="Sesiones por país"
              items={data.countries.map((c, i) => ({
                key: `${c.name}-${i}`,
                label: c.name,
                titleText: c.name,
                n: c.sessions,
              }))}
            />
            <RankList
              title="Fuente / medio"
              items={data.sources.map((s, i) => ({
                key: `${s.source}-${s.medium}-${i}`,
                label: `${s.source} / ${s.medium}`,
                titleText: `${s.source} / ${s.medium}`,
                n: s.sessions,
              }))}
            />
            <RankList
              title="Páginas más vistas"
              items={data.pages.map((p, i) => ({
                key: `${p.path}-${i}`,
                label: p.path,
                titleText: p.path,
                n: p.views,
              }))}
            />
            <RankList
              title="Eventos clave"
              emptyText="Todavía no se registran lead_submit ni view_listing."
              items={data.events.map((e, i) => ({
                key: `${e.name}-${i}`,
                label: EVENT_LABEL[e.name] ?? e.name,
                titleText: EVENT_LABEL[e.name] ?? e.name,
                n: e.count,
              }))}
            />
          </div>
        </>
      )}
    </div>
  );
}
