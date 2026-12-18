"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Building2,
  Eye,
  MessageCircle,
  RefreshCw,
  Search,
  UserPlus,
  Users,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import KpiCard from "@/components/admin/stats/KpiCard";
import DailyBarChart, {
  type DayPoint,
} from "@/components/admin/stats/DailyBarChart";
import RankList, { type RankItem } from "@/components/admin/stats/RankList";

/* ---------------------------------- Datos --------------------------------- */

type PropCount = { prop_code: string; title: string; n: number };

type Stats = {
  pageviews: number;
  visitors: number;
  property_views: number;
  searches: number;
  whatsapp_clicks: number;
  leads: number;
  by_day: DayPoint[];
  top_props: PropCount[];
  top_searches: { q: string; n: number }[];
  top_pages: { path: string; n: number }[];
  countries: { c: string; n: number }[];
  devices: { d: string; n: number }[];
  referrers: { r: string; n: number }[];
  whatsapp_by_prop: PropCount[];
};

const EMPTY_STATS: Stats = {
  pageviews: 0,
  visitors: 0,
  property_views: 0,
  searches: 0,
  whatsapp_clicks: 0,
  leads: 0,
  by_day: [],
  top_props: [],
  top_searches: [],
  top_pages: [],
  countries: [],
  devices: [],
  referrers: [],
  whatsapp_by_prop: [],
};

function normalize(raw: unknown): Stats {
  const d = (raw ?? {}) as Partial<Stats>;
  return {
    pageviews: d.pageviews ?? 0,
    visitors: d.visitors ?? 0,
    property_views: d.property_views ?? 0,
    searches: d.searches ?? 0,
    whatsapp_clicks: d.whatsapp_clicks ?? 0,
    leads: d.leads ?? 0,
    by_day: Array.isArray(d.by_day) ? d.by_day : [],
    top_props: Array.isArray(d.top_props) ? d.top_props : [],
    top_searches: Array.isArray(d.top_searches) ? d.top_searches : [],
    top_pages: Array.isArray(d.top_pages) ? d.top_pages : [],
    countries: Array.isArray(d.countries) ? d.countries : [],
    devices: Array.isArray(d.devices) ? d.devices : [],
    referrers: Array.isArray(d.referrers) ? d.referrers : [],
    whatsapp_by_prop: Array.isArray(d.whatsapp_by_prop)
      ? d.whatsapp_by_prop
      : [],
  };
}

/* --------------------------------- Rangos --------------------------------- */

const RANGES = [
  { id: "today", label: "Hoy", days: 1 },
  { id: "7d", label: "7 días", days: 7 },
  { id: "30d", label: "30 días", days: 30 },
  { id: "90d", label: "90 días", days: 90 },
] as const;

type RangeId = (typeof RANGES)[number]["id"];

function rangeDays(id: RangeId): number {
  return RANGES.find((r) => r.id === id)?.days ?? 30;
}

/** Inicio (00:00 local) de hace `days - 1` días: el rango incluye hoy. */
function rangeFrom(days: number): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (days - 1));
  return d;
}

function localDayKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

/* ------------------------------- Traducciones ------------------------------ */

const DEVICE_ES: Record<string, string> = {
  mobile: "Celular",
  desktop: "Computadora",
  tablet: "Tableta",
};

function deviceLabel(d: string): string {
  return DEVICE_ES[d.toLowerCase()] || d.charAt(0).toUpperCase() + d.slice(1);
}

function referrerLabel(r: string): string {
  const key = r.trim().toLowerCase();
  if (key === "directo" || key === "direct" || key === "(direct)" || key === "") {
    return "Directo / escribieron la dirección";
  }
  return r;
}

/** "CR" → 🇨🇷 (regional indicators). Devuelve "" si no son 2 letras. */
function countryFlag(code: string): string {
  const c = code.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(c)) return "";
  return String.fromCodePoint(
    ...[...c].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65)
  );
}

function countryName(code: string): string {
  const c = code.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(c)) return code;
  try {
    return (
      new Intl.DisplayNames(["es"], { type: "region" }).of(c) ?? code
    );
  } catch {
    return code;
  }
}

/* ---------------------------------- Página --------------------------------- */

