"use client";

/**
 * Pestaña "Canales": cruce de leads con atribución UTM, gasto manual por
 * canal (tabla channel_spend), costo por lead calificado y embudo completo
 * (analytics_events + leads). Funciona 100% con datos propios.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  DollarSign,
  RefreshCw,
  Save,
  TrendingUp,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import KpiCard from "@/components/admin/stats/KpiCard";

/* --------------------------------- Rangos --------------------------------- */

const RANGES = [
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

/** Primer día del mes (00:00 local), con desplazamiento opcional en meses. */
function monthStart(offset = 0): Date {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth() + offset, 1);
}

/** "2026-12-01" — formato de la llave `month` de channel_spend. */
function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

function monthLabel(d: Date): string {
  const raw = new Intl.DateTimeFormat("es-CR", {
    month: "long",
    year: "numeric",
  }).format(d);
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

/* ---------------------------------- Datos ---------------------------------- */

type LeadRow = {
  id: string;
  created_at: string;
  status: string | null;
  lead_type: string | null;
  source: string | null;
  utm_source: string | null;
  utm_campaign: string | null;
  gclid: string | null;
  fbclid: string | null;
};

/** Estados que NO cuentan como calificado: el inicial y los perdidos. */
const NOT_QUALIFIED = new Set([
  "nuevo",
  "new",
  "descartado",
  "perdido",
  "discarded",
  "lost",
]);

function isQualified(l: LeadRow): boolean {
  const s = (l.status ?? "nuevo").trim().toLowerCase();
  return s.length > 0 && !NOT_QUALIFIED.has(s);
}

/** Canal pagado al que atribuimos el lead (para costo por lead calificado). */
type PaidChannel = "google" | "meta" | null;

function paidChannel(l: LeadRow): PaidChannel {
  const src = (l.utm_source ?? "").trim().toLowerCase();
  if (/google|adwords/.test(src) || (l.gclid ?? "").length > 0) return "google";
  if (/facebook|instagram|fb|meta/.test(src) || (l.fbclid ?? "").length > 0) {
    return "meta";
  }
  return null;
}

const DIRECT_KEY = "__direct__";

function sourceKey(l: LeadRow): string {
  const src = (l.utm_source ?? "").trim().toLowerCase();
  return src.length > 0 ? src : DIRECT_KEY;
}

function sourceLabel(key: string): string {
  return key === DIRECT_KEY ? "Directo / orgánico" : key;
}

type CampaignAgg = { campaign: string; total: number; qualified: number };

type SourceAgg = {
  key: string;
  total: number;
  qualified: number;
  campaigns: CampaignAgg[];
};

type Funnel = {
  sessions: number;
  propertyViews: number;
  contacts: number; // clics WhatsApp + formularios
  leads: number;
  qualified: number;
  appointments: number;
};

type SpendRow = { channel: string; month: string; amount_usd: number };

type Data = {
  sources: SourceAgg[];
  funnel: Funnel;
  monthQualified: { google: number; meta: number };
  spend: SpendRow[];
  spendTableMissing: boolean;
};

/* ------------------------------ Carga de datos ------------------------------ */

const PAGE = 1000;

async function fetchLeads(fromIso: string): Promise<LeadRow[]> {
  if (!supabase) return [];
  const out: LeadRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("leads")
      .select(
        "id, created_at, status, lead_type, source, utm_source, utm_campaign, gclid, fbclid"
      )
      .gte("created_at", fromIso)
      .order("created_at", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as LeadRow[];
    out.push(...rows);
    if (rows.length < PAGE) break;
  }
  return out;
}

/** Sesiones únicas con al menos un pageview en el rango. */
async function fetchSessions(fromIso: string): Promise<number> {
  if (!supabase) return 0;
  const ids = new Set<string>();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("analytics_events")
      .select("session_id")
      .eq("type", "pageview")
      .gte("created_at", fromIso)
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as { session_id: string | null }[];
    for (const r of rows) if (r.session_id) ids.add(r.session_id);
    if (rows.length < PAGE) break;
  }
  return ids.size;
}

