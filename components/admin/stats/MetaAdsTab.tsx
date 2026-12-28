"use client";

/**
 * Pestaña "Meta Ads": campañas con gasto, clics y leads vía
 * GET /api/admin/meta-ads (Marketing API, solo servidor). Si faltan las
 * credenciales en Vercel muestra cómo conectarlo.
 */

import { useCallback, useEffect, useState } from "react";
import { Megaphone, PlugZap, RefreshCw } from "lucide-react";
import { supabase } from "@/lib/supabase";

const RANGES = [
  { days: 7, label: "7 días" },
  { days: 30, label: "30 días" },
  { days: 90, label: "90 días" },
] as const;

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

type ApiResponse = MetaData | { ok: false; error: string };

export default function MetaAdsTab() {
  const [days, setDays] = useState<number>(30);
  const [data, setData] = useState<MetaData | null>(null);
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
      const res = await fetch(`/api/admin/meta-ads?days=${days}`, {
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
          ? `No pudimos leer Meta Ads: ${e.message}`
          : "No pudimos leer Meta Ads en este momento."
      );
      setData(null);
    }
    setLoading(false);
  }, [days]);

  useEffect(() => {
    void load();
  }, [load]);

  const fmt = new Intl.NumberFormat("es-CR");
  const money = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  });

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
            Conectá Meta Ads
          </h2>
          <p className="mx-auto mt-2 max-w-md text-[14px] text-[#5d7268]">
            Agregá <code>META_AD_ACCOUNT_ID</code> y <code>META_ADS_TOKEN</code>{" "}
            en Vercel. El paso a paso está en <code>README-operacion.md</code>,
            sección Meta Ads.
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
          <Megaphone className="mx-auto h-6 w-6 animate-pulse text-[#8b6d3b]" />
          <p className="mt-3 animate-pulse text-[15px] text-[#5d7268]">
            Consultando Meta Ads…
          </p>
        </div>
      )}

      {data !== null && !notConfigured && !error && (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-[#e6ddc9] bg-white shadow-[0_8px_24px_rgba(22,49,38,0.05)]">
          <table className="w-full min-w-[640px] text-left">
            <thead>
              <tr className="border-b border-[#e6ddc9]">
                <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5d7268]">
                  Campaña
                </th>
                <th className="px-5 py-3.5 text-right text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5d7268]">
                  Gasto
                </th>
                <th className="px-5 py-3.5 text-right text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5d7268]">
                  Impresiones
                </th>
                <th className="px-5 py-3.5 text-right text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5d7268]">
                  Clics
                </th>
                <th className="px-5 py-3.5 text-right text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5d7268]">
                  Leads
                </th>
                <th className="px-5 py-3.5 text-right text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5d7268]">
                  Costo / lead
                </th>
              </tr>
            </thead>
            <tbody>
              {data.campaigns.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-[13px] text-[#5d7268]"
                  >
                    Sin campañas con actividad en este rango.
                  </td>
                </tr>
              )}
              {data.campaigns.map((c, i) => (
                <tr
                  key={`${c.name}-${i}`}
                  className="border-b border-[#f0ead9] last:border-0"
                >
                  <td className="max-w-[260px] truncate px-5 py-3 text-[13px] text-[#163126]" title={c.name}>
                    {c.name}
                  </td>
                  <td className="px-5 py-3 text-right text-[13px] tabular-nums text-[#163126]">
                    {money.format(c.spend)}
                  </td>
                  <td className="px-5 py-3 text-right text-[13px] tabular-nums text-[#163126]">
                    {fmt.format(c.impressions)}
                  </td>
                  <td className="px-5 py-3 text-right text-[13px] tabular-nums text-[#163126]">
                    {fmt.format(c.clicks)}
                  </td>
                  <td className="px-5 py-3 text-right text-[13px] tabular-nums text-[#163126]">
                    {fmt.format(c.leads)}
                  </td>
                  <td className="px-5 py-3 text-right text-[13px] font-semibold tabular-nums text-[#163126]">
                    {c.cost_per_lead !== null ? money.format(c.cost_per_lead) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
            {data.campaigns.length > 0 && (
              <tfoot>
                <tr className="bg-[#f7f2e8]">
                  <td className="px-5 py-3 text-[13px] font-semibold text-[#163126]">
                    Total
                  </td>
                  <td className="px-5 py-3 text-right text-[13px] font-semibold tabular-nums text-[#163126]">
                    {money.format(data.totals.spend)}
                  </td>
                  <td className="px-5 py-3 text-right text-[13px] font-semibold tabular-nums text-[#163126]">
                    {fmt.format(data.totals.impressions)}
                  </td>
                  <td className="px-5 py-3 text-right text-[13px] font-semibold tabular-nums text-[#163126]">
                    {fmt.format(data.totals.clicks)}
                  </td>
                  <td className="px-5 py-3 text-right text-[13px] font-semibold tabular-nums text-[#163126]">
                    {fmt.format(data.totals.leads)}
                  </td>
                  <td className="px-5 py-3 text-right text-[13px] font-semibold tabular-nums text-[#163126]">
                    {data.totals.leads > 0
                      ? money.format(data.totals.spend / data.totals.leads)
                      : "—"}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </div>
  );
}
