"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { LineChart, Printer, RefreshCw } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { zones as ZONES } from "@/data/zones";
import MonthBarChart, {
  type MonthPoint,
} from "@/components/admin/mercado/MonthBarChart";
import ComparativeTable, {
  fmtDays,
  fmtInt,
  fmtPct,
  fmtUsd0,
  type ZoneRow,
} from "@/components/admin/mercado/ComparativeTable";
import PrintReport, {
  type ReportChart,
} from "@/components/admin/mercado/PrintReport";

/* --------------------------------- Datos ---------------------------------- */

// Una fila por zona × tipo × mes, calculada por el radar externo.
type MarketStat = {
  zone: string;
  property_type: string;
  month: string; // "YYYY-MM-DD" (primer día del mes)
  listings_active: number | null;
  new_listings: number | null;
  median_price_usd: number | null;
  median_price_per_m2: number | null;
  median_days_on_market: number | null;
  avg_discount_pct: number | null;
  owner_share_pct: number | null;
};

/* ------------------------------- Etiquetas -------------------------------- */

const TYPE_LABELS: Record<string, string> = {
  house: "Casas",
  condo: "Condominios",
  apartment: "Apartamentos",
  lot: "Lotes",
  land: "Terrenos",
  commercial: "Comercial",
  villa: "Villas",
  farm: "Fincas",
  other: "Otros",
};

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function zoneLabel(slug: string): string {
  const known = ZONES.find((z) => z.slug === slug);
  if (known) return known.name;
  return slug.split("-").map(capitalize).join(" ");
}

function typeLabel(t: string): string {
  return TYPE_LABELS[t.toLowerCase()] ?? capitalize(t);
}

const MONTH_FULL_ES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

/** "2026-12-01" → "diciembre 2026" (sin Date: evita corrimientos de zona). */
function monthFullEs(month: string): string {
  const parts = month.split("-");
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  if (!y || !m || m < 1 || m > 12) return month;
  return `${MONTH_FULL_ES[m - 1]} ${y}`;
}

/* ---------------------------------- Página --------------------------------- */