async function fetchEventCount(type: string, fromIso: string): Promise<number> {
  if (!supabase) return 0;
  const { count, error } = await supabase
    .from("analytics_events")
    .select("id", { count: "exact", head: true })
    .eq("type", type)
    .gte("created_at", fromIso);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

function isMissingTable(message: string): boolean {
  return /channel_spend|does not exist|42P01/i.test(message);
}

/* --------------------------------- Embudo ---------------------------------- */

function FunnelChart({ funnel }: { funnel: Funnel }) {
  const fmt = new Intl.NumberFormat("es-CR");
  const steps = [
    { label: "Visitas (sesiones)", n: funnel.sessions },
    { label: "Vistas de ficha", n: funnel.propertyViews },
    { label: "Clics WhatsApp + formularios", n: funnel.contacts },
    { label: "Leads totales", n: funnel.leads },
    { label: "Calificados", n: funnel.qualified },
    { label: "Citas", n: funnel.appointments },
  ];
  const max = Math.max(1, ...steps.map((s) => s.n));

  return (
    <div className="space-y-3">
      {steps.map((s, i) => {
        const prev = i > 0 ? steps[i - 1].n : 0;
        const pct = i > 0 && prev > 0 ? (s.n / prev) * 100 : null;
        return (
          <div key={s.label}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 flex-1 truncate text-[13px] text-[#163126]">
                {s.label}
              </span>
              <span className="shrink-0 text-[13px] font-semibold tabular-nums text-[#163126]">
                {fmt.format(s.n)}
                {pct !== null && (
                  <span className="ml-2 font-normal text-[#5d7268]">
                    {pct >= 10 ? Math.round(pct) : pct.toFixed(1)}% del paso
                    anterior
                  </span>
                )}
              </span>
            </div>
            <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-[#e6ddc9]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#8b6d3b] to-[#d7b56d]"
                style={{ width: `${Math.max(1, (s.n / max) * 100)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* --------------------------------- Pestaña --------------------------------- */

const SPEND_CHANNELS = [
  { id: "google", label: "Google Ads" },
  { id: "meta", label: "Meta Ads" },
] as const;

export default function ChannelsTab() {
  const [range, setRange] = useState<RangeId>("30d");
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  // Editor de gasto: "google|2026-12-01" → texto del input.
  const [spendDraft, setSpendDraft] = useState<Record<string, string>>({});
  const [savingSpend, setSavingSpend] = useState(false);
  const [spendMsg, setSpendMsg] = useState<string | null>(null);

  const curMonth = monthStart(0);
  const prevMonth = monthStart(-1);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    if (!supabase) {
      setError(
        "No fue posible conectar con la base de datos. Revise la configuración de Supabase."
      );
      setData(null);
      setLoading(false);
      return;
    }
    try {
      const days = rangeDays(range);
      const fromDate = rangeFrom(days);
      const curStart = monthStart(0);
      // Los leads se bajan desde lo más viejo entre el rango y el inicio del
      // mes (el costo por lead calificado siempre usa el mes en curso).
      const leadsFrom = fromDate < curStart ? fromDate : curStart;
      const fromIso = fromDate.toISOString();

      const [leadsAll, sessions, propertyViews, waClicks, spendRes] =
        await Promise.all([
          fetchLeads(leadsFrom.toISOString()),
          fetchSessions(fromIso),
          fetchEventCount("property_view", fromIso),
          fetchEventCount("whatsapp_click", fromIso),
          supabase
            .from("channel_spend")
            .select("channel, month, amount_usd")
            .in("month", [monthKey(monthStart(0)), monthKey(monthStart(-1))]),
        ]);

      const inRange = leadsAll.filter(
        (l) => new Date(l.created_at) >= fromDate
      );
      const inMonth = leadsAll.filter(
        (l) => new Date(l.created_at) >= curStart
      );

      // ---- Fuentes y campañas (rango elegido) ----
      const bySource = new Map<string, SourceAgg>();
      for (const l of inRange) {
        const key = sourceKey(l);
        let agg = bySource.get(key);
        if (!agg) {
          agg = { key, total: 0, qualified: 0, campaigns: [] };
          bySource.set(key, agg);
        }
        agg.total += 1;
        const q = isQualified(l);
        if (q) agg.qualified += 1;
        const campaign = (l.utm_campaign ?? "").trim() || "(sin campaña)";
        let c = agg.campaigns.find((x) => x.campaign === campaign);
        if (!c) {
          c = { campaign, total: 0, qualified: 0 };
          agg.campaigns.push(c);
        }
        c.total += 1;
        if (q) c.qualified += 1;
      }
      const sources = [...bySource.values()].sort((a, b) => b.total - a.total);
      for (const s of sources) s.campaigns.sort((a, b) => b.total - a.total);

      // ---- Calificados del mes por canal pagado ----
      const monthQualified = { google: 0, meta: 0 };
      for (const l of inMonth) {
        if (!isQualified(l)) continue;
        const ch = paidChannel(l);
        if (ch) monthQualified[ch] += 1;
      }

      // ---- Embudo ----
      const forms = inRange.filter((l) => l.source !== "whatsapp").length;
      const funnel: Funnel = {
        sessions,
        propertyViews,
        contacts: waClicks + forms,
        leads: inRange.length,
        qualified: inRange.filter(isQualified).length,
        appointments: inRange.filter((l) => l.lead_type === "schedule").length,
      };

      // ---- Gasto (la tabla puede no existir todavía) ----
      let spend: SpendRow[] = [];
      let spendTableMissing = false;
      if (spendRes.error) {
        if (isMissingTable(spendRes.error.message)) spendTableMissing = true;
        else throw new Error(spendRes.error.message);
      } else {
        spend = ((spendRes.data ?? []) as SpendRow[]).map((r) => ({
          channel: r.channel,
          month: String(r.month).slice(0, 10),
          amount_usd: Number(r.amount_usd) || 0,
        }));
      }

      setData({ sources, funnel, monthQualified, spend, spendTableMissing });

      // Sembrar el editor de gasto con lo guardado.
      const draft: Record<string, string> = {};
      for (const m of [monthStart(0), monthStart(-1)]) {
        for (const ch of SPEND_CHANNELS) {
          const k = `${ch.id}|${monthKey(m)}`;
          const row = spend.find(
            (r) => r.channel === ch.id && r.month === monthKey(m)
          );
          draft[k] = row && row.amount_usd > 0 ? String(row.amount_usd) : "";
        }
      }
      setSpendDraft(draft);
    } catch (e) {
      setError(
        e instanceof Error && e.message
          ? `No pudimos cargar los canales: ${e.message}`
          : "No pudimos cargar los canales. Intente de nuevo en unos segundos."
      );
      setData(null);
    }
    setLoading(false);
  }, [range]);

  useEffect(() => {
    void load();
  }, [load]);

  const saveSpend = useCallback(async () => {
    if (!supabase || !data) return;
    setSavingSpend(true);
    setSpendMsg(null);
    const rows: SpendRow[] = [];
    for (const [k, v] of Object.entries(spendDraft)) {
      const [channel, month] = k.split("|");
      const amount = Number(v);
      if (v.trim() === "" || !Number.isFinite(amount) || amount < 0) continue;
      rows.push({ channel, month, amount_usd: amount });
    }
    if (rows.length === 0) {
      setSpendMsg("No hay montos que guardar.");
      setSavingSpend(false);
      return;
    }
    const { error: upErr } = await supabase
      .from("channel_spend")
      .upsert(rows, { onConflict: "channel,month" });
    if (upErr) {
      setSpendMsg(
        isMissingTable(upErr.message)
          ? "La tabla channel_spend no existe: corré la migración 20261228000005."
          : `No se pudo guardar: ${upErr.message}`
      );
    } else {
      setSpendMsg("Gasto guardado.");
      void load();
    }
    setSavingSpend(false);
  }, [data, spendDraft, load]);

  const fmt = new Intl.NumberFormat("es-CR");
  const money = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });

  const cpl = useMemo(() => {
    if (!data) return { google: null as number | null, meta: null as number | null };
    const curKey = monthKey(monthStart(0));
    const out: { google: number | null; meta: number | null } = {
      google: null,
      meta: null,
    };
    for (const ch of ["google", "meta"] as const) {
      const spent =
        data.spend.find((r) => r.channel === ch && r.month === curKey)
          ?.amount_usd ?? 0;
      const q = data.monthQualified[ch];
      out[ch] = spent > 0 && q > 0 ? spent / q : null;
    }
    return out;
  }, [data]);

  const toggle = (key: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const totalLeads = data?.funnel.leads ?? 0;
  const totalQualified = data?.funnel.qualified ?? 0;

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

      {error && (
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

      {loading && data === null && !error && (
        <div className="mt-6 rounded-2xl border border-[#e6ddc9] bg-white px-6 py-16 text-center">
          <TrendingUp className="mx-auto h-6 w-6 animate-pulse text-[#8b6d3b]" />
          <p className="mt-3 animate-pulse text-[15px] text-[#5d7268]">
            Cruzando leads, visitas y gasto…
          </p>
        </div>
      )}

      {!error && data !== null && (
        <>
          {/* KPIs + costo por lead calificado */}
          <div className="mt-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
            <KpiCard
              icon={UserPlus}
              label="Leads en el rango"
              value={totalLeads}
              loading={loading}
            />
            <KpiCard
              icon={UserCheck}
              label="Calificados"
              value={totalQualified}
              loading={loading}
            />
            {(["google", "meta"] as const).map((ch) => (
              <div
                key={ch}
                className="rounded-2xl border border-[#e6ddc9] bg-white p-5 shadow-[0_8px_24px_rgba(22,49,38,0.05)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="nakma-body text-[11px] font-medium uppercase tracking-[0.14em] text-[#5d7268]">
                    Costo / lead calificado · {ch === "google" ? "Google" : "Meta"}
                  </p>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#f7f2e8] text-[#8b6d3b]">
                    <DollarSign className="h-4 w-4" />
                  </span>
                </div>
                <p className="nakma-display mt-3 text-[30px] leading-none text-[#163126]">
                  {loading
                    ? "…"
                    : cpl[ch] !== null
                      ? money.format(cpl[ch] as number)
                      : "—"}
                </p>
                <p className="mt-2 text-[11px] text-[#5d7268]">
                  {cpl[ch] !== null
                    ? `${fmt.format(data.monthQualified[ch])} calificados este mes`
                    : data.monthQualified[ch] > 0
                      ? "Agregá el gasto del mes para calcularlo"
                      : "Sin calificados de este canal este mes"}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-6 grid gap-4 xl:grid-cols-2">
            {/* Leads por fuente */}
            <div className="rounded-2xl border border-[#e6ddc9] bg-white p-6 shadow-[0_8px_24px_rgba(22,49,38,0.05)]">
              <h2 className="nakma-body text-[12px] font-semibold uppercase tracking-[0.14em] text-[#163126]">
                Leads por fuente (utm_source)
              </h2>
              {data.sources.length === 0 ? (
                <p className="mt-4 text-[13px] text-[#5d7268]">
                  Sin leads en este rango.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {data.sources.map((s) => {
                    const max = Math.max(1, data.sources[0]?.total ?? 0);
                    const isOpen = expanded.has(s.key);
                    return (
                      <div key={s.key}>
                        <button
                          type="button"
                          onClick={() => toggle(s.key)}
                          aria-expanded={isOpen}
                          className="block w-full text-left"
                        >
                          <div className="flex items-baseline justify-between gap-3">
                            <span className="inline-flex min-w-0 flex-1 items-center gap-1 truncate text-[13px] text-[#163126]">
                              {isOpen ? (
                                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#8b6d3b]" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#8b6d3b]" />
                              )}
                              <span className="truncate">
                                {sourceLabel(s.key)}
                              </span>
                            </span>
                            <span className="shrink-0 text-[13px] font-semibold tabular-nums text-[#163126]">
                              {fmt.format(s.total)}
                              <span className="ml-2 font-normal text-[#5d7268]">
                                {fmt.format(s.qualified)} calif.
                              </span>
                            </span>
                          </div>
                          <div className="mt-1 h-1 overflow-hidden rounded-full bg-[#e6ddc9]">
                            <div
                              className="h-full rounded-full bg-[#8b6d3b]"
                              style={{
                                width: `${Math.min(100, (s.total / max) * 100)}%`,
                              }}
                            />
                          </div>
                        </button>
                        {isOpen && (
                          <div className="mt-2 space-y-1.5 border-l-2 border-[#e6ddc9] pl-5">
                            {s.campaigns.map((c) => (
                              <div
                                key={c.campaign}
                                className="flex items-baseline justify-between gap-3"
                              >
                                <span className="min-w-0 flex-1 truncate text-[12px] text-[#5d7268]">
                                  {c.campaign}
                                </span>
                                <span className="shrink-0 text-[12px] tabular-nums text-[#163126]">
                                  {fmt.format(c.total)}{" "}
                                  <span className="text-[#5d7268]">
                                    · {fmt.format(c.qualified)} calif.
                                  </span>
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Gasto manual por canal */}
            <div className="rounded-2xl border border-[#e6ddc9] bg-white p-6 shadow-[0_8px_24px_rgba(22,49,38,0.05)]">
              <h2 className="nakma-body text-[12px] font-semibold uppercase tracking-[0.14em] text-[#163126]">
                Gasto publicitario (manual, USD)
              </h2>
              <p className="mt-2 text-[12px] text-[#5d7268]">
                Anotá cuánto invertiste por canal y mes; con eso calculamos el
                costo por lead calificado.
              </p>
              {data.spendTableMissing ? (
                <p className="mt-4 rounded-xl bg-[#fbeee0] px-4 py-3 text-[13px] text-[#b4762a]">
                  La tabla <code>channel_spend</code> no existe todavía: corré
                  la migración <code>20261228000005_radar_vendedores.sql</code>{" "}
                  en Supabase.
                </p>
              ) : (
                <>
                  <div className="mt-4 space-y-4">
                    {[curMonth, prevMonth].map((m) => (
                      <div key={monthKey(m)}>
                        <p className="text-[12px] font-semibold text-[#163126]">
                          {monthLabel(m)}
                        </p>
                        <div className="mt-2 grid grid-cols-2 gap-3">
                          {SPEND_CHANNELS.map((ch) => {
                            const k = `${ch.id}|${monthKey(m)}`;
                            return (
                              <label
                                key={k}
                                className="block text-[11px] font-medium text-[#5d7268]"
                              >
                                {ch.label}
                                <div className="mt-1 flex items-center rounded-xl border border-[#e6ddc9] bg-[#fdfbf6] px-3">
                                  <span className="text-[13px] text-[#8b6d3b]">
                                    $
                                  </span>
                                  <input
                                    type="number"
                                    min={0}
                                    step="0.01"
                                    inputMode="decimal"
                                    value={spendDraft[k] ?? ""}
                                    onChange={(e) =>
                                      setSpendDraft((d) => ({
                                        ...d,
                                        [k]: e.target.value,
                                      }))
                                    }
                                    placeholder="0"
                                    className="w-full bg-transparent px-2 py-2 text-[13px] text-[#163126] outline-none"
                                  />
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void saveSpend()}
                      disabled={savingSpend}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#163126] px-4 py-2.5 text-[12px] font-semibold text-white transition hover:bg-[#132a20] disabled:opacity-60"
                    >
                      <Save className="h-4 w-4" />
                      {savingSpend ? "Guardando…" : "Guardar gasto"}
                    </button>
                    {spendMsg && (
                      <p className="text-[12px] text-[#5d7268]">{spendMsg}</p>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Embudo */}
          <div className="mt-6 rounded-2xl border border-[#e6ddc9] bg-white p-6 shadow-[0_8px_24px_rgba(22,49,38,0.05)]">
            <h2 className="nakma-body text-[12px] font-semibold uppercase tracking-[0.14em] text-[#163126]">
              Embudo del rango
            </h2>
            <p className="mt-2 text-[12px] text-[#5d7268]">
              De la visita a la cita: dónde se pierde la gente.
            </p>
            <div className="mt-5">
              <FunnelChart funnel={data.funnel} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