export default function AdminStatsPage() {
  const [range, setRange] = useState<RangeId>("30d");
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    if (!supabase) {
      setError(
        "No fue posible conectar con la base de datos. Revise la configuración de Supabase."
      );
      setStats(null);
      setLoading(false);
      return;
    }
    const days = rangeDays(range);
    const { data, error: rpcError } = await supabase.rpc("get_stats", {
      p_from: rangeFrom(days).toISOString(),
      p_to: new Date().toISOString(),
    });
    if (rpcError) {
      setError(
        "No pudimos cargar las estadísticas en este momento. Intente de nuevo en unos segundos."
      );
      setStats(null);
    } else {
      setStats(normalize(data));
    }
    setLoading(false);
  }, [range]);

  useEffect(() => {
    void load();
  }, [load]);

  const s = stats ?? EMPTY_STATS;

  const isEmpty =
    !loading &&
    !error &&
    stats !== null &&
    s.pageviews === 0 &&
    s.visitors === 0 &&
    s.property_views === 0 &&
    s.searches === 0 &&
    s.whatsapp_clicks === 0 &&
    s.leads === 0;

  // Serie completa del rango: rellena con cero los días sin registros.
  const points = useMemo<DayPoint[]>(() => {
    if (!stats) return [];
    const byDay = new Map(stats.by_day.map((p) => [p.day, p]));
    const days = rangeDays(range);
    const cursor = rangeFrom(days);
    const out: DayPoint[] = [];
    for (let i = 0; i < days; i++) {
      const key = localDayKey(cursor);
      const hit = byDay.get(key);
      out.push({
        day: key,
        views: hit?.views ?? 0,
        visitors: hit?.visitors ?? 0,
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    return out;
  }, [stats, range]);

  const propItems = (rows: PropCount[]): RankItem[] =>
    rows.map((p, i) => ({
      key: `${p.prop_code}-${i}`,
      titleText: `${p.prop_code} · ${p.title}`,
      label: (
        <>
          <span className="font-semibold text-[#8b6d3b]">{p.prop_code}</span>{" "}
          {p.title}
        </>
      ),
      n: p.n,
    }));

  return (
    <section className="px-6 pt-10 pb-20 md:px-10">
      <div className="mx-auto max-w-7xl">
        {/* Encabezado */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="nakma-body text-[12px] uppercase tracking-[0.28em] text-[#8b6d3b]">
              Resultados · NAKMA Panel
            </p>
            <h1 className="nakma-display mt-2 text-3xl text-[#163126] md:text-4xl">
              Estadísticas
            </h1>
            <p className="mt-2 text-[15px] text-[#5d7268]">
              Quiénes visitan el sitio, qué buscan y por dónde llegan.
            </p>
          </div>
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="Rango de fechas"
          >
            {RANGES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRange(r.id)}
                aria-pressed={range === r.id}
                className={`rounded-full px-4 py-2 text-[12px] font-semibold transition ${
                  range === r.id
                    ? "bg-[#163126] text-white"
                    : "border border-[#e6ddc9] bg-white text-[#163126] hover:bg-[#f7f2e8]"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="mt-8 rounded-2xl border border-[#e6ddc9] bg-white px-6 py-12 text-center">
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

        {/* Cargando (primera carga) */}
        {loading && stats === null && !error && (
          <div className="mt-8 rounded-2xl border border-[#e6ddc9] bg-white px-6 py-16 text-center">
            <BarChart3 className="mx-auto h-6 w-6 animate-pulse text-[#8b6d3b]" />
            <p className="mt-3 animate-pulse text-[15px] text-[#5d7268]">
              Cargando estadísticas…
            </p>
          </div>
        )}

        {!error && stats !== null && (
          <>
            {/* KPIs */}
            <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
              <KpiCard icon={Eye} label="Visitas" value={s.pageviews} loading={loading} />
              <KpiCard icon={Users} label="Visitantes" value={s.visitors} loading={loading} />
              <KpiCard icon={Building2} label="Fichas vistas" value={s.property_views} loading={loading} />
              <KpiCard icon={Search} label="Búsquedas" value={s.searches} loading={loading} />
              <KpiCard icon={MessageCircle} label="Clics a WhatsApp" value={s.whatsapp_clicks} loading={loading} />
              <KpiCard icon={UserPlus} label="Leads" value={s.leads} loading={loading} />
            </div>

            {isEmpty ? (
              <div className="mt-6 rounded-2xl border border-[#e6ddc9] bg-white px-6 py-16 text-center">
                <BarChart3 className="mx-auto h-6 w-6 text-[#8b6d3b]" />
                <p className="mx-auto mt-3 max-w-md text-[15px] text-[#5d7268]">
                  Aún no hay datos — el rastreo empieza a registrar visitas
                  apenas se publique esta versión del sitio.
                </p>
              </div>
            ) : (
              <>
                {/* Visitas por día */}
                <div className="mt-6 rounded-2xl border border-[#e6ddc9] bg-white p-6 shadow-[0_8px_24px_rgba(22,49,38,0.05)]">
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="nakma-body text-[12px] font-semibold uppercase tracking-[0.14em] text-[#163126]">
                      Visitas por día
                    </h2>
                    <p className="text-[12px] text-[#5d7268]">
                      {new Intl.NumberFormat("es-CR").format(s.pageviews)}{" "}
                      visitas en el rango
                    </p>
                  </div>
                  <div className="mt-5">
                    <DailyBarChart points={points} />
                  </div>
                </div>

                {/* Listas */}
                <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  <RankList
                    title="Propiedades más vistas"
                    items={propItems(s.top_props)}
                  />
                  <RankList
                    title="Lo más buscado"
                    items={s.top_searches.map((t, i) => ({
                      key: `${t.q}-${i}`,
                      label: t.q,
                      titleText: t.q,
                      n: t.n,
                    }))}
                  />
                  <RankList
                    title="Páginas más vistas"
                    items={s.top_pages.map((t, i) => ({
                      key: `${t.path}-${i}`,
                      label: t.path,
                      titleText: t.path,
                      n: t.n,
                    }))}
                  />
                  <RankList
                    title="Países"
                    items={s.countries.map((t, i) => ({
                      key: `${t.c}-${i}`,
                      titleText: countryName(t.c),
                      label: (
                        <>
                          {countryFlag(t.c) && (
                            <span className="mr-1.5">{countryFlag(t.c)}</span>
                          )}
                          {countryName(t.c)}
                        </>
                      ),
                      n: t.n,
                    }))}
                  />
                  <RankList
                    title="Dispositivos"
                    items={s.devices.map((t, i) => ({
                      key: `${t.d}-${i}`,
                      label: deviceLabel(t.d),
                      titleText: deviceLabel(t.d),
                      n: t.n,
                    }))}
                  />
                  <RankList
                    title="De dónde llegan"
                    items={s.referrers.map((t, i) => ({
                      key: `${t.r}-${i}`,
                      label: referrerLabel(t.r),
                      titleText: referrerLabel(t.r),
                      n: t.n,
                    }))}
                  />
                  <RankList
                    title="WhatsApp por propiedad"
                    items={propItems(s.whatsapp_by_prop)}
                  />
                </div>
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}