export default function AdminMercadoPage() {
  const [rows, setRows] = useState<MarketStat[]>([]);
  const [loading, setLoading] = useState(true);
  // true = la tabla no existe o está vacía (el radar aún no corre):
  // se muestra el estado vacío elegante, no un error.
  const [noData, setNoData] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [zone, setZone] = useState<string>("");
  const [type, setType] = useState<string>("");

  const load = useCallback(async () => {
    if (!supabase) {
      setLoadError("Supabase no está configurado en este entorno.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    setNoData(false);
    const { data, error } = await supabase
      .from("market_stats")
      .select(
        "zone,property_type,month,listings_active,new_listings,median_price_usd,median_price_per_m2,median_days_on_market,avg_discount_pct,owner_share_pct"
      )
      .order("month", { ascending: true });
    if (error) {
      // La migración del radar puede no estar aplicada todavía: tabla
      // inexistente = mismo estado vacío que "sin datos".
      const msg = `${error.code ?? ""} ${error.message ?? ""}`.toLowerCase();
      if (
        msg.includes("market_stats") ||
        msg.includes("does not exist") ||
        msg.includes("pgrst205") ||
        msg.includes("42p01") ||
        msg.includes("schema cache")
      ) {
        setNoData(true);
      } else {
        setLoadError(
          "No se pudieron cargar las estadísticas de mercado. Revisá la conexión e intentá de nuevo."
        );
      }
      setRows([]);
    } else {
      const list = (data as MarketStat[]) ?? [];
      setRows(list);
      setNoData(list.length === 0);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const zoneOptions = useMemo(
    () => [...new Set(rows.map((r) => r.zone))].sort((a, b) => a.localeCompare(b, "es")),
    [rows]
  );
  const typeOptions = useMemo(
    () =>
      [...new Set(rows.map((r) => r.property_type))].sort((a, b) =>
        a.localeCompare(b, "es")
      ),
    [rows]
  );

  // Selección inicial al cargar datos: casas en Tamarindo si existen.
  useEffect(() => {
    if (rows.length === 0) return;
    setZone((z) =>
      z && zoneOptions.includes(z)
        ? z
        : zoneOptions.includes("tamarindo")
          ? "tamarindo"
          : (zoneOptions[0] ?? "")
    );
    setType((t) =>
      t && typeOptions.includes(t)
        ? t
        : typeOptions.includes("house")
          ? "house"
          : (typeOptions[0] ?? "")
    );
  }, [rows, zoneOptions, typeOptions]);

  // Serie de la zona + tipo seleccionados, últimos 12 meses.
  const series = useMemo(
    () =>
      rows
        .filter((r) => r.zone === zone && r.property_type === type)
        .slice(-12),
    [rows, zone, type]
  );

  // Mes más reciente (del tipo seleccionado) para la tabla comparativa.
  const latestMonth = useMemo(() => {
    let latest = "";
    for (const r of rows) {
      if (r.property_type === type && r.month > latest) latest = r.month;
    }
    return latest;
  }, [rows, type]);

  const tableRows = useMemo<ZoneRow[]>(() => {
    if (!latestMonth) return [];
    return rows
      .filter((r) => r.property_type === type && r.month === latestMonth)
      .map((r) => ({
        zone: r.zone,
        label: zoneLabel(r.zone),
        pricePerM2: r.median_price_per_m2,
        days: r.median_days_on_market,
        active: r.listings_active,
        newListings: r.new_listings,
        ownerShare: r.owner_share_pct,
        discount: r.avg_discount_pct,
      }));
  }, [rows, type, latestMonth]);

  const toPoints = useCallback(
    (pick: (r: MarketStat) => number | null): MonthPoint[] =>
      series.map((r) => ({ month: r.month, value: pick(r) })),
    [series]
  );

  const charts = useMemo<ReportChart[]>(
    () => [
      {
        title: "Mediana de precio por m²",
        points: toPoints((r) => r.median_price_per_m2),
        format: (n: number) => fmtUsd0(n),
      },
      {
        title: "Días en mercado (mediana)",
        points: toPoints((r) => r.median_days_on_market),
        format: (n: number) => fmtDays(n),
      },
      {
        title: "Anuncios activos vs nuevos",
        points: series.map((r) => ({
          month: r.month,
          value: r.listings_active,
          secondary: r.new_listings,
        })),
        format: (n: number) => fmtInt(n),
        primaryLabel: "Activos",
        secondaryLabel: "Nuevos",
      },
      {
        title: "% de dueños directos",
        points: toPoints((r) => r.owner_share_pct),
        format: (n: number) => fmtPct(n),
      },
      {
        title: "Descuento promedio",
        points: toPoints((r) => r.avg_discount_pct),
        format: (n: number) => fmtPct(n),
      },
    ],
    [series, toPoints]
  );

  const monthLabel = latestMonth ? monthFullEs(latestMonth) : "";
  const hasData = !loading && !loadError && !noData && rows.length > 0;

  return (
    <section className="px-6 pt-10 pb-20 md:px-10">
      {/*
        Impresión: "Exportar informe" usa window.print(). Este CSS esconde
        todo el panel (shell incluido, sin tocar AdminShell) y deja visible
        solo #informe-mercado; la persona guarda el PDF desde el diálogo de
        impresión del navegador ("Guardar como PDF").
      */}
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #informe-mercado, #informe-mercado * { visibility: visible; }
          #informe-mercado {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          #informe-mercado * {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
        }
      `}</style>

      <div className="mx-auto max-w-6xl print:hidden">
        {/* Encabezado */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm uppercase tracking-[0.28em] text-[#8b6d3b]">
              Radar · NAKMA Panel
            </p>
            <h1 className="nakma-display mt-2 text-3xl font-semibold text-[#163126] md:text-4xl">
              Mercado
            </h1>
            <p className="nakma-body mt-2 text-[15px] text-[#5d7268]">
              Precios por m², días en mercado y dueños directos por zona, según
              lo que el radar observa en los portales.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {hasData && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-xl bg-[#163126] px-4 py-2.5 text-[12px] font-semibold text-white transition hover:bg-[#132a20]"
              >
                <Printer className="h-4 w-4 text-[#d7b56d]" />
                Exportar informe
              </button>
            )}
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex items-center gap-2 rounded-xl border border-[#e6ddc9] bg-white px-4 py-2.5 text-[12px] font-semibold text-[#163126] transition hover:bg-[#f7f2e8]"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Actualizar
            </button>
          </div>
        </div>

        {/* Cargando */}
        {loading && (
          <div className="mt-8 rounded-2xl border border-[#e6ddc9] bg-white px-6 py-16 text-center">
            <LineChart className="mx-auto h-6 w-6 animate-pulse text-[#8b6d3b]" />
            <p className="mt-3 animate-pulse text-[15px] text-[#5d7268]">
              Cargando estadísticas de mercado…
            </p>
          </div>
        )}

        {/* Error */}
        {!loading && loadError && (
          <div className="mt-8 rounded-2xl border border-[#e6ddc9] bg-white px-6 py-14 text-center">
            <p className="text-[15px] text-[#5d7268]">{loadError}</p>
            <button
              type="button"
              onClick={() => void load()}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#163126] px-5 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#132a20]"
            >
              <RefreshCw className="h-4 w-4" /> Reintentar
            </button>
          </div>
        )}

        {/* Vacío: la tabla no existe o el radar aún no calcula nada */}
        {!loading && !loadError && noData && (
          <div className="mt-8 rounded-2xl border border-[#e6ddc9] bg-white px-6 py-16 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f7f2e8]">
              <LineChart className="h-5 w-5 text-[#8b6d3b]" />
            </span>
            <p className="mx-auto mt-4 max-w-md text-[15px] text-[#5d7268]">
              El radar de mercado aún no ha calculado estadísticas — aquí verás
              precios por m², días en mercado y % de dueños directos por zona.
            </p>
          </div>
        )}

        {hasData && (
          <>
            {/* Selectores */}
            <div className="mt-7 flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 text-[12px] font-semibold text-[#5d7268]">
                Zona
                <select
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                  className="rounded-xl border border-[#e6ddc9] bg-white px-3 py-2.5 text-[13px] font-normal text-[#163126] outline-none transition focus:border-[#8b6d3b]"
                >
                  {zoneOptions.map((z) => (
                    <option key={z} value={z}>
                      {zoneLabel(z)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 text-[12px] font-semibold text-[#5d7268]">
                Tipo
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="rounded-xl border border-[#e6ddc9] bg-white px-3 py-2.5 text-[13px] font-normal text-[#163126] outline-none transition focus:border-[#8b6d3b]"
                >
                  {typeOptions.map((t) => (
                    <option key={t} value={t}>
                      {typeLabel(t)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Gráficos de los últimos 12 meses */}
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {charts.map((ch) => (
                <div
                  key={ch.title}
                  className="rounded-2xl border border-[#e6ddc9] bg-white p-5 shadow-[0_8px_24px_rgba(22,49,38,0.05)]"
                >
                  <h2 className="nakma-body text-[12px] font-semibold uppercase tracking-[0.14em] text-[#163126]">
                    {ch.title}
                  </h2>
                  <p className="mt-0.5 text-[11.5px] text-[#9ba0a4]">
                    {zoneLabel(zone)} · {typeLabel(type)} · últimos 12 meses
                  </p>
                  <div className="mt-4">
                    <MonthBarChart
                      points={ch.points}
                      format={ch.format}
                      primaryLabel={ch.primaryLabel}
                      secondaryLabel={ch.secondaryLabel}
                      ariaLabel={`${ch.title} en ${zoneLabel(zone)}, últimos 12 meses`}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Tabla comparativa del mes más reciente */}
            <div className="mt-6 rounded-2xl border border-[#e6ddc9] bg-white p-5 shadow-[0_8px_24px_rgba(22,49,38,0.05)] md:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="nakma-body text-[12px] font-semibold uppercase tracking-[0.14em] text-[#163126]">
                  Comparativo por zona — {monthLabel}
                </h2>
                <p className="text-[12px] text-[#9ba0a4]">
                  {typeLabel(type)} · clic en una columna para ordenar
                </p>
              </div>
              <div className="mt-4">
                {tableRows.length > 0 ? (
                  <ComparativeTable rows={tableRows} />
                ) : (
                  <p className="py-6 text-center text-[13px] text-[#5d7268]">
                    Sin datos para este tipo en el mes más reciente.
                  </p>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Solo visible al imprimir (ver comentario del CSS de arriba). */}
      {hasData && (
        <PrintReport
          monthLabel={monthLabel}
          typeLabel={typeLabel(type)}
          zoneLabel={zoneLabel(zone)}
          rows={tableRows}
          charts={charts}
        />
      )}
    </section>
  );
}
